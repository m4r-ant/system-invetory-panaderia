import {createHmac,timingSafeEqual} from 'node:crypto';

const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function decodeTotpSecret(secret){
 if(typeof secret!=='string'||!/^[A-Z2-7]{32}$/.test(secret))return null;
 const bytes=Buffer.alloc(20);
 let bits=0,value=0,index=0;
 for(const character of secret){
  value=(value<<5)|alphabet.indexOf(character);
  bits+=5;
  if(bits>=8){
   bits-=8;
   bytes[index++]=(value>>bits)&255;
  }
 }
 return bytes;
}

function totp(secret,step){
 const counter=Buffer.alloc(8);
 counter.writeBigUInt64BE(BigInt(step));
 const hash=createHmac('sha1',secret).update(counter).digest();
 const offset=hash[hash.length-1]&15;
 return String((hash.readUInt32BE(offset)&0x7fffffff)%1_000_000).padStart(6,'0');
}

export function matchTotpStep(secret,code,now=Date.now()){
 if(typeof code!=='string'||!/^\d{6}$/.test(code))return null;
 const received=Buffer.from(code);
 const current=Math.floor(now/30_000);
 for(const step of [current,current-1,current+1]){
  if(step>=0&&timingSafeEqual(received,Buffer.from(totp(secret,step))))return step;
 }
 return null;
}
