// QR version 1 containing "PAN-001", one row per string.
const qrPan001=[
 '111111101111101111111','100000101011001000001','101110101100101011101','101110100110001011101',
 '101110101011101011101','100000100110001000001','111111101010101111111','000000000000000000000',
 '100111111111010010111','001001000011110110010','011000101111100101110','100110011010111110101',
 '110100111101111111001','000000001010111000011','111111101011000000101','100000101010001000110',
 '101110101100011011101','101110101000111011100','101110100111110111111','100000100111100100110',
 '111111101000110110110',
];

export function ean13(twelveDigits){
 const sum=[...twelveDigits].reduce((s,d,i)=>s+Number(d)*(i%2?3:1),0);
 return twelveDigits+(10-sum%10)%10;
}

function eanBars(code){
 const L=['0001101','0011001','0010011','0111101','0100011','0110001','0101111','0111011','0110111','0001011'];
 const parity=['LLLLLL','LLGLGG','LLGGLG','LLGGGL','LGLLGG','LGGLLG','LGGGLL','LGLGLG','LGLGGL','LGGLGL'][Number(code[0])];
 const invert=s=>[...s].map(b=>b==='1'?'0':'1').join('');
 const left=[...code.slice(1,7)].map((d,i)=>parity[i]==='L'?L[d]:[...invert(L[d])].reverse().join('')).join('');
 return '101'+left+'01010'+[...code.slice(7)].map(d=>invert(L[d])).join('')+'101';
}

// Replaces the camera with a canvas, so the real decoder reads a real image.
export async function fakeCamera(page){
 await page.addInitScript(()=>{
  window.fakeCamera={rows:null,tall:1,tracks:[]};
  navigator.mediaDevices.getUserMedia=async()=>{
   const canvas=document.createElement('canvas');canvas.width=640;canvas.height=480;
   const context=canvas.getContext('2d');
   const draw=()=>{
    context.fillStyle='#fff';context.fillRect(0,0,640,480);
    const {rows,tall}=window.fakeCamera;if(!rows)return;
    const size=Math.floor(Math.min(420/rows[0].length,260/(rows.length*tall)));
    const x=Math.floor((640-size*rows[0].length)/2),y=Math.floor((480-size*tall*rows.length)/2);
    context.fillStyle='#000';
    rows.forEach((row,r)=>[...row].forEach((bit,c)=>{if(bit==='1')context.fillRect(x+c*size,y+r*size*tall,size,size*tall);}));
   };
   draw();const timer=setInterval(draw,50);
   const stream=canvas.captureStream(20),[track]=stream.getVideoTracks(),stop=track.stop.bind(track);
   track.stop=()=>{clearInterval(timer);stop();};
   window.fakeCamera.tracks.push(track);
   return stream;
  };
 });
 const show=(rows,tall)=>page.evaluate(value=>Object.assign(window.fakeCamera,value),{rows,tall});
 return {
  showQrPan001:()=>show(qrPan001,1),
  showEan:code=>show([eanBars(code)],50),
  clear:()=>show(null,1),
  liveTracks:()=>page.evaluate(()=>window.fakeCamera.tracks.filter(t=>t.readyState==='live').length),
 };
}
