type GmailDraftSettings={mailbox:string;clientId:string;clientSecret:string;refreshToken:string};
export class GmailDraftError extends Error {
 uncertain:boolean;
 constructor(message:string,uncertain?:boolean);
}
export function gmailDraftSettings(env:Record<string,string|undefined>):GmailDraftSettings|null;
export function authorizeDraftAccount(settings:GmailDraftSettings,request?:typeof fetch):Promise<string>;
export function createGmailDraft(mailbox:string,accessToken:string,announcement:{subject:string;message:string},request?:typeof fetch):Promise<string>;
