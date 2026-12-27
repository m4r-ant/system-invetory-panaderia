import {cookies} from 'next/headers';
import {createHash,randomBytes,scryptSync,timingSafeEqual} from 'node:crypto';
import {db} from './db';
import {decodeTotpSecret,matchTotpStep} from './totp.mjs';
export type Role='owner'|'baker'|'pastry'|'helper'|'seller';
export type User={id:string;username:string;display_name:string;role:Role;areas:string[]};
export const COOKIE='universal_session';
export const digest=(s:string)=>createHash('sha256').update(s).digest('hex');
function ownerMfa(username:string){
 const configured:unknown=JSON.parse(process.env.OWNER_MFA_SECRETS??'{}');
 if(!configured||typeof configured!=='object'||Array.isArray(configured))throw Error('OWNER_MFA_SECRETS inválido.');
 const raw=Object.hasOwn(configured,username)?(configured as Record<string,unknown>)[username]:undefined;
 return {required:process.env.NODE_ENV==='production'||raw!==undefined,secret:decodeTotpSecret(raw)};
}
export function verifyPassword(password:string,stored:string){
 const [salt,hash]=stored.split(':');if(!salt||!hash)return false;
 const a=Buffer.from(hash,'hex'),b=scryptSync(password,salt,64);
 return a.length===b.length&&timingSafeEqual(a,b);
}
export async function session():Promise<User|null>{
 const token=(await cookies()).get(COOKIE)?.value;if(!token)return null;
 const r=await db.query<User&{owner_mfa_verified:boolean}>('SELECT u.id,u.username,u.display_name,u.role,u.areas,s.owner_mfa_verified FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=$1 AND s.expires_at>now() AND u.active',[digest(token)]);
 const row=r.rows[0];
 if(!row)return null;
 const {owner_mfa_verified,id,username,display_name,role,areas}=row;
 if(role==='owner'){
  const mfa=ownerMfa(username);
  if(mfa.required&&(!mfa.secret||!owner_mfa_verified))return null;
 }
 return {id,username,display_name,role,areas};
}
export type Account=User&{password_hash:string};
// People may type their username or the email registered for their account. Usernames never contain @.
export async function accountName(typed:string){
 const name=typed.trim().toLowerCase();
 if(!name.includes('@'))return name;
 return (await db.query<{username:string}>('SELECT username FROM users WHERE email=$1 AND active',[name])).rows[0]?.username??name;
}
const attemptKey="encode(sha256(convert_to($1,'UTF8')),'hex')";
export async function tooManyAttempts(name:string){
 const {rows}=await db.query('INSERT INTO login_attempts(username_key,attempts,window_start) VALUES('+attemptKey+",1,now()) ON CONFLICT(username_key) DO UPDATE SET attempts=CASE WHEN login_attempts.window_start<now()-interval '15 minutes' THEN 1 ELSE LEAST(login_attempts.attempts+1,1000) END,window_start=CASE WHEN login_attempts.window_start<now()-interval '15 minutes' THEN now() ELSE login_attempts.window_start END RETURNING attempts",[name]);
 return rows[0].attempts>10;
}
export const clearAttempts=(name:string)=>db.query('DELETE FROM login_attempts WHERE username_key='+attemptKey,[name]);
export async function login(username:string,password:string,otp:unknown){
 const r=await db.query<Account>('SELECT * FROM users WHERE username=$1 AND active',[username]);
 const u=r.rows[0];
 if(!u){scryptSync(password,'universal-dummy-salt',64);return null;}
 if(!verifyPassword(password,u.password_hash))return null;
 return startSession(u,otp);
}
// The caller has already proved who this is. Owners still need their second factor.
export async function startSession(u:Account,otp:unknown){
 const token=randomBytes(32).toString('hex');
 const mfa=u.role==='owner'?ownerMfa(u.username):null;
 if(mfa?.required){
  if(!mfa.secret)return 'mfa_unconfigured';
  if(otp===undefined||otp==='')return 'mfa_required';
  const step=matchTotpStep(mfa.secret,otp);
  if(step===null)return 'mfa_invalid';
  const inserted=await db.query(`WITH accepted AS (
   UPDATE users SET owner_mfa_last_step=$1 WHERE id=$2 AND active AND role='owner' AND password_hash=$3
    AND (owner_mfa_last_step IS NULL OR owner_mfa_last_step<$1) RETURNING id
  ) INSERT INTO sessions(token_hash,user_id,expires_at,owner_mfa_verified)
   SELECT $4,id,now()+interval '12 hours',true FROM accepted`,[step,u.id,u.password_hash,digest(token)]);
  if(!inserted.rowCount)return 'mfa_invalid';
 }else{
  await db.query("INSERT INTO sessions(token_hash,user_id,expires_at) VALUES($1,$2,now()+interval '12 hours')",[digest(token),u.id]);
 }
 (await cookies()).set(COOKIE,token,{httpOnly:true,sameSite:'lax',secure:process.env.NODE_ENV==='production',path:'/',maxAge:43200});
 return {id:u.id,username:u.username,display_name:u.display_name,role:u.role,areas:u.areas} as User;
}
export async function logout(){const jar=await cookies();const t=jar.get(COOKIE)?.value;if(t)await db.query('DELETE FROM sessions WHERE token_hash=$1',[digest(t)]);jar.delete(COOKIE);}
export const home=(role:Role)=>role==='owner'?'/admin':role==='seller'?'/ventas':'/'+({baker:'panaderia',pastry:'pasteleria',helper:'ayudante'}[role]);
