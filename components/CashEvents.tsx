'use client';
import {useState,type FormEvent} from 'react';
import {parseCents} from '@/lib/money.mjs';

export type CashEvent={id:string;kind:string;direction:'in'|'out'|'none';amount_cents:number;note:string|null;created_at:string;voided_at:string|null};
type Actions={busy:boolean;send:(path:string,body:unknown)=>Promise<void>};
const kinds:Record<string,string>={supplier:'Pago a proveedor',purchase:'Compra o gasto',withdrawal:'Retiro de dinero',deposit:'Ingreso de sencillo',other:'Otro'};
const money=(cents:number)=>new Intl.NumberFormat('es-PE',{style:'currency',currency:'PEN'}).format(cents/100);
const time=(value:string)=>new Date(value).toLocaleTimeString('es-PE',{timeZone:'America/Lima',hour:'2-digit',minute:'2-digit'});
const amount=(e:CashEvent)=>e.direction==='none'?'Sin dinero':(e.direction==='in'?'+ ':'− ')+money(e.amount_cents);

export function CashEventList({events,busy,send}:{events:CashEvent[]}&Partial<Actions>){
 return <>{events.map(e=><div className="line cash-event" key={e.id}>
  <span>{kinds[e.kind]}<small>{time(e.created_at)}{e.note&&' · '+e.note}{e.voided_at&&' · Anulado'}</small></span>
  <b className={e.voided_at?'voided':undefined}>{amount(e)}</b>
  {send&&!e.voided_at&&<button type="button" className="secondary" disabled={busy} aria-label={'Anular '+kinds[e.kind]+' '+amount(e)} onClick={()=>void send('cash/events/'+e.id+'/void',{})}>Anular</button>}
 </div>)}</>;
}
export default function CashEvents({events,busy,send}:Actions&{events:CashEvent[]}){
 const [kind,setKind]=useState(''),[direction,setDirection]=useState('out'),[error,setError]=useState('');
 const other=kind==='other',withMoney=!other||direction!=='none';
 function save(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(busy)return;
  const f=new FormData(e.currentTarget),amountCents=withMoney?parseCents(f.get('amount')):0,note=String(f.get('note')??'').trim();
  if(withMoney&&!amountCents){setError('Escribe un monto mayor que cero, por ejemplo 35.50.');return;}
  if(other&&!note){setError('Cuenta qué pasó.');return;}
  setError('');void send('cash/events',{kind,amountCents,note:note||null,...(other?{direction}:{})});
 }
 return <section className="panel cash-panel" aria-label="Eventos de caja">
  <div className="panel-heading"><h2>Eventos de caja</h2><p className="muted">Anota el dinero que sale o entra aparte de las ventas, para que la caja cuadre.</p></div>
  <form onSubmit={save}>
   <div className="form-grid">
    <label>¿Qué pasó?<select required value={kind} onChange={e=>setKind(e.target.value)} disabled={busy}><option value="">Seleccionar</option>{Object.entries(kinds).map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label>
    {other&&<label>¿Se movió dinero?<select value={direction} onChange={e=>setDirection(e.target.value)} disabled={busy}><option value="out">Salió dinero</option><option value="in">Entró dinero</option><option value="none">No, solo anotar</option></select></label>}
    {withMoney&&<label>Monto en efectivo (S/)<input name="amount" inputMode="decimal" placeholder="35.50" required disabled={busy}/></label>}
    <label>{other?'Detalle':'Detalle (opcional)'}<input name="note" maxLength={300} required={other} autoComplete="off" disabled={busy}/></label>
   </div>
   {error&&<p role="alert" className="notice error">{error}</p>}
   <button className="primary" disabled={busy}>Guardar evento</button>
  </form>
  <CashEventList events={events} busy={busy} send={send}/>
 </section>;
}
