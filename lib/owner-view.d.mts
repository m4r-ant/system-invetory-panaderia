export type StockProduct={name:string;kind:string;quantity:string|number;confidence:string;min_stock:number;low_at?:string|null;low_by?:string|null};
export function stockState(p:StockProduct):'check'|'buy'|'recorded';
export function purchases<T extends StockProduct>(products:T[]):T[];
export function ownerSection(section:string):string;
