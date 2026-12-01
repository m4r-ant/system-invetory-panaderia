import {cookies} from 'next/headers';
import {createHash,randomBytes,scryptSync,timingSafeEqual} from 'node:crypto';
import {db} from './db';
export type Role='owner'|'baker'|'pastry'|'helper'|'seller';
export type User={id:string;username:string;display_name:string;role:Role;areas:string[]};
export const COOKIE='universal_session';
export const digest=(s:string)=>createHash('sha256').update(s).digest('hex');
export function verifyPassword(password:string,stored:string){
 const [salt,hash]=stored.split(':');if(!salt||!hash)return false;
 const a=Buffer.from(hash,'hex'),b=scryptSync(password,salt,64);
 return a.length===b.length&&timingSafeEqual(a,b);
}
export async function session():Promise<User|null>{
 const token=(await cookies()).get(COOKIE)?.value;if(!token)return null;
 const r=await db.query('SELECT u.id,u.username,u.display_name,u.role,u.areas FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=$1 AND s.expires_at>now() AND u.active',[digest(token)]);
 return r.rows[0]??null;
}
export async function login(username:string,password:string){
 const r=await db.query('SELECT * FROM users WHERE username=$1 AND active',[username]);
 const u=r.rows[0];
 if(!u){scryptSync(password,'universal-dummy-salt',64);return null;}
 if(!verifyPassword(password,u.password_hash))return null;
 const token=randomBytes(32).toString('hex');
 await db.query("INSERT INTO sessions VALUES($1,$2,now()+interval '12 hours')",[digest(token),u.id]);
 (await cookies()).set(COOKIE,token,{httpOnly:true,sameSite:'lax',secure:process.env.NODE_ENV==='production',path:'/',maxAge:43200});
 return {id:u.id,username:u.username,display_name:u.display_name,role:u.role,areas:u.areas} as User;
}
export async function logout(){const jar=await cookies();const t=jar.get(COOKIE)?.value;if(t)await db.query('DELETE FROM sessions WHERE token_hash=$1',[digest(t)]);jar.delete(COOKIE);}
export const home=(role:Role)=>role==='owner'?'/admin':role==='seller'?'/ventas':'/'+({baker:'panaderia',pastry:'pasteleria',helper:'ayudante'}[role]);
