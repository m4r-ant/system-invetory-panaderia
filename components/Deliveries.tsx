'use client';
import {useState,type FormEvent} from 'react';
import {shiftLabel} from './WorkerRecords';

export type Delivery={id:string;name:string;unit:string;actual:number;shift:string;date:string;created_at:string;actor:string;counted:boolean};
type Actions={busy:boolean;send:(path:string,body:unknown)=>Promise<void>};
function DeliveryCard({delivery:d,busy,send}:Actions&{delivery:Delivery}){
 const [received,setReceived]=useState(''),[inCount,setInCount]=useState(''),[note,setNote]=useState('');
 const n=/^\d{1,6}$/.test(received)&&Number(received)<=100000?Number(received):null;
 const askCount=d.counted&&n!==null&&n>0,different=n!==null&&n!==d.actual;
 function save(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(busy||n===null||(askCount&&!inCount))return;
  void send('production/deliveries/'+d.id+'/receive',{received:n,note:note.trim()||null,...(askCount?{afterCount:inCount==='no'}:{})});
 }
 return <article className="order-card" aria-label={'Entrega de '+d.name}>
  <header><strong>{d.name}</strong><small>Turno {shiftLabel(d.shift)} del {d.date.slice(8)}/{d.date.slice(5,7)}</small></header>
  <p>{d.actor} anotó <strong>{d.actual}</strong>.</p>
  <form onSubmit={save}>
   <label>¿Cuántos recibiste?<input type="number" inputMode="numeric" min="0" max="100000" step="1" required value={received} onChange={e=>setReceived(e.target.value)} disabled={busy}/></label>
   {different&&<><p className="warning-text" role="status">No coincide con lo anotado. El dueño verá la diferencia.</p><label>Nota (opcional)<input maxLength={300} value={note} onChange={e=>setNote(e.target.value)} disabled={busy}/></label></>}
   {askCount&&<label>Este producto se contó después de prepararlo. ¿Ya incluiste esta entrega en ese conteo?<select required value={inCount} onChange={e=>setInCount(e.target.value)} disabled={busy}><option value="">Seleccionar</option><option value="no">No, llegó después</option><option value="yes">Sí, ya estaba contada</option></select></label>}
   <button className="primary full" disabled={busy||n===null||(askCount&&!inCount)}>Confirmar recepción</button>
  </form>
 </article>;
}
export default function Deliveries({deliveries,busy,send}:Actions&{deliveries:Delivery[]}){
 if(!deliveries.length)return null;
 return <section className="panel cash-panel" aria-label="Entregas por confirmar">
  <div className="panel-heading"><h2>Entregas por confirmar ({deliveries.length})</h2><p className="muted">Cuenta lo que llegó del taller. Al confirmar, entra a la vitrina.</p></div>
  <div className="order-grid">{deliveries.map(d=><DeliveryCard key={d.id} delivery={d} busy={busy} send={send}/>)}</div>
 </section>;
}
