const mailboxPattern=/^[a-z0-9._%+-]+@(?:gmail\.com|utec\.edu\.pe)$/i;

export class GmailDraftError extends Error {
 constructor(message,uncertain=false){super(message);this.uncertain=uncertain;}
}

export function gmailDraftSettings(env){
 const {GMAIL_DRAFTS_ENABLED, GMAIL_TEST_EMAIL, GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, GMAIL_REFRESH_TOKEN}=env;
 const mailbox=GMAIL_TEST_EMAIL?.trim().toLowerCase();
 if(GMAIL_DRAFTS_ENABLED!=='true'||!mailboxPattern.test(mailbox??'')||!GMAIL_CLIENT_ID||!GMAIL_CLIENT_SECRET||!GMAIL_REFRESH_TOKEN)return null;
 return {mailbox,clientId:GMAIL_CLIENT_ID,clientSecret:GMAIL_CLIENT_SECRET,refreshToken:GMAIL_REFRESH_TOKEN};
}

export async function authorizeDraftAccount(settings,request=fetch){
 const token=await request('https://oauth2.googleapis.com/token',{
  method:'POST',redirect:'error',signal:AbortSignal.timeout(8000),
  body:new URLSearchParams({client_id:settings.clientId,client_secret:settings.clientSecret,
   refresh_token:settings.refreshToken,grant_type:'refresh_token'}),
 });
 if(!token.ok)throw new GmailDraftError('Gmail rechazó la autorización. Revisa las credenciales de la cuenta de prueba.');
 const {access_token:accessToken}=await token.json();
 if(typeof accessToken!=='string'||!accessToken)throw new GmailDraftError('Google no devolvió una autorización válida.');
 const profile=await request('https://openidconnect.googleapis.com/v1/userinfo',{
  headers:{Authorization:'Bearer '+accessToken},redirect:'error',signal:AbortSignal.timeout(8000),
 });
 if(!profile.ok)throw new GmailDraftError('No se pudo comprobar la cuenta de prueba de Gmail.');
 const {email,email_verified:verified}=await profile.json();
 if(verified!==true||typeof email!=='string'||email.toLowerCase()!==settings.mailbox){
  throw new GmailDraftError('La cuenta autorizada no coincide con el buzón de Gmail de prueba.');
 }
 return accessToken;
}

function encodeDraft(mailbox,subject,message){
 // RFC 2047 encoded words keep user text out of the message headers.
 const words=[];
 let piece='';
 for(const character of '[Prueba] '+subject){
  if(Buffer.byteLength(piece+character)>42){words.push(piece);piece='';}
  piece+=character;
 }
 if(piece)words.push(piece);
 const encodedSubject=words.map(word=>'=?UTF-8?B?'+Buffer.from(word).toString('base64')+'?=').join('\r\n ');
 const body=Buffer.from(message.replace(/\r?\n|\r/g,'\r\n')).toString('base64').match(/.{1,76}/g)?.join('\r\n')??'';
 return Buffer.from([
  'From: '+mailbox,'Subject: '+encodedSubject,'MIME-Version: 1.0',
  'Content-Type: text/plain; charset=UTF-8','Content-Transfer-Encoding: base64','',body,
 ].join('\r\n')).toString('base64url');
}

export async function createGmailDraft(mailbox,accessToken,announcement,request=fetch){
 if(!mailboxPattern.test(mailbox))throw new GmailDraftError('La cuenta de prueba de Gmail no es válida.');
 let response;
 try{
  response=await request('https://gmail.googleapis.com/gmail/v1/users/me/drafts',{
   method:'POST',redirect:'error',signal:AbortSignal.timeout(10000),
   headers:{Authorization:'Bearer '+accessToken,'Content-Type':'application/json'},
   body:JSON.stringify({message:{raw:encodeDraft(mailbox,announcement.subject,announcement.message)}}),
  });
 }catch{
  throw new GmailDraftError('No se pudo confirmar la creación. Revisa Borradores en Gmail antes de intentar de nuevo.',true);
 }
 if(!response.ok)throw new GmailDraftError('Gmail no confirmó el borrador. Revisa el acceso y la carpeta Borradores.',response.status===408||response.status>=500);
 const result=await response.json().catch(()=>null);
 if(typeof result?.id!=='string'||!result.id)throw new GmailDraftError('Gmail respondió sin identificar el borrador. Revisa Borradores.',true);
 return result.id;
}
