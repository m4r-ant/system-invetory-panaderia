import {createHash,createHmac,timingSafeEqual} from 'node:crypto';
import {normalizeEmail} from './mail-settings.mjs';
import {allowedOrigins} from './origins.mjs';

// Null until both credentials are present, so the app never offers a button that cannot work.
export function googleSettings(env){
 const clientId=(env.GOOGLE_LOGIN_CLIENT_ID??'').trim(),clientSecret=(env.GOOGLE_LOGIN_CLIENT_SECRET??'').trim();
 const origin=appOrigin(env);
 if(!clientId||!clientSecret||!origin)return null;
 // Browser tests replace Google with a local server. Never outside development.
 const test=env.NODE_ENV==='development'&&/^http:\/\/127\.0\.0\.1:\d+$/.test(env.GOOGLE_LOGIN_TEST_ORIGIN??'')?env.GOOGLE_LOGIN_TEST_ORIGIN:null;
 return {
  clientId,clientSecret,redirectUri:origin+'/api/v1/auth/google/callback',
  authorizeUrl:test?test+'/authorize':'https://accounts.google.com/o/oauth2/v2/auth',
  tokenUrl:test?test+'/token':'https://oauth2.googleapis.com/token',
 };
}
// The configured address, never the request's Host header.
export function appOrigin(env){
 try{const origin=new URL(env.APP_ORIGIN).origin;return allowedOrigins(env).includes(origin)?origin:null;}catch{return null;}
}
export function authorizeUrl(settings,{state,nonce,verifier}){
 const url=new URL(settings.authorizeUrl);
 url.search=new URLSearchParams({
  client_id:settings.clientId,redirect_uri:settings.redirectUri,response_type:'code',scope:'openid email',
  state,nonce,code_challenge:createHash('sha256').update(verifier).digest('base64url'),code_challenge_method:'S256',
  // Several people may share the shop's computer.
  prompt:'select_account',
 }).toString();
 return url.href;
}
// The token must come straight from Google's token endpoint over TLS, which stands in for its signature
// (OpenID Connect Core, 3.1.3.7). Returns the email only when Google itself vouches for it.
export function identityEmail(idToken,{clientId,nonce,now=Date.now()}){
 let claims;
 try{claims=JSON.parse(Buffer.from(String(idToken).split('.')[1]??'','base64url').toString('utf8'));}catch{return null;}
 if(!claims||typeof claims!=='object')return null;
 if(!['https://accounts.google.com','accounts.google.com'].includes(claims.iss)||claims.aud!==clientId)return null;
 if(typeof claims.exp!=='number'||claims.exp*1000<=now||!nonce||claims.nonce!==nonce)return null;
 const email=normalizeEmail(claims.email);
 // For other domains the address may have changed hands since Google checked it.
 return email&&claims.email_verified===true&&(email.endsWith('@gmail.com')||typeof claims.hd==='string'&&claims.hd!=='')?email:null;
}
const signature=(body,secret)=>createHmac('sha256',secret).update('google-pending:'+body).digest();
// Remembers who passed Google while the owner types the second factor.
export function sealPending(userId,secret,now=Date.now()){
 const body=userId+'.'+(now+5*60_000);
 return body+'.'+signature(body,secret).toString('base64url');
}
export function openPending(value,secret,now=Date.now()){
 const [userId,expires,mac]=String(value??'').split('.');
 if(!userId||!expires||!mac)return null;
 const given=Buffer.from(mac,'base64url'),expected=signature(userId+'.'+expires,secret);
 return given.length===expected.length&&timingSafeEqual(given,expected)&&Number(expires)>now?userId:null;
}
