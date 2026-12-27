'use client';
import {useId,useState,type ComponentProps} from 'react';
import {Eye,EyeOff} from 'lucide-react';

export default function PasswordInput({label,...input}:{label:string}&Omit<ComponentProps<'input'>,'type'|'id'>){
 const id=useId(),[visible,setVisible]=useState(false);
 return <div className="password-group">
  <label htmlFor={id}>{label}</label>
  <div className="password-field">
   <input {...input} id={id} type={visible?'text':'password'} autoCapitalize="none" autoCorrect="off" spellCheck={false}/>
   <button type="button" aria-label={visible?'Ocultar contraseña':'Mostrar contraseña'} aria-controls={id} onClick={()=>setVisible(x=>!x)}>
    {visible?<EyeOff size={20} aria-hidden="true"/>:<Eye size={20} aria-hidden="true"/>}
   </button>
  </div>
 </div>;
}
