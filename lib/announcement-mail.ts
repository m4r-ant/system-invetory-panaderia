export const announcementMailbox={
 from:'Panadería Universal <anuncios@panaderia.test>',
 to:'equipo@panaderia.test',
};

export const announcementLimits={subject:120,message:4000};

export type Announcement={
 id:string;
 subject:string;
 message:string;
 created_at:string;
 gmail_attempted_at:string|null;
 gmail_draft_id:string|null;
};

export type AnnouncementInbox={mail:Announcement[];gmailDraftsEnabled:boolean};
