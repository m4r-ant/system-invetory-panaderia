import {Mail} from 'lucide-react';
import {announcementLimits,announcementMailbox,type AnnouncementInbox} from '@/lib/announcement-mail';

const formatDate=new Intl.DateTimeFormat('es-PE',{dateStyle:'short',timeStyle:'short',timeZone:'America/Lima'});

export default function Announcements({mail,gmailDraftsEnabled,busy,send}:AnnouncementInbox&{
 busy:boolean;
 send:(path:string,body:unknown)=>Promise<void>;
}){
 return <div className="settings-layout announcement-layout">
  <section className="panel" aria-labelledby="announcement-compose">
   <div className="panel-heading">
    <h2 id="announcement-compose">Redactar anuncio</h2>
    <p className="muted">Modo de prueba. Usa contenido ficticio. El mensaje se guardará en el buzón local.</p>
   </div>
   <dl className="announcement-envelope">
    <div><dt>De</dt><dd>{announcementMailbox.from}</dd></div>
    <div><dt>Para</dt><dd>{announcementMailbox.to}</dd></div>
   </dl>
   <form onSubmit={event=>{
    event.preventDefault();
    const data=new FormData(event.currentTarget);
    void send('announcements',{subject:data.get('subject'),message:data.get('message')});
   }}>
    <label>Asunto<input name="subject" required maxLength={announcementLimits.subject}/></label>
    <label>Mensaje<textarea name="message" required rows={6} maxLength={announcementLimits.message}/></label>
    <button className="primary" disabled={busy}><Mail size={18} aria-hidden="true"/> Guardar en buzón de prueba</button>
   </form>
  </section>
  <section className="panel" aria-labelledby="announcement-inbox">
   <div className="panel-heading">
    <h2 id="announcement-inbox">Buzón de prueba</h2>
    <p className="muted">Últimos 50 anuncios simulados. Los envíos reales están desactivados.</p>
   </div>
   {mail.length?mail.map(item=><details className="simple-sale announcement-message" key={item.id}>
    <summary><strong>{item.subject}</strong><span>{formatDate.format(new Date(item.created_at))}</span></summary>
    <p>{item.message}</p>
    {item.gmail_draft_id?<p className="muted">Borrador creado en Gmail.</p>:item.gmail_attempted_at?<p className="muted">Creación pendiente de confirmar. Revisa Borradores en Gmail.</p>:gmailDraftsEnabled&&<form onSubmit={event=>{
     event.preventDefault();
     const data=new FormData(event.currentTarget);
     void send('announcements/'+item.id+'/gmail-draft',{fictional:data.get('fictional')==='on'});
    }}>
     <label className="check"><input name="fictional" type="checkbox" required/> Confirmo que el anuncio contiene datos ficticios.</label>
     <button className="secondary" disabled={busy}>Crear borrador en Gmail de prueba</button>
    </form>}
   </details>):<p className="empty">Todavía no hay anuncios de prueba.</p>}
  </section>
 </div>;
}
