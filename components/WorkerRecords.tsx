'use client';
import {useState,type FormEvent} from 'react';
import {addDays,localDate} from '@/lib/rules.mjs';
import PreparedFields,{emptyPrepared,preparedBody} from './PreparedFields';
import {useRemote} from './useRemote';

type Actions={busy:boolean;send:(path:string,body:unknown)=>Promise<void>};
export type Finished={id:string;name:string;unit:string;sellable:boolean;last_count_at:string|null};
type Plan={id:string;product_id:string;shift:string;date:string};
export type ProductionRecord={
 id:string;name:string;unit:string;actual:number|null;wasted:number;waste_reason:string|null;needs_receipt:boolean;
 received:number|null;received_at:string|null;received_note:string|null;received_by:string|null;actor:string;date:string;shift:string;created_at:string;
 leftovers:{name:string;quantity:number}[]|null;
};
export type LeftoverBatch={id:string;name:string;unit:string;quantity:number;created_at:string};
const dayMonth=(date:string)=>date.slice(8)+'/'+date.slice(5,7);
const dateTime=(value:string)=>new Date(value).toLocaleString('es-PE',{timeZone:'America/Lima',dateStyle:'short',timeStyle:'short'});
export const shiftLabel=(shift:string)=>shift==='day'?'día':'noche';
// Only products that are not sold go straight to the stock, so only they can clash with a count.
export const countedSince=(p:Finished|undefined,date:string)=>!!p&&!p.sellable&&!!p.last_count_at&&localDate(new Date(p.last_count_at))>=date;

function ShiftFields({date,shift,today,onDate,onShift,busy}:{date:string;shift:string;today:string;onDate:(v:string)=>void;onShift:(v:string)=>void;busy:boolean}){
 const yesterday=addDays(today,-1);
 return <><div className="form-grid">
  <label>¿De qué día es tu turno?<select value={date} onChange={e=>onDate(e.target.value)} disabled={busy}><option value={today}>Hoy ({dayMonth(today)})</option><option value={yesterday}>Ayer ({dayMonth(yesterday)})</option></select></label>
  <label>Turno<select required value={shift} onChange={e=>onShift(e.target.value)} disabled={busy}><option value="">Seleccionar</option><option value="day">Día</option><option value="night">Noche</option></select></label>
 </div><p className="muted small">Si tu turno noche empezó ayer y ya pasó la medianoche, elige Ayer.</p></>;
}
export function RecordPrepared({finished,plans,today,busy,send}:Actions&{finished:Finished[];plans:Plan[];today:string}){
 const [productId,setProductId]=useState(''),[date,setDate]=useState(today),[shift,setShift]=useState(''),[prepared,setPrepared]=useState(emptyPrepared),[afterCount,setAfterCount]=useState(false);
 const product=finished.find(p=>p.id===productId),body=preparedBody(prepared);
 const counted=countedSince(product,date)&&!!body?.actual;
 const ready=!!product&&!!shift&&!!body&&(!counted||afterCount);
 function save(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(busy||!ready)return;
  void send('production/records',{productId,date,shift,...body,planId:plans.find(p=>p.product_id===productId&&p.shift===shift&&p.date===date)?.id??null,afterCount});
 }
 return <section className="panel"><div className="panel-heading"><h2>Anotar cantidad preparada</h2><p className="muted">Anota siempre lo que salió bien, aunque no haya pedido. Lo quemado o malogrado va aparte.</p></div>
  <form onSubmit={save}>
   <label>Producto<select required value={productId} onChange={e=>{setProductId(e.target.value);setAfterCount(false);}} disabled={busy}><option value="">Seleccionar</option>{finished.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
   <ShiftFields date={date} shift={shift} today={today} onDate={setDate} onShift={setShift} busy={busy}/>
   <PreparedFields value={prepared} onChange={setPrepared} busy={busy}/>
   {counted&&<label className="check"><input type="checkbox" checked={afterCount} onChange={e=>setAfterCount(e.target.checked)}/>Lo preparé después del último conteo.</label>}
   <button className="primary" disabled={busy||!ready}>Guardar</button>
  </form></section>;
}
export function LeftoversToUse({finished,today,busy,send}:Actions&{finished:Finished[];today:string}){
 const {data,failed}=useRemote<{pending:LeftoverBatch[]}>('production/leftovers');
 const [chosen,setChosen]=useState<string[]>([]),[outcome,setOutcome]=useState<'made'|'discarded'>('made'),[productId,setProductId]=useState(''),[amount,setAmount]=useState(''),[date,setDate]=useState(today),[shift,setShift]=useState(''),[reason,setReason]=useState(''),[afterCount,setAfterCount]=useState(false);
 if(failed)return <p role="alert" className="notice error">No se pudieron cargar los sobrantes por usar. Pulsa Actualizar.</p>;
 if(!data?.pending.length)return null;
 const product=finished.find(p=>p.id===productId),counted=countedSince(product,date),n=Number(amount);
 const ready=chosen.length>0&&(outcome==='discarded'?!!reason.trim():!!product&&!!shift&&Number.isSafeInteger(n)&&n>=1&&n<=100000&&(!counted||afterCount));
 function save(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(busy||!ready)return;
  void send('production/leftovers',outcome==='discarded'?{batchIds:chosen,discardReason:reason.trim()}:{batchIds:chosen,productId,actual:n,date,shift,afterCount});
 }
 return <section className="panel" aria-label="Sobrantes para budín o pan molido"><div className="panel-heading"><h2>Sobrantes para budín o pan molido</h2><p className="muted">Los separaron las vendedoras al cerrar la caja. Marca los que usaste.</p></div>
  <form onSubmit={save}>
   {data.pending.map(b=><label className="check" key={b.id}><input type="checkbox" checked={chosen.includes(b.id)} disabled={busy} onChange={e=>setChosen(list=>e.target.checked?[...list,b.id]:list.filter(id=>id!==b.id))}/><span>{b.quantity} × {b.name}<small>Separado el {dateTime(b.created_at)}</small></span></label>)}
   {chosen.length>0&&<>
    <label>¿Qué hiciste con ellos?<select value={outcome} onChange={e=>setOutcome(e.target.value as 'made'|'discarded')} disabled={busy}><option value="made">Preparé otro producto</option><option value="discarded">Se tuvo que botar</option></select></label>
    {outcome==='made'?<>
     <label>¿Qué salió?<select required value={productId} onChange={e=>{setProductId(e.target.value);setAfterCount(false);}} disabled={busy}><option value="">Seleccionar</option>{finished.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
     <p className="muted small">Si no aparece el budín o el pan molido, pide al dueño que lo registre en Productos.</p>
     <label>¿Cuántas unidades salieron?<input type="number" inputMode="numeric" min="1" max="100000" step="1" required value={amount} onChange={e=>setAmount(e.target.value)} disabled={busy}/></label>
     <ShiftFields date={date} shift={shift} today={today} onDate={setDate} onShift={setShift} busy={busy}/>
     {counted&&<label className="check"><input type="checkbox" checked={afterCount} onChange={e=>setAfterCount(e.target.checked)}/>Lo preparé después del último conteo.</label>}
    </>:<label>¿Por qué se botó?<input required maxLength={300} value={reason} onChange={e=>setReason(e.target.value)} disabled={busy}/></label>}
    <button className="primary" disabled={busy||!ready}>Guardar sobrantes usados</button>
   </>}
  </form></section>;
}
function receiptText(r:ProductionRecord){
 if(!r.needs_receipt)return null;
 if(r.received===null)return {tone:'warning',text:'Falta que ventas confirme'};
 if(r.received===r.actual)return {tone:'ok',text:'Recibido completo'};
 return {tone:'danger',text:'Ventas recibió '+r.received};
}
export function ProductionRecords({owner=false}:{owner?:boolean}){
 const {data,failed}=useRemote<ProductionRecord[]>('production/records');
 return <section className="panel" aria-label="Producción anotada"><div className="panel-heading"><h2>{owner?'Lo que anotaron los trabajadores':'Lo que anoté'}</h2><p className="muted">{owner?'Compara lo preparado con lo que recibieron las vendedoras.':'Tus últimos registros y lo que confirmó ventas.'}</p></div>
  {failed&&<p role="alert" className="notice error">No se pudo cargar la producción. Pulsa Actualizar.</p>}
  {!data&&!failed&&<p className="empty">Cargando producción…</p>}
  {data?.length===0&&<p className="empty">Todavía no hay cantidades anotadas.</p>}
  {data?.map(r=>{const receipt=receiptText(r);return <div className="line production-record" key={r.id}>
   <span><strong>{r.actual===null?'':r.actual+' × '}{r.name}</strong>
    <small>{owner?r.actor+' · ':''}Turno {shiftLabel(r.shift)} del {dayMonth(r.date)} · Anotado {dateTime(r.created_at)}</small>
    {r.wasted>0&&<small className="warning-text">Quemado o malogrado: {r.wasted}. {r.waste_reason}</small>}
    {r.leftovers&&<small>Hecho con sobrantes: {r.leftovers.map(l=>l.quantity+' × '+l.name).join(', ')}</small>}
    {r.received_by&&<small>Lo recibió {r.received_by}{r.received_note?': '+r.received_note:''}</small>}</span>
   {receipt&&<span className={'status '+receipt.tone}>{receipt.text}</span>}
  </div>;})}
 </section>;
}
