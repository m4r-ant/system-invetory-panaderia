type Env=Record<string,string|undefined>;
export type MailSettings={mode:'off'}|{mode:'test'}|{mode:'smtp';from:string;transport:{host:string;port:number;secure:boolean;requireTLS:boolean;auth:{user:string;pass:string};connectionTimeout:number;greetingTimeout:number;socketTimeout:number}};
export function mailSettings(env:Env):MailSettings;
export function normalizeEmail(value:unknown):string|null;
