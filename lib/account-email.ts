import {randomBytes,randomInt,scryptSync} from 'node:crypto';
import nodemailer from 'nodemailer';
import {db} from './db';
import {verifyPassword,type User} from './auth';
import {assert,audit,fail,isOwner,uuid} from './operations';
import {isValidPassword} from './password.mjs';
import {mailSettings,normalizeEmail} from './mail-settings.mjs';

type Purpose='confirm'|'reset';
type Account={id:string;email:string|null;email_verified_at:Date|null};
const codeMinutes=15,maxAttempts=5,maxSends=5;
const hashed=(value:string)=>{const salt=randomBytes(16).toString('hex');return salt+':'+scryptSync(value,salt,64).toString('hex');};
const texts={
 confirm:{subject:'Confirma tu correo',lead:'Escribe este código en la app para confirmar tu correo:'},
 reset:{subject:'Recupera tu contraseña',lead:'Escribe este código en la app para crear una contraseña nueva:'},
};
async function deliver(to:string,subject:string,body:string){
 const settings=mailSettings(process.env);
 if(settings.mode==='off')throw Error('El envío de correos no está configurado.');
 if(settings.mode==='test'){
  await db.query("DELETE FROM test_mail WHERE created_at<now()-interval '1 day'");
  await db.query('INSERT INTO test_mail(recipient,subject,body) VALUES($1,$2,$3)',[to,subject,body]);
  // The owner cannot open the mailbox while recovering their own password.
  console.info('[correo de prueba] '+to+': '+body.replace(/\n+/g,' '));
  return;
 }
 await nodemailer.createTransport(settings.transport).sendMail({from:{name:'Panadería Universal',address:settings.from},to,subject,text:body});
}
// One code a minute and five an hour. A corrected address does not wait the minute.
async function sendCode(userId:string,email:string,purpose:Purpose){
 const code=String(randomInt(1_000_000)).padStart(6,'0');
 const saved=await db.query(`INSERT INTO email_codes(user_id,purpose,email,code_hash,expires_at) VALUES($1,$2,$3,$4,now()+make_interval(mins=>$5))
  ON CONFLICT(user_id,purpose) DO UPDATE SET email=excluded.email,code_hash=excluded.code_hash,expires_at=excluded.expires_at,attempts=0,sent_at=now(),
   sends=CASE WHEN email_codes.window_start<now()-interval '1 hour' THEN 1 ELSE email_codes.sends+1 END,
   window_start=CASE WHEN email_codes.window_start<now()-interval '1 hour' THEN now() ELSE email_codes.window_start END
  WHERE (email_codes.email<>excluded.email OR email_codes.sent_at<now()-interval '1 minute')
   AND (email_codes.sends<$6 OR email_codes.window_start<now()-interval '1 hour') RETURNING user_id`,[userId,purpose,email,hashed(code),codeMinutes,maxSends]);
 if(!saved.rowCount)return 'wait' as const;
 const {subject,lead}=texts[purpose];
 try{
  await deliver(email,subject,lead+'\n\n'+code+'\n\nVence en '+codeMinutes+' minutos. Si no lo pediste, ignora este correo.');
  return 'sent' as const;
 }catch(e){
  console.error('Mail delivery failed',(e as {code?:string}).code??'');
  await db.query("UPDATE email_codes SET sent_at=now()-interval '1 minute' WHERE user_id=$1 AND purpose=$2",[userId,purpose]);
  return 'failed' as const;
 }
}
const invalidCode=()=>fail(400,'CODE_INVALID','El código no es correcto o ya venció. Pide uno nuevo si hace falta.');
// Checks the code and applies the change together. Failed attempts are saved too.
async function redeem(userId:string,purpose:Purpose,code:unknown,apply:(c:import('pg').PoolClient,account:Account)=>Promise<void>){
 const c=await db.connect();
 try{
  await c.query('BEGIN');
  const account=(await c.query<Account>('SELECT id,email,email_verified_at FROM users WHERE id=$1 AND active FOR UPDATE',[userId])).rows[0];
  const row=(await c.query('SELECT email,code_hash FROM email_codes WHERE user_id=$1 AND purpose=$2 AND code_hash IS NOT NULL AND expires_at>now() AND attempts<$3 FOR UPDATE',[userId,purpose,maxAttempts])).rows[0];
  const usable=!!account&&!!row&&row.email===account.email&&(purpose==='confirm'||!!account.email_verified_at);
  const ok=usable&&typeof code==='string'&&/^\d{6}$/.test(code)&&verifyPassword(code,row.code_hash);
  if(ok){
   await c.query('UPDATE email_codes SET code_hash=NULL WHERE user_id=$1 AND purpose=$2',[userId,purpose]);
   await apply(c,account);
  }else if(row)await c.query('UPDATE email_codes SET attempts=attempts+1 WHERE user_id=$1 AND purpose=$2',[userId,purpose]);
  await c.query('COMMIT');
  return ok;
 }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
}

export async function myEmail(u:User){
 const {rows:[a]}=await db.query('SELECT email,email_verified_at IS NOT NULL AS verified FROM users WHERE id=$1',[u.id]);
 return {email:a.email as string|null,verified:a.verified as boolean,mode:mailSettings(process.env).mode};
}
export async function sendMyCode(u:User){
 const a=await myEmail(u);
 if(!a.email)return fail(409,'NO_EMAIL','Pide al dueño que registre tu correo.');
 if(a.verified)return fail(409,'EMAIL_VERIFIED','Tu correo ya está confirmado.');
 const result=await sendCode(u.id,a.email,'confirm');
 if(result==='wait')return fail(429,'CODE_WAIT','Ya se envió un código. Espera un minuto antes de pedir otro. Son hasta '+maxSends+' por hora.');
 if(result==='failed')return fail(503,'MAIL_FAILED','No se pudo enviar el correo. Avisa al dueño.');
 return {email:a.email};
}
export async function confirmMyEmail(u:User,b:any){
 const ok=await redeem(u.id,'confirm',b.code,async c=>{
  await c.query('UPDATE users SET email_verified_at=now() WHERE id=$1',[u.id]);
  await audit(c,u,'user.email_confirm',u.id);
 });
 return ok?{verified:true}:invalidCode();
}
export async function setEmail(u:User,id:string,b:any){
 isOwner(u);
 const email=b.email===null?null:normalizeEmail(b.email);
 assert(uuid(id)&&(b.email===null||email),'Escribe un correo válido, por ejemplo maria@gmail.com.');
 const c=await db.connect();
 try{
  await c.query('BEGIN');
  const a=(await c.query('SELECT email,active FROM users WHERE id=$1 FOR UPDATE',[id])).rows[0];
  if(!a)fail(404,'USER_NOT_FOUND','Usuario no encontrado.');
  if(a.email===email)fail(409,'EMAIL_UNCHANGED','Esa cuenta ya tiene ese correo.');
  await c.query('UPDATE users SET email=$2,email_verified_at=NULL WHERE id=$1',[id,email]);
  await c.query('UPDATE email_codes SET code_hash=NULL WHERE user_id=$1',[id]);
  await audit(c,u,'user.email',id,{removed:email===null});
  await c.query('COMMIT');
 }catch(e){
  await c.query('ROLLBACK');
  if((e as {code?:string}).code==='23505')return fail(409,'EMAIL_EXISTS','Otra cuenta ya usa ese correo.');
  throw e;
 }finally{c.release();}
 return {id,delivery:email?await sendCode(id,email,'confirm'):null};
}
export async function accountEmails(u:User){
 isOwner(u);
 const accounts=await db.query('SELECT id,username,display_name,role,email,email_verified_at IS NOT NULL AS verified FROM users WHERE active ORDER BY display_name');
 const {mode}=mailSettings(process.env);
 const mail=mode==='test'?await db.query("SELECT id,recipient,subject,body,created_at FROM test_mail WHERE created_at>now()-interval '1 day' ORDER BY created_at DESC LIMIT 20"):{rows:[]};
 return {mode,accounts:accounts.rows,mail:mail.rows};
}

// Public. The answer never tells whether the account or its email exist, so the caller must not wait for this.
export async function startRecovery(username:string){
 const a=(await db.query<Account>('SELECT id,email,email_verified_at FROM users WHERE username=$1 AND active',[username])).rows[0];
 if(a?.email&&a.email_verified_at)await sendCode(a.id,a.email,'reset');
}
export async function finishRecovery(username:string,b:any){
 assert(isValidPassword(b.password),'La contraseña debe tener al menos 5 caracteres (máximo 200).');
 const {rows:[u]}=await db.query<User>('SELECT id,username,display_name,role,areas FROM users WHERE username=$1 AND active',[username]);
 // Unknown accounts take about as long as a wrong code.
 if(!u){scryptSync('000000','universal-dummy-salt',64);return invalidCode();}
 const ok=await redeem(u.id,'reset',b.code,async c=>{
  await c.query('UPDATE users SET password_hash=$2 WHERE id=$1',[u.id,hashed(b.password)]);
  await c.query('DELETE FROM sessions WHERE user_id=$1',[u.id]);
  await c.query("DELETE FROM login_attempts WHERE username_key=encode(sha256(convert_to($1,'UTF8')),'hex')",[username]);
  await audit(c,u,'user.password_recover',u.id);
 });
 return ok?{ok:true}:invalidCode();
}
