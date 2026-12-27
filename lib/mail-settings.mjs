// smtp sends real emails, test keeps them in the local mailbox, off sends nothing.
export function mailSettings(env){
 const fallback=env.NODE_ENV==='production'?'off':'test';
 if(env.MAIL_ENABLED!=='true')return {mode:fallback};
 const user=normalizeEmail(env.MAIL_USER),pass=(env.MAIL_APP_PASSWORD??'').replace(/\s/g,'');
 // Asked to send for real but incomplete: never pretend that it was sent.
 if(!user||!pass)return {mode:'off'};
 const host=env.MAIL_HOST||'smtp.gmail.com',port=Number(env.MAIL_PORT||465),local=host==='127.0.0.1'&&env.NODE_ENV!=='production';
 return {mode:'smtp',from:user,transport:{host,port,secure:port===465,requireTLS:port!==465&&!local,auth:{user,pass},connectionTimeout:10000,greetingTimeout:10000,socketTimeout:15000}};
}
export function normalizeEmail(value){
 if(typeof value!=='string')return null;
 const email=value.trim().toLowerCase();
 return email.length<=254&&/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(email)?email:null;
}
