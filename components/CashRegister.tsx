'use client';
import {useCallback,useEffect,useRef,useState,type FormEvent} from 'react';
import Link from 'next/link';
import {AlertTriangle,Wallet} from 'lucide-react';
import {parseCents} from '@/lib/money.mjs';
import {CashEventList,type CashEvent} from './CashEvents';
import type {Delivery} from './Deliveries';

type Send=(path:string,body:unknown)=>Promise<void>;
type Actions={busy:boolean;send:Send};
type OrderLine={name:string;quantity:number;unit_price_cents:number};
type Order={id:string;status:'pending'|'charged'|'cancelled';note:string|null;created_at:string;seller:string;lines:OrderLine[]};
type LeftoverProduct={id:string;name:string;unit:string;version:string};
export type Cash={
 session:{id:string;shift:string;opened_at:string;opening_cents:number|null;leader:string;mine:boolean}|null;
 orders:Order[];leftovers:LeftoverProduct[];events:CashEvent[];deliveries:Delivery[];
};
type CashSession={
 id:string;shift:string;date:string;opened_at:string;closed_at:string|null;opening_cents:number;counted_cents:number|null;expected_cents:string|null;
 closing_note:string|null;leader:string;closed_by:string|null;sales:number;reversed:number;cash_cents:string;yape_cents:string;
 events:CashEvent[];
 leftovers:{name:string;kept:number;waste:number;transformed:number}[];
};
export type StockNotice={name:string;missing:number;last_at:string;through:number};

const money=(c:number|string)=>new Intl.NumberFormat('es-PE',{style:'currency',currency:'PEN'}).format(Number(c)/100);
const time=(value:string)=>new Date(value).toLocaleTimeString('es-PE',{timeZone:'America/Lima',hour:'2-digit',minute:'2-digit'});
const dateTime=(value:string)=>new Date(value).toLocaleString('es-PE',{timeZone:'America/Lima',dateStyle:'short',timeStyle:'short'});
const shiftName=(shift:string)=>shift==='day'?'mañana':'noche';
const orderTotal=(o:Order)=>o.lines.reduce((sum,l)=>sum+l.quantity*l.unit_price_cents,0);
const units=(n:number)=>n===1?'1 unidad':n+' unidades';
export function differenceText(cents:number){return cents===0?'La caja cuadra':(cents>0?'Sobran ':'Faltan ')+money(Math.abs(cents));}

const refreshMs=5000;
// The last answer, so changing screens does not hide the register while it asks again. Only the browser fills it.
let lastCash:Cash|null=null;
export function useCash(enabled:boolean){
 const [cash,setCash]=useState<Cash|null>(enabled?lastCash:null),[failed,setFailed]=useState(false);
 // Ignore answers that arrive after a newer one, without dropping slow ones.
 const started=useRef(0),applied=useRef(0);
 const refresh=useCallback(async()=>{
  const request=++started.current;
  try{
   const r=await fetch('/api/v1/cash/current',{cache:'no-store'});
   if(r.status===401){window.location.assign('/login');return;}
   if(!r.ok)throw Error('cash');
   const data:Cash=await r.json();
   if(request>applied.current){applied.current=request;lastCash=data;setCash(data);setFailed(false);}
  }catch{if(request>applied.current)setFailed(true);}
 },[]);
 useEffect(()=>{
  if(!enabled)return;
  const poll=()=>{if(document.visibilityState==='visible')void refresh();};
  poll();
  const interval=window.setInterval(poll,refreshMs);
  document.addEventListener('visibilitychange',poll);
  return ()=>{window.clearInterval(interval);document.removeEventListener('visibilitychange',poll);};
 },[enabled,refresh]);
 return {cash,failed,refresh};
}

export function PaymentFields({total,payment,onPayment,disabled}:{total:number;payment:string;onPayment:(value:string)=>void;disabled:boolean}){
 const [received,setReceived]=useState('');
 const paid=parseCents(received);
 return <>
  <label>Medio de pago<select required value={payment} onChange={e=>onPayment(e.target.value)} disabled={disabled}><option value="">Seleccionar</option><option value="cash">Efectivo</option><option value="yape">Yape</option></select></label>
  {payment==='cash'&&<label>¿Con cuánto paga? (opcional)<input inputMode="decimal" placeholder="20.00" value={received} onChange={e=>setReceived(e.target.value)} disabled={disabled}/></label>}
  {payment==='cash'&&received.trim()!==''&&<p className="cash-change" role="status">{paid===null?'Escribe un monto, por ejemplo 20.00.':paid<total?<>Falta <strong>{money(total-paid)}</strong></>:<>Vuelto <strong>{money(paid-total)}</strong></>}</p>}
 </>;
}

export function OpenCash({busy,send}:Actions){
 const [error,setError]=useState('');
 function save(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(busy)return;
  const f=new FormData(e.currentTarget),openingCents=parseCents(f.get('opening'));
  if(openingCents===null){setError('Escribe el dinero inicial, por ejemplo 50.00. Si no hay, escribe 0.');return;}
  setError('');void send('cash/open',{shift:f.get('shift'),openingCents});
 }
 return <section className="panel cash-panel">
  <div className="panel-heading"><h2><Wallet size={22} aria-hidden="true"/> La caja está cerrada</h2><p className="muted">La abre la vendedora que va a cobrar. Será la líder del turno hasta que la cierre.</p></div>
  <form onSubmit={save}>
   <div className="form-grid">
    <label>Turno<select name="shift" required defaultValue="" disabled={busy}><option value="">Seleccionar</option><option value="day">Mañana</option><option value="night">Noche</option></select></label>
    <label>Dinero inicial en la caja (S/)<input name="opening" inputMode="decimal" placeholder="50.00" required disabled={busy}/></label>
   </div>
   {error&&<p role="alert" className="notice error">{error}</p>}
   <button className="primary full" disabled={busy}>Abrir caja</button>
  </form>
  <p className="muted small">Si hoy solo atiendes, espera a que tu compañera la abra.</p>
 </section>;
}

export function CashStatus({cash,failed}:{cash:Cash;failed:boolean}){
 const s=cash.session;
 return <>
  {failed&&<p role="alert" className="notice error">Sin conexión con la caja. Los pedidos pueden estar desactualizados.</p>}
  {s&&<Link href="/ventas/caja" className="cash-status"><Wallet size={20} aria-hidden="true"/><span><strong>{s.mine?'Tú tienes la caja':'Cobra '+s.leader}</strong><small>Turno {shiftName(s.shift)}, abierta a las {time(s.opened_at)}</small></span></Link>}
 </>;
}

function OrderLines({order}:{order:Order}){
 return <ul className="order-lines">{order.lines.map((l,i)=><li key={i}><span>{l.quantity} × {l.name}</span><span>{money(l.quantity*l.unit_price_cents)}</span></li>)}</ul>;
}
function ChargeOrder({order,busy,send}:Actions&{order:Order}){
 const [payment,setPayment]=useState(''),total=orderTotal(order);
 return <form onSubmit={e=>{e.preventDefault();if(!busy&&payment)void send('sale-orders/'+order.id+'/charge',{paymentMethod:payment});}}>
  <PaymentFields total={total} payment={payment} onPayment={setPayment} disabled={busy}/>
  <div className="order-actions">
   <button className="primary" disabled={busy||!payment}>Cobrar {money(total)}</button>
   <button type="button" className="secondary" disabled={busy} onClick={()=>void send('sale-orders/'+order.id+'/cancel',{})}>Cancelar pedido</button>
  </div>
 </form>;
}
export function OrderQueue({orders,busy,send}:Actions&{orders:Order[]}){
 return <section className="panel cash-panel" aria-label="Pedidos por cobrar">
  <div className="panel-heading"><h2>Pedidos por cobrar ({orders.length})</h2></div>
  {!orders.length&&<p className="muted">Los pedidos de tu compañera aparecerán aquí.</p>}
  <div className="order-grid">{orders.map(o=><article key={o.id} className="order-card">
   <header><strong>{o.seller}</strong><small>{time(o.created_at)}</small></header>
   {o.note&&<p className="order-note">{o.note}</p>}
   <OrderLines order={o}/>
   <ChargeOrder order={o} busy={busy} send={send}/>
  </article>)}</div>
 </section>;
}
const orderStatus={pending:'Esperando cobro',charged:'Cobrado',cancelled:'Cancelado'};
export function MyOrders({orders,busy,send}:Actions&{orders:Order[]}){
 if(!orders.length)return null;
 return <section className="panel cash-panel" aria-label="Pedidos que enviaste">
  <div className="panel-heading"><h2>Pedidos que enviaste</h2></div>
  <div className="order-grid">{orders.map(o=><article key={o.id} className="order-card">
   <header><strong>{money(orderTotal(o))}</strong><span className={'status '+(o.status==='charged'?'ok':o.status==='pending'?'warning':'danger')}>{orderStatus[o.status]}</span></header>
   {o.note&&<p className="order-note">{o.note}</p>}
   <OrderLines order={o}/>
   {o.status==='pending'&&<button type="button" className="secondary" disabled={busy} onClick={()=>void send('sale-orders/'+o.id+'/cancel',{})}>Cancelar pedido</button>}
  </article>)}</div>
 </section>;
}

type Entry={kept:string;waste:string;transformed:string;version:string};
const whole=(value:string)=>/^\d{1,6}$/.test(value)&&Number(value)<=100000?Number(value):null;
export function CloseCash({cash,busy,send}:Actions&{cash:Cash}){
 const [entries,setEntries]=useState<Record<string,Entry>>({}),[counted,setCounted]=useState(''),[note,setNote]=useState(''),[review,setReview]=useState(false);
 const session=cash.session!,countedCents=parseCents(counted);
 // Each amount remembers the balance it was counted against, so new bread cannot be overwritten.
 const set=(p:LeftoverProduct,field:'kept'|'waste'|'transformed',value:string)=>setEntries(all=>({...all,[p.id]:{...(all[p.id]??{kept:'',waste:'0',transformed:'0'}),[field]:value,version:p.version}}));
 const changed=(p:LeftoverProduct)=>!!entries[p.id]&&entries[p.id].version!==p.version;
 const complete=cash.leftovers.every(p=>{const e=entries[p.id];return e&&!changed(p)&&whole(e.kept)!==null&&whole(e.waste)!==null&&whole(e.transformed)!==null;});
 const ready=complete&&countedCents!==null&&!cash.orders.length;
 function save(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(busy||!ready)return;
  if(!review){setReview(true);return;}
  void send('cash/close',{sessionId:session.id,countedCents,note:note.trim()||null,
   leftovers:cash.leftovers.map(p=>({productId:p.id,version:entries[p.id].version,kept:Number(entries[p.id].kept),waste:Number(entries[p.id].waste),transformed:Number(entries[p.id].transformed)}))});
 }
 return <section className="panel cash-panel">
  <div className="panel-heading"><h2>Cerrar caja</h2><p className="muted">Cuenta lo que sobró y el efectivo. Al confirmar verás si la caja cuadra.</p></div>
  {!!cash.orders.length&&<p className="notice error" role="alert">Hay pedidos por cobrar. <Link href="/ventas">Cóbralos o cancélalos</Link> antes de cerrar.</p>}
  <form onSubmit={save}>
   <fieldset className="leftovers" disabled={busy||review}><legend>Panes y pasteles que sobraron</legend>
    {!cash.leftovers.length&&<p className="muted">No hay productos elaborados para contar.</p>}
    {cash.leftovers.map(p=><div key={p.id} className="leftover-row" role="group" aria-label={p.name}>
     <strong>{p.name}</strong>
     <label>Se queda para vender<input type="number" inputMode="numeric" min="0" max="100000" step="1" required value={entries[p.id]?.kept??''} onChange={e=>set(p,'kept',e.target.value)}/></label>
     <label>Para budín o pan molido<input type="number" inputMode="numeric" min="0" max="100000" step="1" required value={entries[p.id]?.transformed??'0'} onChange={e=>set(p,'transformed',e.target.value)}/></label>
     <label>Merma<input type="number" inputMode="numeric" min="0" max="100000" step="1" required value={entries[p.id]?.waste??'0'} onChange={e=>set(p,'waste',e.target.value)}/></label>
     {changed(p)&&<p role="alert" className="warning-text">Hubo ventas o producción mientras contabas. Cuéntalo otra vez y vuelve a escribirlo.</p>}
    </div>)}
   </fieldset>
   <label>Efectivo contado en la caja (S/)<input inputMode="decimal" placeholder="120.00" required value={counted} onChange={e=>setCounted(e.target.value)} disabled={busy||review}/></label>
   {counted!==''&&countedCents===null&&<p role="alert" className="notice error">Escribe un monto, por ejemplo 120.00.</p>}
   <label>Nota para el dueño (opcional)<input maxLength={300} value={note} onChange={e=>setNote(e.target.value)} disabled={busy||review}/></label>
   {review?<>
    <p className="notice pending"><AlertTriangle size={18} aria-hidden="true"/><span>Contaste <b>{money(countedCents??0)}</b> en efectivo. Después de cerrar no se puede corregir.</span></p>
    <div className="order-actions"><button className="primary" disabled={busy||!ready}>Confirmar cierre</button><button type="button" className="secondary" disabled={busy} onClick={()=>setReview(false)}>Corregir</button></div>
   </>:<button className="primary full" disabled={busy||!ready}>Revisar cierre</button>}
  </form>
 </section>;
}

export function StockNotices({notices,busy,send}:Actions&{notices:StockNotice[]}){
 if(!notices.length)return null;
 return <section className="panel cash-panel" aria-label="Ventas sin stock registrado">
  <div className="panel-heading"><h2><AlertTriangle size={20} aria-hidden="true"/> Se vendió sin stock registrado</h2><p className="muted">Puede faltar anotar producción o contar estos productos.</p></div>
  {notices.map(n=><div className="line" key={n.name}><span>{n.name}<small>Última venta: {dateTime(n.last_at)}</small></span><b>{units(n.missing)}</b></div>)}
  <button type="button" className="secondary" disabled={busy} onClick={()=>void send('stock-notices/seen',{through:Math.max(...notices.map(n=>n.through))})}>Marcar como visto</button>
 </section>;
}

function OwnerClose({session,busy,send}:Actions&{session:CashSession}){
 const [error,setError]=useState('');
 function save(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(busy)return;
  const f=new FormData(e.currentTarget),countedCents=parseCents(f.get('counted')),note=String(f.get('note')??'').trim();
  if(countedCents===null||!note){setError('Indica el efectivo contado y el motivo.');return;}
  setError('');void send('cash/close',{sessionId:session.id,countedCents,note,leftovers:[]});
 }
 return <details className="sale-payment-editor"><summary>Cerrar en lugar de {session.leader}</summary>
  <form onSubmit={save}>
   <p className="muted small">Úsalo solo si la líder se fue sin cerrar. Se cancelan los pedidos por cobrar y no se cuentan los sobrantes.</p>
   <label>Efectivo contado (S/)<input name="counted" inputMode="decimal" required disabled={busy}/></label>
   <label>Motivo<input name="note" required maxLength={300} disabled={busy}/></label>
   {error&&<p role="alert" className="notice error">{error}</p>}
   <button className="primary" disabled={busy}>Cerrar caja</button>
  </form>
 </details>;
}
export function CashSessions({busy,send}:Actions){
 const [sessions,setSessions]=useState<CashSession[]|null>(null),[error,setError]=useState('');
 useEffect(()=>{
  const controller=new AbortController();
  async function load(){
   try{
    const r=await fetch('/api/v1/cash/sessions',{cache:'no-store',signal:controller.signal});
    if(r.status===401){window.location.assign('/login');return;}
    if(!r.ok)throw Error();
    setSessions(await r.json());
   }catch{if(!controller.signal.aborted)setError('No se pudieron cargar los turnos de caja.');}
  }
  void load();
  return ()=>controller.abort();
 },[]);
 return <section className="panel simple-panel" aria-label="Turnos de caja">
  <h2>Turnos de caja</h2>
  <p className="muted small">Hasta 20 turnos recientes. El efectivo esperado es el dinero inicial más las ventas en efectivo y los eventos de caja.</p>
  {error&&<p role="alert" className="notice error">{error}</p>}
  {!sessions&&!error&&<p className="empty">Cargando turnos…</p>}
  {sessions?.length===0&&<p className="empty">Todavía no se ha abierto la caja.</p>}
  {sessions?.map(s=>{
   const difference=s.closed_at?Number(s.counted_cents)-Number(s.expected_cents):null;
   return <details className="simple-sale" key={s.id}>
    <summary><span><strong>{s.leader}</strong><small>Turno {shiftName(s.shift)} · {dateTime(s.opened_at)}</small></span><span className={difference?'warning-text':undefined}>{difference===null?'Abierta':differenceText(difference)}</span></summary>
    <dl className="cash-summary">
     <div><dt>Dinero inicial</dt><dd>{money(s.opening_cents)}</dd></div>
     <div><dt>Ventas en efectivo</dt><dd>{money(s.cash_cents)}</dd></div>
     <div><dt>Ventas por Yape</dt><dd>{money(s.yape_cents)}</dd></div>
     <div><dt>Ventas / anuladas</dt><dd>{s.sales} / {s.reversed}</dd></div>
     {s.closed_at&&<><div><dt>Efectivo esperado</dt><dd>{money(s.expected_cents!)}</dd></div>
     <div><dt>Efectivo contado</dt><dd>{money(s.counted_cents!)}</dd></div>
     <div><dt>Cerrada</dt><dd>{dateTime(s.closed_at)}</dd></div></>}
    </dl>
    {s.closed_by&&<p>La cerró {s.closed_by}.</p>}
    {s.closing_note&&<p>Nota: {s.closing_note}</p>}
    {s.events.length>0&&<div className="sale-payment-history"><h3>Eventos de caja</h3><CashEventList events={s.events}/></div>}
    {s.leftovers.length>0&&<div className="sale-payment-history"><h3>Sobrantes al cerrar</h3><ul>{s.leftovers.map(l=><li key={l.name}>{l.name}: quedaron {l.kept}, {l.transformed>0&&<>para budín o pan molido {l.transformed}, </>}merma {l.waste}</li>)}</ul></div>}
    {!s.closed_at&&<OwnerClose session={s} busy={busy} send={send}/>}
   </details>;
  })}
 </section>;
}
