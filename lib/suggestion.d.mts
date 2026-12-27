export type Suggestion={target:number;basis:'weekday'|'recent'|'today';days:number};
export const historyDays:number;
export function suggestTarget(input:{date:string;today:string;openDays:string[];sold:Record<string,number>}):Suggestion|null;
export function suggestionBasis(suggestion:Pick<Suggestion,'basis'|'days'>,date:string):string;
