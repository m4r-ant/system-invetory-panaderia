'use client';
import {useState,type FormEvent} from 'react';
import Link from 'next/link';
import {AlertTriangle,ArrowRight,ClipboardCheck} from 'lucide-react';
import {addDays} from '@/lib/rules.mjs';
import {suggestionBasis,type Suggestion} from '@/lib/suggestion.mjs';
import {useRemote} from './useRemote';
import type {LeftoverBatch} from './WorkerRecords';

type Actions={busy:boolean;send:(path:string,body:unknown)=>Promise<void>};
type Item=Suggestion&{productId:string;name:string;unit:string;shift:string;leftover:number|null};
type Suggested={date:string;items:Item[];without:string[];ordered:string[]};
const dateTime=(value:string)=>new Date(value).toLocaleString('es-PE',{timeZone:'America/Lima',dateStyle:'short',timeStyle:'short'});

export function SuggestionNotice(){
 const {data}=useRemote<Suggested>('production/suggestions');
 if(!data?.items.length)return null;
 return <Link className="worker-order-notice" href="/admin/produccion"><span className="worker-order-icon"><ClipboardCheck size={26} aria-hidden="true"/></span><span><strong>Pedido sugerido para mañana</strong><small>{data.items.length===1?'1 producto espera':data.items.length+' productos esperan'} tu aprobación.</small></span><ArrowRight size={22} aria-hidden="true"/></Link>;
}
type Row={include:boolean;target:string;shift:string};
function SuggestionForm({suggested,busy,send}:Actions&{suggested:Suggested}){
 const [rows,setRows]=useState<Record<string,Row>>(()=>Object.fromEntries(suggested.items.map(i=>[i.productId,{include:true,target:String(i.target),shift:i.shift}])));
 const set=(id:string,change:Partial<Row>)=>setRows(all=>({...all,[id]:{...all[id],...change}}));
 const chosen=suggested.items.filter(i=>rows[i.productId].include);
 const valid=(i:Item)=>{const n=Number(rows[i.productId].target);return Number.isSafeInteger(n)&&n>=1&&n<=100000;};
 const ready=chosen.length>0&&chosen.every(valid);
 function save(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(busy||!ready)return;
  void send('production/suggestions/approve',{date:suggested.date,lines:chosen.map(i=>({productId:i.productId,shift:rows[i.productId].shift,target:Number(rows[i.productId].target),suggested:i.target}))});
 }
 return <form onSubmit={save}>
  {suggested.items.map(i=>{const row=rows[i.productId];return <div className="suggestion-row" role="group" aria-label={i.name} key={i.productId}>
   <label className="check"><input type="checkbox" checked={row.include} onChange={e=>set(i.productId,{include:e.target.checked})} disabled={busy}/><strong>{i.name}</strong></label>
   <label>Cantidad<input type="number" inputMode="numeric" min="1" max="100000" step="1" required={row.include} value={row.target} onChange={e=>set(i.productId,{target:e.target.value})} disabled={busy||!row.include}/></label>
   <label>Turno<select value={row.shift} onChange={e=>set(i.productId,{shift:e.target.value})} disabled={busy||!row.include}><option value="day">Día</option><option value="night">Noche</option></select></label>
   <p className="muted small">{suggestionBasis(i,suggested.date)}{i.leftover!==null&&' En el último cierre quedaron '+i.leftover+' para vender.'}</p>
  </div>;})}
  <button className="primary" disabled={busy||!ready}>Aprobar y enviar {chosen.length===1?'1 pedido':chosen.length+' pedidos'}</button>
 </form>;
}
export function SuggestedOrders({today,busy,send}:Actions&{today:string}){
 const [date,setDate]=useState(()=>addDays(today,1));
 const {data,failed}=useRemote<Suggested>('production/suggestions?date='+date);
 return <section className="panel" aria-label="Pedido sugerido"><div className="panel-heading"><h2>Pedido sugerido</h2><p className="muted">La app calcula las cantidades con tus ventas. Los trabajadores solo lo ven cuando lo apruebas.</p></div>
  <label>Para el día<input type="date" required min={today} max={addDays(today,60)} value={date} onChange={e=>{if(e.target.value)setDate(e.target.value);}} disabled={busy}/></label>
  {failed&&<p role="alert" className="notice error">No se pudo calcular el pedido para esa fecha.</p>}
  {!data&&!failed&&<p className="empty">Calculando…</p>}
  {data&&!data.items.length&&<p className="empty">{data.ordered.length&&!data.without.length?'Ya pediste todos los productos para ese día.':data.ordered.length?'Los demás productos todavía no tienen ventas para sugerir una cantidad.':'Todavía no hay ventas suficientes para sugerir cantidades. Mientras tanto, haz el pedido a mano.'}</p>}
  {!!data?.items.length&&<SuggestionForm key={data.date} suggested={data} busy={busy} send={send}/>}
  {!!data?.ordered.length&&<p className="muted small">Ya pedidos para ese día: {data.ordered.join(', ')}.</p>}
  {!!data?.items.length&&!!data.without.length&&<p className="muted small">Sin ventas para calcular: {data.without.join(', ')}.</p>}
 </section>;
}
export function LowNotices({products,busy,send}:Actions&{products:{id:string;name:string;low_at?:string|null;low_by?:string|null}[]}){
 const low=products.filter(p=>p.low_at);
 if(!low.length)return null;
 return <section className="panel cash-panel" aria-label="Insumos que quedan pocos"><div className="panel-heading"><h2><AlertTriangle size={20} aria-hidden="true"/> Avisaron que queda poco</h2><p className="muted">El aviso se quita solo cuando registras la llegada del insumo.</p></div>
  {low.map(p=><div className="line" key={p.id}><span>{p.name}<small>{p.low_by} · {dateTime(p.low_at!)}</small></span><button type="button" className="secondary" disabled={busy} aria-label={'Quitar aviso de '+p.name} onClick={()=>void send('low-notices/dismiss',{productId:p.id})}>Quitar aviso</button></div>)}
 </section>;
}
export function DeliverySummary({waiting,different}:{waiting:number;different:number}){
 if(!waiting&&!different)return null;
 return <Link className="worker-order-notice" href="/admin/produccion"><span className="worker-order-icon"><AlertTriangle size={26} aria-hidden="true"/></span><span><strong>{different?(different===1?'1 entrega de hoy no coincide':different+' entregas de hoy no coinciden'):'Entregas sin confirmar'}</strong><small>{waiting?(waiting===1?'Las vendedoras deben confirmar 1 entrega.':'Las vendedoras deben confirmar '+waiting+' entregas.'):'Compara lo preparado con lo recibido.'}</small></span><ArrowRight size={22} aria-hidden="true"/></Link>;
}
type Discarded={id:string;name:string;quantity:number;reason:string;actor:string;created_at:string};
export function OwnerLeftovers(){
 const {data,failed}=useRemote<{pending:LeftoverBatch[];discarded:Discarded[]}>('production/leftovers');
 if(failed)return <p role="alert" className="notice error">No se pudieron cargar los sobrantes separados.</p>;
 if(!data||(!data.pending.length&&!data.discarded.length))return null;
 return <section className="panel" aria-label="Sobrantes separados"><div className="panel-heading"><h2>Sobrantes para budín o pan molido</h2></div>
  {data.pending.map(b=><div className="line" key={b.id}><span>{b.quantity} × {b.name}<small>Separado el {dateTime(b.created_at)}</small></span><span className="status warning">Por usar</span></div>)}
  {data.discarded.map(b=><div className="line" key={b.id}><span>{b.quantity} × {b.name}<small>{b.actor} · {dateTime(b.created_at)} · {b.reason}</small></span><span className="status danger">Se botó</span></div>)}
 </section>;
}
