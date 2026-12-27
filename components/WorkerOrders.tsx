'use client';
import {useState,type FormEvent} from 'react';
import Link from 'next/link';
import {ArrowRight,ClipboardList,Clock,Package,Plus,Wheat} from 'lucide-react';
import {groupOrders,orderProgress} from '@/lib/production-view.mjs';
import {addDays} from '@/lib/rules.mjs';
import PreparedFields,{emptyPrepared,preparedBody} from './PreparedFields';
import {countedSince,type Finished} from './WorkerRecords';
type Plan={id:string;product_id:string;name:string;target:number;shift:string;date:string;actual:string|null};
function dateLabel(date:string,today:string){return date===today?'Hoy':date===addDays(today,-1)?'Ayer':date.split('-').reverse().join('/');}
export function WorkerOrderNotice({plans,root,today,failed}:{plans:Plan[];root:string;today:string;failed:boolean}){
 const current=plans.filter(p=>p.date<=today),missing=current.filter(p=>p.actual===null).length;
 return <Link className="worker-order-notice" href={root}><span className="worker-order-icon"><ClipboardList size={26}/></span><span><strong>{failed?'No se pudieron actualizar los pedidos':missing?(missing===1?'Falta anotar 1 pedido':'Falta anotar '+missing+' pedidos'):current.length?'Pedidos anotados':'Ver pedidos del jefe'}</strong><small>{failed?'Abre Pedidos para comprobar la conexión.':'Toca aquí para ver qué preparar.'}</small></span><ArrowRight size={22}/></Link>;
}
function OrderCard({plan:p,product,today,busy,send}:{plan:Plan;product:Finished|undefined;today:string;busy:boolean;send:(path:string,body:unknown)=>Promise<void>}){
 const [mode,setMode]=useState<'prepared'|'waste'|null>(null),[prepared,setPrepared]=useState(emptyPrepared),[afterCount,setAfterCount]=useState(false);
 const progress=orderProgress(p),onlyWaste=mode==='waste',body=preparedBody(prepared,onlyWaste),counted=countedSince(product,p.date)&&!!body?.actual;
 function open(next:'prepared'|'waste'|null){setMode(next);setPrepared(emptyPrepared);setAfterCount(false);}
 function save(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(busy||!body||(counted&&!afterCount))return;
  open(null);void send('production/records',{productId:p.product_id,date:p.date,shift:p.shift,planId:p.id,...body,afterCount});
 }
 return <article className="worker-order-card" aria-label={p.name}>
  <div className="worker-card-top"><span className="worker-order-icon"><Wheat size={27}/></span><span className={'worker-order-status '+progress.state}>{p.date>today&&p.actual===null?'Próximo':progress.state==='met'?'Meta registrada':progress.state==='partial'?'En preparación':'Falta anotar'}</span></div>
  <h3>{p.name}</h3>
  <div className="worker-order-number"><strong>{p.target}</strong><span>{product?.unit??'unidad'} · pedido</span></div>
  <div className="worker-progress-label"><span>Preparado registrado</span><b>{p.actual===null?'Sin registro':p.actual}</b></div>
  {p.actual!==null&&<div className="worker-progress-track" aria-hidden="true"><span style={{width:Math.min(100,Math.max(0,p.target===0?100:Number(p.actual)/p.target*100))+'%'}}/></div>}
  {progress.remaining!==null&&progress.remaining>0&&<p className="worker-remaining">Faltan {progress.remaining} según lo registrado</p>}
  {p.date>today?<p className="worker-future">Pedido para una próxima fecha.</p>:mode?<form onSubmit={save} className="worker-register">
   <PreparedFields value={prepared} onChange={setPrepared} onlyWaste={onlyWaste} again={p.actual!==null} busy={busy}/>
   {!onlyWaste&&p.actual!==null&&<small>Se añade esta cantidad a lo ya registrado.</small>}
   {counted&&<label className="check"><input type="checkbox" checked={afterCount} onChange={e=>setAfterCount(e.target.checked)}/>Lo preparé después del último conteo.</label>}
   <div className="worker-register-buttons"><button type="submit" className="primary" disabled={busy||!body||(counted&&!afterCount)}>Guardar</button><button type="button" className="secondary" disabled={busy} onClick={()=>open(null)}>Cancelar</button></div>
  </form>:<div className="worker-register-buttons"><button className="primary" disabled={busy} onClick={()=>open('prepared')}><Plus size={20}/>{p.actual===null?'Anotar preparado':'Añadir cantidad preparada'}</button><button className="secondary" disabled={busy} onClick={()=>open('waste')}>Se quemó o malogró</button></div>}
 </article>;
}
export function WorkerOrders({plans,products,today,updated,failed,root,busy,send}:{plans:Plan[];products:Finished[];today:string;updated:boolean;failed:boolean;root:string;busy:boolean;send:(path:string,body:unknown)=>Promise<void>}){
 const current=plans.filter(p=>p.date===today),missing=plans.filter(p=>p.date<=today&&p.actual===null).length,groups=groupOrders(plans);
 return <div className="worker-page">
  <section className="worker-hero"><span className="worker-eyebrow">MI TURNO</span><h2>Pedidos del jefe</h2><p>Prepara lo que se pide y anota siempre cuánto salió. Los pedidos nuevos aparecen automáticamente.</p><div className="worker-hero-count"><strong>{current.length}</strong><span>{current.length===1?'pedido':'pedidos'} para hoy{missing>0&&' · falta anotar '+missing}</span></div><span className="worker-sync"><span className={failed?'sync-dot offline':'sync-dot'}/>{failed?'Sin actualización reciente':updated?'Actualización cada 15 segundos':'Consultando pedidos…'}</span></section>
  {failed&&<p role="alert" className="notice error">No se pudo actualizar. Los pedidos mostrados pueden estar desactualizados. Revisa tu conexión.</p>}
  <div className="worker-quick-actions"><Link href={root+'/consumo'}><span className="worker-order-icon"><Package size={26}/></span><span><strong>Insumos</strong><small>Avisa si queda poco o si se acabó.</small></span><ArrowRight size={20}/></Link><Link href={root+'/registro'}><span className="worker-order-icon"><Wheat size={26}/></span><span><strong>Anotar sin pedido</strong><small>Otros productos, y budín o pan molido de sobrantes.</small></span><ArrowRight size={20}/></Link></div>
  {!groups.length&&<section className="panel worker-empty"><ClipboardList size={40}/><h2>{updated&&!failed?'Aún no hay pedidos':'No se pudo confirmar la lista de pedidos'}</h2><p>{updated&&!failed?'Cuando el dueño envíe un pedido para tu área, aparecerá aquí.':'Comprueba la conexión o pulsa Actualizar.'}</p></section>}
  {groups.map(g=><section key={g.date+'|'+g.shift} className="worker-order-group"><div className="worker-group-title"><h2><Clock size={22}/>{dateLabel(g.date,today)} · Turno {g.shift==='day'?'día':'noche'}</h2><small>{g.orders.length===1?'1 pedido':g.orders.length+' pedidos'}</small></div><div className="worker-order-grid">{g.orders.map(p=><OrderCard key={p.id} plan={p} product={products.find(x=>x.id===p.product_id)} today={today} busy={busy} send={send}/>)}</div></section>)}
  <p className="simple-help">Lo que se vende entra a la vitrina cuando la vendedora confirma cuánto recibió.</p>
 </div>;
}
