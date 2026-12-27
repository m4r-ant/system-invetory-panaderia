export type GoogleSettings={clientId:string;clientSecret:string;redirectUri:string;authorizeUrl:string;tokenUrl:string};
type Env=Record<string,string|undefined>;
export function googleSettings(env:Env):GoogleSettings|null;
export function appOrigin(env:Env):string|null;
export function authorizeUrl(settings:GoogleSettings,flow:{state:string;nonce:string;verifier:string}):string;
export function identityEmail(idToken:unknown,check:{clientId:string;nonce:string;now?:number}):string|null;
export function sealPending(userId:string,secret:string,now?:number):string;
export function openPending(value:unknown,secret:string,now?:number):string|null;
