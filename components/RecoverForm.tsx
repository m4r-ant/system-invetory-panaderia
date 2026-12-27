'use client';
import {useEffect,useState,type FormEvent} from 'react';
import Link from 'next/link';
import {MAX_PASSWORD_LENGTH,MIN_PASSWORD_LENGTH} from '@/lib/password.mjs';
import {errorText,postJson} from './AccountEmail';
import {LoginFrame} from './LoginForm';
import PasswordInput from './PasswordInput';

export default function RecoverForm(){
 const [step,setStep]=useState<'user'|'code'|'done'>('user'),[username,setUsername]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false),[ready,setReady]=useState(false);
 useEffect(()=>setReady(true),[]);
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(!ready||busy)return;
  const f=new FormData(e.currentTarget);setBusy(true);setError('');
  try{
   if(step==='user'){await postJson('auth/recover',{username});setStep('code');}
   else{await postJson('auth/recover/confirm',{username,code:String(f.get('code')).trim(),password:f.get('password')});setStep('done');}
  }catch(e){setError(errorText(e));}finally{setBusy(false);}
 }
 return <LoginFrame title="Recuperar contraseña" lead={step==='user'?'Enviaremos un código a tu correo confirmado.':step==='code'?'Si '+username.trim()+' tiene un correo confirmado, te llegará un código. Vence en 15 minutos.':'Tu contraseña cambió. Ya puedes entrar con la nueva.'}>
  {step!=='done'&&<form method="post" onSubmit={submit}>
   {step==='user'?<label>Usuario o correo<input name="username" autoComplete="username" autoCapitalize="none" required maxLength={254} value={username} onChange={e=>setUsername(e.target.value)}/></label>:<>
    <label>Código de 6 números<input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required autoFocus/></label>
    <PasswordInput label="Contraseña nueva" name="password" autoComplete="new-password" minLength={MIN_PASSWORD_LENGTH} maxLength={MAX_PASSWORD_LENGTH} required/></>}
   {error&&<p role="alert" className="error">{error}</p>}
   <button className="primary" disabled={!ready||busy}>{busy?'Un momento…':step==='user'?'Enviar código':'Cambiar contraseña'}</button>
   {step==='code'&&<button type="button" className="secondary" disabled={busy} onClick={()=>{setStep('user');setError('');}}>Pedir otro código</button>}
  </form>}
  <Link className="simple-text-link" href="/login">{step==='done'?'Ir a iniciar sesión':'Volver a iniciar sesión'}</Link>
  {step!=='done'&&<small className="muted">¿No tienes un correo confirmado? Pide ayuda al dueño.</small>}
 </LoginFrame>;
}
