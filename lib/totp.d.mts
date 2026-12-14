export function decodeTotpSecret(secret:unknown):Buffer|null;
export function matchTotpStep(secret:Buffer,code:unknown,now?:number):number|null;
