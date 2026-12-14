'use client';
import {useEffect,useState,type FormEvent} from 'react';
import {Package,ArrowRight} from 'lucide-react';
export default function LoginForm(){
 const [error,setError]=useState(''),[busy,setBusy]=useState(false),[ready,setReady]=useState(false);
 useEffect(()=>setReady(true),[]);
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(!ready||busy)return;setBusy(true);setError('');const f=new FormData(e.currentTarget);
  try{const r=await fetch('/api/v1/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:f.get('username'),password:f.get('password')})});const data=await r.json();if(!r.ok)throw Error(data.message||'No se pudo acceder');window.location.assign(data.home);}catch(e){setError(e instanceof Error?e.message:'No se pudo acceder');}finally{setBusy(false);}
 }
 return <main className="login-screen"><section className="login panel"><div className="brand"><span className="brand-icon"><Package size={24}/></span><div><b>UNIVERSAL</b><small>PANADERÍA</small></div></div><h1>Iniciar sesión</h1><p className="muted">Accede a tu espacio de trabajo.</p><form method="post" onSubmit={submit}><label>Usuario<input name="username" autoComplete="username" required maxLength={100}/></label><label>Contraseña<input name="password" type="password" autoComplete="current-password" required maxLength={200}/></label>{error&&<p role="alert" className="error">{error}</p>}<button className="primary" disabled={!ready||busy}>{busy?'Ingresando…':'Ingresar'} <ArrowRight size={16}/></button></form><small className="muted">Acceso exclusivo del personal autorizado.</small></section></main>;
}
