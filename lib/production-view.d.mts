export function productionAreas(areas:unknown):string[];
export function areaLabel(areas:unknown):string;
export function groupOrders<T extends {date:string;shift:string}>(plans:T[]):{date:string;shift:string;orders:T[]}[];
export function orderProgress(p:{target:number;actual:string|null}):{state:'unknown'|'met'|'partial';remaining:number|null};
export function visibleOrders<T extends {date:string;shift:string;target:number;actual:string|null}>(plans:T[],today:string,yesterday:string):T[];
