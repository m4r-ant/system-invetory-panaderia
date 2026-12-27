'use client';
import {useState,type FormEvent} from 'react';
import Link from 'next/link';
import {ArrowRight,Mail} from 'lucide-react';
import {useRemote} from './useRemote';

type MyEmail={email:string|null;verified:boolean;mode:'off'|'test'|'smtp'};
type Reload=()=>Promise<void>;
export async function postJson(path:string,body:unknown){
 const r=await fetch('/api/v1/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 const data=await r.json();
 if(!r.ok)throw Object.assign(Error(data.message||'No se pudo completar.'),{code:data.code});
 return data;
}
export const errorText=(e:unknown)=>e instanceof TypeError?'Sin conexión. Inténtalo otra vez.':e instanceof Error?e.message:'No se pudo completar.';

export function EmailNotice({root}:{root:string}){
 const {data}=useRemote<MyEmail>('account/email');
 if(!data?.email||data.verified)return null;
 return <Link className="worker-order-notice" href={root+'/cuenta'}><span className="worker-order-icon"><Mail size={26} aria-hidden="true"/></span><span><strong>Confirma tu correo</strong><small>Así podrás entrar con Google y recuperar tu contraseña.</small></span><ArrowRight size={22} aria-hidden="true"/></Link>;
}
export function MyEmailPanel({reload}:{reload:Reload}){
 const {data,failed}=useRemote<MyEmail>('account/email');
 const [code,setCode]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 async function run(work:()=>Promise<void>){setBusy(true);setError('');setNotice('');try{await work();}catch(e){setError(errorText(e));}finally{setBusy(false);}}
 function confirm(e:FormEvent<HTMLFormElement>){e.preventDefault();if(!busy)void run(async()=>{await postJson('account/email/confirm',{code});await reload();});}
 const resend=()=>void run(async()=>{const {email}=await postJson('account/email/send',{});setNotice('Enviamos un código a '+email+'.');});
 return <section className="panel account-email" aria-label="Mi correo"><div className="panel-heading"><h2>Mi correo</h2><p className="muted">Confírmalo para entrar con Google y para recuperar tu contraseña si la olvidas.</p></div>
  {failed&&<p role="alert" className="notice error">No se pudo consultar tu correo. Pulsa Actualizar.</p>}
  {data&&!data.email&&<p>Tu cuenta no tiene correo. Puedes seguir usándola igual. El dueño lo registra en Configuración → Correos.</p>}
  {data?.email&&<div className="line"><span className="account-address">{data.email}</span><span className={'status '+(data.verified?'ok':'warning')}>{data.verified?'Confirmado':'Falta confirmar'}</span></div>}
  {data?.email&&!data.verified&&<form onSubmit={confirm}>
   <label>Código de 6 números que llegó a tu correo<input value={code} onChange={e=>setCode(e.target.value.replace(/\D/g,''))} inputMode="numeric" autoComplete="one-time-code" maxLength={6} required disabled={busy}/></label>
   {data.mode==='test'&&<p className="muted small">Modo de prueba: no salen correos reales. El dueño ve el código en Configuración → Correos.</p>}
   <div className="order-actions"><button className="primary" disabled={busy||code.length!==6}>Confirmar correo</button><button type="button" className="secondary" disabled={busy} onClick={resend}>Enviar otro código</button></div>
  </form>}
  {error&&<p role="alert" className="notice error">{error}</p>}
  {notice&&<p role="status" className="notice success">{notice}</p>}
 </section>;
}

type Account={id:string;username:string;display_name:string;role:string;email:string|null;verified:boolean};
type TestMail={id:string;recipient:string;subject:string;body:string;created_at:string};
type Emails={mode:MyEmail['mode'];accounts:Account[];mail:TestMail[]};
const modeText={
 smtp:'Los códigos se envían de verdad desde el correo de la panadería.',
 test:'Modo de prueba: no salen correos reales. Los códigos aparecen abajo, en el buzón de prueba.',
 off:'El envío de correos está apagado o incompleto. Puedes registrar correos, pero nadie recibirá códigos.',
};
const dateTime=(value:string)=>new Date(value).toLocaleString('es-PE',{timeZone:'America/Lima',dateStyle:'short',timeStyle:'short'});
function EmailRow({account:a,busy,onSave}:{account:Account;busy:boolean;onSave:(a:Account,email:string|null)=>void}){
 const [email,setEmail]=useState(a.email??''),changed=email.trim().toLowerCase()!==(a.email??'');
 return <form className="email-row" aria-label={'Correo de '+a.display_name} onSubmit={e=>{e.preventDefault();if(!busy&&changed)onSave(a,email.trim()||null);}}>
  <div><strong>{a.display_name}</strong><small>{a.username}</small></div>
  <label>Correo<input type="email" maxLength={254} autoComplete="off" value={email} onChange={e=>setEmail(e.target.value)} disabled={busy}/></label>
  <span className={'status '+(a.verified?'ok':'warning')}>{a.verified?'Confirmado':a.email?'Falta confirmar':'Sin correo'}</span>
  <button className="secondary" disabled={busy||!changed}>{a.email&&!email.trim()?'Quitar':'Guardar'}</button>
 </form>;
}
export function OwnerEmails({reload}:{reload:Reload}){
 const [version,setVersion]=useState(0),{data,failed}=useRemote<Emails>('account-emails?v='+version);
 const [last,setLast]=useState<Emails|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 // Keeps the list on screen while it reloads.
 if(data&&data!==last)setLast(data);
 const shown=data??last;
 async function save(a:Account,email:string|null){
  setBusy(true);setError('');setNotice('');
  try{
   const {delivery}=await postJson('users/'+a.id+'/email',{email});
   if(delivery==='failed')setError('El correo quedó registrado, pero no se pudo enviar el código. Revisa el envío de correos.');
   else setNotice(!email?'Correo quitado.':delivery==='wait'?'Correo registrado. Ya se enviaron varios códigos: '+a.display_name+' puede pedir otro más tarde desde su cuenta.':'Correo registrado. '+a.display_name+' debe entrar a su cuenta y escribir el código.');
   setVersion(v=>v+1);
  }catch(e){setError(errorText(e));}finally{setBusy(false);}
 }
 return <div className="simple-page">
  <section className="panel" aria-label="Correos de las cuentas"><div className="panel-heading"><h2>Correos de las cuentas</h2><p className="muted">Son opcionales. Cada persona puede entrar con su usuario o su correo. Con el correo confirmado también puede entrar con Google y recuperar su contraseña sola.</p></div>
   {shown&&<p className={shown.mode==='smtp'?'muted':'notice pending'}>{modeText[shown.mode]}</p>}
   {failed&&<p role="alert" className="notice error">No se pudieron cargar los correos.</p>}
   {error&&<p role="alert" className="notice error">{error}</p>}
   {notice&&<p role="status" className="notice success">{notice}</p>}
   {!shown&&!failed&&<p className="empty">Cargando correos…</p>}
   {shown?.accounts.map(a=><EmailRow key={a.id+(a.email??'')} account={a} busy={busy} onSave={(x,email)=>void save(x,email)}/>)}
  </section>
  <MyEmailPanel key={version} reload={reload}/>
  {shown?.mode==='test'&&<section className="panel" aria-label="Buzón de prueba"><div className="panel-heading"><h2>Buzón de prueba</h2><p className="muted">Lo que habría llegado por correo en las últimas 24 horas.</p></div>
   {!shown.mail.length&&<p className="empty">Todavía no hay correos de prueba.</p>}
   {shown.mail.map(m=><details className="simple-sale" key={m.id}><summary><span><strong>{m.subject}</strong><small>Para {m.recipient}</small></span><span>{dateTime(m.created_at)}</span></summary><p className="test-mail-body">{m.body}</p></details>)}
  </section>}
 </div>;
}
