export function parseCents(value){
 const text=String(value??'').trim().replace(',','.');
 if(!/^\d{1,6}(\.\d{1,2})?$/.test(text))return null;
 const [whole,fraction='']=text.split('.');
 return Number(whole)*100+Number(fraction.padEnd(2,'0'));
}
