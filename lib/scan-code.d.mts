export function normalizeCode(text:string):string|null;
export function findScannedProduct<T extends {sku:string}>(products:T[],text:string):T|undefined;
