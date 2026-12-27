import {addDays} from './rules.mjs';
export const historyDays=28;
const weekday=date=>new Date(date+'T12:00:00Z').getUTCDay();
// sold maps a date to the units sold that day. openDays are the dates with any sale in the shop.
// Today is still incomplete, so it only counts when there is nothing else.
export function suggestTarget({date,today,openDays,sold}){
 const first=Object.keys(sold).sort()[0];
 if(!first)return null;
 const past=openDays.filter(d=>d>=first&&d<today&&d>=addDays(today,-historyDays)).sort().reverse();
 const same=past.filter(d=>weekday(d)===weekday(date)).slice(0,4);
 const [basis,days]=same.length>=2?['weekday',same]:past.length?['recent',past.slice(0,14)]:['today',[today]];
 const total=days.reduce((sum,d)=>sum+(sold[d]??0),0);
 if(!total)return null;
 return {target:Math.min(100000,Math.ceil(total/days.length)),basis,days:days.length};
}
const weekdays=['domingos','lunes','martes','miércoles','jueves','viernes','sábados'];
export function suggestionBasis({basis,days},date){
 if(basis==='today')return 'Solo con lo vendido hoy hasta ahora. Revísalo bien.';
 if(basis==='weekday')return 'Promedio vendido en los últimos '+days+' '+weekdays[weekday(date)]+'.';
 return days===1?'Solo hay 1 día de ventas. Revísalo bien.':'Promedio vendido en los últimos '+days+' días con ventas.';
}
