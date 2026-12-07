export type InventorySection='bodega'|'taller';
export function inventorySection(kind:string):InventorySection;
export function productsInSection<T extends {kind:string}>(products:T[],section:InventorySection):T[];
