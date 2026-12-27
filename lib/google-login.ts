import {cookies} from 'next/headers';
import {randomBytes} from 'node:crypto';
import {db} from './db';
import {home,startSession,type Account} from './auth';
import {authorizeUrl,googleSettings,identityEmail,openPending,sealPending} from './google-oidc.mjs';

const FLOW='universal_google_flow',PENDING='universal_google_pending';
const options=(maxAge:number)=>({httpOnly:true,sameSite:'lax' as const,secure:process.env.NODE_ENV==='production',path:'/api/v1/auth/google',maxAge});
const random=()=>randomBytes(32).toString('base64url');

// Both return the page to open next.
export async function beginGoogle(){
 const settings=googleSettings(process.env);
 if(!settings)return '/login?google=config';
 const flow={state:random(),nonce:random(),verifier:random()};
 (await cookies()).set(FLOW,JSON.stringify(flow),options(600));
 return authorizeUrl(settings,flow);
}
export async function finishGoogle(query:URLSearchParams){
 const settings=googleSettings(process.env),jar=await cookies();
 if(!settings)return '/login?google=config';
 let flow:{state?:unknown;nonce?:unknown;verifier?:unknown}={};
 try{flow=JSON.parse(jar.get(FLOW)?.value??'{}')??{};}catch{}
 jar.set(FLOW,'',options(0));
 if(typeof flow.state!=='string'||typeof flow.nonce!=='string'||typeof flow.verifier!=='string'||query.get('state')!==flow.state)return '/login?google=expired';
 if(query.get('error'))return '/login?google=cancelled';
 const response=await fetch(settings.tokenUrl,{
  method:'POST',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10_000),
  body:new URLSearchParams({grant_type:'authorization_code',code:query.get('code')??'',client_id:settings.clientId,client_secret:settings.clientSecret,redirect_uri:settings.redirectUri,code_verifier:flow.verifier}),
 }).catch(()=>null);
 const tokens=response?.ok?await response.json().catch(()=>null):null;
 if(!tokens){console.error('Google sign-in failed',response?.status??'network');return '/login?google=failed';}
 const email=identityEmail(tokens.id_token,{clientId:settings.clientId,nonce:flow.nonce});
 // Google never creates accounts: the owner registers the email and its person confirms it first.
 const account=email?(await db.query<Account>('SELECT * FROM users WHERE email=$1 AND email_verified_at IS NOT NULL AND active',[email])).rows[0]:undefined;
 if(!account)return '/login?google=unknown';
 const result=await startSession(account,undefined);
 if(typeof result!=='string')return home(result.role);
 if(result==='mfa_unconfigured')return '/login?google=mfa';
 jar.set(PENDING,sealPending(account.id,settings.clientSecret),options(300));
 return '/login?google=code';
}
export async function pendingGoogle(){
 const settings=googleSettings(process.env),value=(await cookies()).get(PENDING)?.value;
 const id=settings&&openPending(value,settings.clientSecret);
 return id?(await db.query<Account>('SELECT * FROM users WHERE id=$1 AND active',[id])).rows[0]??null:null;
}
export async function clearPendingGoogle(){(await cookies()).set(PENDING,'',options(0));}
