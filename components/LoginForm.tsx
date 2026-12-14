'use client';
import {useEffect,useState,type FormEvent} from 'react';
import {Package,ArrowRight} from 'lucide-react';
export default function LoginForm(){
 const [error,setError]=useState(''),[busy,setBusy]=useState(false),[ready,setReady]=useState(false);
 const [needsOtp,setNeedsOtp]=useState(false);
 useEffect(()=>setReady(true),[]);
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(!ready||busy)return;setBusy(true);setError('');const f=new FormData(e.currentTarget);
  try{
   const response=await fetch('/api/v1/auth/login',{
    method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({username:f.get('username'),password:f.get('password'),otp:f.get('otp')??undefined}),
   });
   const data=await response.json();
   if(data.code==='MFA_REQUIRED'||data.code==='MFA_INVALID')setNeedsOtp(true);
   if(!response.ok)throw Error(data.message||'No se pudo acceder');
   window.location.assign(data.home);
  }catch(e){setError(e instanceof Error?e.message:'No se pudo acceder');}finally{setBusy(false);}
 }
 return <main className="login-screen">
  <section className="login panel" aria-labelledby="login-title">
   <div className="login-brand">
    <div className="brand">
     <span className="brand-icon"><Package size={24} aria-hidden="true"/></span>
     <div><b>UNIVERSAL</b><small>PANADERÍA</small></div>
    </div>
   </div>
   <div className="login-body">
    <header>
     <h1 id="login-title">Iniciar sesión</h1>
     <p className="muted">Accede a tu espacio de trabajo.</p>
    </header>
    <form method="post" onSubmit={submit}>
     <label>Usuario<input name="username" autoComplete="username" required maxLength={100} onChange={()=>setNeedsOtp(false)}/></label>
     <label>Contraseña<input name="password" type="password" autoComplete="current-password" required maxLength={200}/></label>
     {needsOtp&&<label>Código de verificación<input name="otp" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required autoFocus/></label>}
     {error&&<p role="alert" className="error">{error}</p>}
     <button className="primary" disabled={!ready||busy}>{busy?'Ingresando…':'Ingresar'} <ArrowRight size={16} aria-hidden="true"/></button>
    </form>
    <small className="muted">Acceso exclusivo del personal autorizado.</small>
   </div>
  </section>
 </main>;
}
