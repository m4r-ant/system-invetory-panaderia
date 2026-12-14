import {db} from './db';
import {assert,fail,isOwner,uuid} from './operations';
import type {User} from './auth';
import {authorizeDraftAccount,createGmailDraft,GmailDraftError,gmailDraftSettings} from './gmail-drafts.mjs';

export async function exportAnnouncementDraft(user:User,id:string,confirmed:unknown){
 isOwner(user);
 assert(uuid(id)&&confirmed===true,'Confirma que el anuncio contiene datos ficticios.');
 const settings=gmailDraftSettings(process.env);
 if(!settings)return fail(403,'GMAIL_DRAFTS_DISABLED','La exportación a Gmail está desactivada.');
 const {rows:[existing]}=await db.query('SELECT gmail_attempted_at,gmail_draft_id FROM announcement_outbox WHERE id=$1',[id]);
 if(!existing)return fail(404,'NOT_FOUND','No se encontró el anuncio.');
 if(existing.gmail_draft_id)return {id:existing.gmail_draft_id};
 if(existing.gmail_attempted_at)return fail(409,'GMAIL_DRAFT_UNCERTAIN','Ya hay un intento pendiente de confirmar. Revisa Borradores en Gmail.');

 let token;
 try{token=await authorizeDraftAccount(settings);}
 catch(error){return fail(422,'GMAIL_AUTH',error instanceof GmailDraftError?error.message:'No se pudo conectar con Google.');}

 const {rows:[announcement]}=await db.query<{subject:string;message:string}>(`UPDATE announcement_outbox
  SET gmail_attempted_at=now() WHERE id=$1 AND gmail_attempted_at IS NULL RETURNING subject,message`,[id]);
 if(!announcement)return fail(409,'GMAIL_DRAFT_UNCERTAIN','Otro intento ya está en curso. Revisa Borradores en Gmail.');
 let draftId;
 try{draftId=await createGmailDraft(settings.mailbox,token,announcement);}
 catch(error){
  if(error instanceof GmailDraftError&&!error.uncertain){
   await db.query('UPDATE announcement_outbox SET gmail_attempted_at=NULL WHERE id=$1',[id]);
   return fail(422,'GMAIL_DRAFT_REJECTED',error.message);
  }
  return fail(409,'GMAIL_DRAFT_UNCERTAIN','No se pudo confirmar el borrador. Revisa Borradores en Gmail.');
 }
 await db.query('UPDATE announcement_outbox SET gmail_draft_id=$2 WHERE id=$1',[id,draftId]);
 return {id:draftId};
}
