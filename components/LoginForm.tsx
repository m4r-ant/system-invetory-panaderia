'use client';
import {useEffect,useState,type FormEvent,type ReactNode} from 'react';
import Link from 'next/link';
import {ArrowRight} from 'lucide-react';
import {errorText,postJson} from './AccountEmail';
import PasswordInput from './PasswordInput';
import {BrandLogo} from './BrandLogo';
export function LoginFrame({title,lead,children}:{title:string;lead:string;children:ReactNode}){
 return <main className="login-screen">
  <section className="login panel" aria-labelledby="login-title">
   <div className="login-brand">
    <BrandLogo/>
   </div>
   <div className="login-body">
    <header>
     <h1 id="login-title">{title}</h1>
     <p className="muted">{lead}</p>
    </header>
    {children}
   </div>
  </section>
 </main>;
}
const googleErrors:Record<string,string>={
 config:'Falta conectar la app con Google. Mientras tanto, entra con tu usuario o correo.',
 cancelled:'No se completó el ingreso con Google.',
 expired:'El ingreso con Google venció. Inténtalo otra vez.',
 failed:'No se pudo conectar con Google. Inténtalo otra vez o usa tu contraseña.',
 unknown:'Ese correo de Google todavía no está confirmado en ninguna cuenta. Entra con tu usuario o correo y confírmalo en Mi cuenta. Si no aparece ahí, pide al dueño que lo registre.',
 mfa:'Falta configurar el segundo factor de esta cuenta. Contacta al responsable del sistema.',
};
function GoogleMark(){
 return <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>;
}
const otpField=<label>Código de verificación<input name="otp" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required autoFocus/></label>;
export default function LoginForm({offerGoogle,google}:{offerGoogle:boolean;google?:string}){
 const [error,setError]=useState(google?googleErrors[google]??'':''),[busy,setBusy]=useState(false),[ready,setReady]=useState(false);
 const [needsOtp,setNeedsOtp]=useState(false);
 const googleCode=google==='code';
 useEffect(()=>setReady(true),[]);
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(!ready||busy)return;setBusy(true);setError('');const f=new FormData(e.currentTarget);
  try{
   const data=await postJson(googleCode?'auth/google/code':'auth/login',googleCode?{otp:f.get('otp')}:{username:f.get('username'),password:f.get('password'),otp:f.get('otp')??undefined});
   window.location.assign(data.home);
  }catch(e){
   const code=(e as {code?:string}).code;
   if(code==='MFA_REQUIRED'||code==='MFA_INVALID')setNeedsOtp(true);
   setError(errorText(e));setBusy(false);
  }
 }
 const submitButton=<button className="primary" disabled={!ready||busy}>{busy?'Ingresando…':'Ingresar'} <ArrowRight size={16} aria-hidden="true"/></button>;
 const message=error&&<p role="alert" className="error">{error}</p>;
 if(googleCode)return <LoginFrame title="Un paso más" lead="Escribe el código de tu aplicación de autenticación.">
  <form method="post" onSubmit={submit}>{otpField}{message}{submitButton}</form>
  <Link className="simple-text-link" href="/login">Volver a iniciar sesión</Link>
 </LoginFrame>;
 return <LoginFrame title="Iniciar sesión" lead="Accede a tu espacio de trabajo.">
  <form method="post" onSubmit={submit}>
   <label>Usuario o correo<input name="username" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} required maxLength={254}/></label>
   <PasswordInput label="Contraseña" name="password" autoComplete="current-password" required maxLength={200}/>
   {needsOtp&&otpField}
   {message}
   {submitButton}
  </form>
  {offerGoogle&&<><p className="login-or" aria-hidden="true">o</p>
   {/* A plain link: it leaves the app, so the router must not prefetch it. */}
   <a className="secondary google-button" href="/api/v1/auth/google"><GoogleMark/>Ingresar con Google</a></>}
  <Link className="simple-text-link" href="/login/recuperar">Olvidé mi contraseña</Link>
  <small className="muted">Acceso exclusivo del personal autorizado.</small>
 </LoginFrame>;
}
