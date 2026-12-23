'use strict';
/* Barcode-Scan mit der Kamera. Übernommen aus dem Scan-Test vom 23. Dezember 2026.
   Nutzt den Barcode-Leser des Geräts (Android) und zusätzlich zxing-wasm, damit es auch ohne ihn geht (iPhone). */
const Scan=(()=>{
const opt={formats:['EAN13','EAN8','UPCA','UPCE'],tryHarder:true,maxNumberOfSymbols:1};
let strom=null,lauf=0,nat=null,licht=false,stufen=[],stufe=0,lib=null;

const zxing=()=>lib??=(async()=>{
  ZXingWASM.prepareZXingModule({overrides:{locateFile:(p,b)=>p.endsWith('.wasm')?new URL('zxing_reader.wasm',document.baseURI).href:b+p},fireImmediately:false});
  await ZXingWASM.prepareZXingModule({fireImmediately:true});
})().catch(e=>{lib=null;throw e});

const natBereit=(async()=>{
  if(!('BarcodeDetector'in window))return;
  const f=(await BarcodeDetector.getSupportedFormats()).filter(x=>['ean_13','ean_8','upc_a','upc_e'].includes(x));
  if(f.length)nat=new BarcodeDetector({formats:f});
})().catch(()=>{});

/* Prüfziffer kontrollieren, 12-stellige UPC-Codes auf 13 Stellen bringen */
const norm=t=>{if(!/^(\d{8}|\d{12,13})$/.test(t||''))return'';if(t.length==12)t='0'+t;const d=[...t].reverse();return d.reduce((a,c,i)=>a+c*(i%2?3:1),0)%10?'':t};

/* Eine Lesung reicht nicht: Unscharfe Bilder ergeben manchmal falsche Nummern mit richtiger Prüfziffer.
   Von den letzten 12 Lesungen müssen mindestens 3 und drei Viertel gleich sein. Ladeninterne Nummern (02, 2) brauchen 8. */
const sicher=(l,c)=>{const n=l.filter(x=>x==c).length;return n>=(/^0?2/.test(c)?8:3)&&n>=l.length*.75};

let natFehler=0;
const lesenNat=async v=>{if(!nat)return'';try{for(const b of await nat.detect(v)){const c=norm(b.rawValue);if(c)return c}natFehler=0}catch{if(++natFehler>5)nat=null}return''};
const lesenZx=async d=>{await zxing();return norm((await ZXingWASM.readBarcodes(d,opt)).find(r=>r.isValid)?.text)};

const blur=(g,w,h,r)=>{const t=new Float32Array(w*h),o=new Float32Array(w*h),n=2*r+1;for(let y=0;y<h;y++){let s=0;for(let x=-r;x<=r;x++)s+=g[y*w+Math.min(w-1,Math.max(0,x))];for(let x=0;x<w;x++){t[y*w+x]=s/n;s+=g[y*w+Math.min(w-1,x+r+1)]-g[y*w+Math.max(0,x-r)]}}for(let x=0;x<w;x++){let s=0;for(let y=-r;y<=r;y++)s+=t[Math.min(h-1,Math.max(0,y))*w+x];for(let y=0;y<h;y++){o[y*w+x]=s/n;s+=t[Math.min(h-1,y+r+1)*w+x]-t[Math.max(0,y-r)*w+x]}}return o};
const schaerfen=d=>{const{width:w,height:h,data:p}=d,g=new Float32Array(w*h);for(let i=0;i<g.length;i++)g[i]=.3*p[4*i]+.59*p[4*i+1]+.11*p[4*i+2];const a=blur(g,w,h,1),b=blur(a,w,h,8);for(let i=0;i<g.length;i++)p[4*i]=p[4*i+1]=p[4*i+2]=128+4*(a[i]-b[i]);return d};
const cv=document.createElement('canvas'),cx=cv.getContext('2d',{willReadFrequently:true});
/* art: 0 gerade, 1 um 45 Grad gedreht, 2 geschärft */
const ausschnitt=(v,W,H,art)=>{const f=Math.max(v.clientWidth/W,v.clientHeight/H)||1,bw=Math.min(W,(v.clientWidth||W)/f),bh=Math.min(H,(v.clientHeight||H)/f),s=Math.min(1,1600/Math.max(bw,bh));cv.width=bw*s;cv.height=bh*s;cx.setTransform(1,0,0,1,0,0);if(art==1){cx.translate(cv.width/2,cv.height/2);cx.rotate(Math.PI/4);cx.translate(-cv.width/2,-cv.height/2)}cx.drawImage(v,(W-bw)/2,(H-bh)/2,bw,bh,0,0,cv.width,cv.height);const d=cx.getImageData(0,0,cv.width,cv.height);return art==2?schaerfen(d):d};

/* Android meldet oft mehrere Rückkameras. Nur eine mit Autofokus liest Barcodes schnell. */
const MERK='maekel-kamera',gross={width:{ideal:1920},height:{ideal:1080}};
const auto=s=>(s.getVideoTracks()[0].getCapabilities?.().focusMode||[]).includes('continuous');
const zu=s=>s.getTracks().forEach(t=>t.stop());
const kameraId=id=>navigator.mediaDevices.getUserMedia({video:{deviceId:{exact:id},...gross}});
const kamera=async()=>{
  let id=null;try{id=localStorage.getItem(MERK)}catch{}
  if(id)try{return await kameraId(id)}catch{}
  let s=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},...gross}});
  const tr=s.getVideoTracks()[0],erste=tr.getSettings().deviceId;
  if(!tr.getCapabilities||auto(s))return s;
  const hinten=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind=='videoinput'&&/back|rear|rück|environment/i.test(d.label)&&d.deviceId!=erste).sort((a,b)=>a.label.localeCompare(b.label,'en',{numeric:true}));
  if(!hinten.length)return s;
  for(const d of hinten){zu(s);try{s=await kameraId(d.deviceId)}catch{continue}if(auto(s)){try{localStorage.setItem(MERK,d.deviceId)}catch{}return s}}
  zu(s);return kameraId(erste);
};

const stop=()=>{lauf++;if(strom)zu(strom);strom=null;licht=false;stufen=[]};
const zoomen=async i=>{stufe=i%stufen.length;await strom.getVideoTracks()[0].applyConstraints({advanced:[{zoom:stufen[stufe]}]});return stufen[stufe]};

/* melden(text) zeigt einen Hinweis, fertig(code) kommt genau einmal, ende(text) wenn nichts gefunden wurde. */
const start=async(video,{melden,fertig,ende})=>{
  stop();const id=lauf;
  if(!navigator.mediaDevices?.getUserMedia)throw Object.assign(new Error('Keine Kamera'),{name:'NotFoundError'});
  const s=await kamera();
  if(id!=lauf){zu(s);return null}
  strom=s;video.srcObject=s;await video.play();
  if(id!=lauf)return null;
  const tr=s.getVideoTracks()[0],cap=tr.getCapabilities?.()||{};
  stufen=cap.zoom?[1,2,3].filter(z=>z>=cap.zoom.min&&z<=cap.zoom.max):[];
  if(stufen.length>1)await zoomen(1).catch(()=>stufen=[]);else stufen=[];
  if(cap.focusMode?.includes('continuous'))await tr.applyConstraints({advanced:[{focusMode:'continuous',...(stufen.length?{zoom:stufen[stufe]}:{})}]}).catch(()=>{});
  schleife(id,video,{melden,fertig,ende});
  return{licht:!!cap.torch,zoom:stufen.length?stufen[stufe]:0};
};

const schleife=async(id,v,{melden,fertig,ende})=>{
  await natBereit;const t0=performance.now();let n=0,z=0,l=[],hinweis=false;
  while(id==lauf){
    if(v.videoWidth){
      n++;const treffer=[await lesenNat(v)];
      try{if(id==lauf&&(!nat||n%3==1))treffer.push(await lesenZx(ausschnitt(v,v.videoWidth,v.videoHeight,z++%3)))}
      catch{if(!nat&&id==lauf){stop();return ende('Der Barcode-Leser funktioniert hier nicht. Lade die App neu oder suche das Futter.')}}
      if(id!=lauf)return;
      for(const c of treffer){if(!c)continue;l=[...l,c].slice(-12);if(sicher(l,c)){stop();navigator.vibrate?.(80);return fertig(c)}melden('Barcode gefunden, kurz ruhig halten')}
    }
    const t=performance.now()-t0;
    if(!l.length&&!hinweis&&t>8000){hinweis=true;melden('Noch nichts erkannt. Etwas weiter weg halten, Zoom oder Licht nutzen.')}
    if(t>60000){stop();return ende('Kein Barcode erkannt. Versuch es nochmals oder suche das Futter.')}
    await new Promise(r=>setTimeout(r,40));
  }
};

return{start,stop,sicher,norm,
  zoom:()=>zoomen(stufe+1),
  licht:async()=>{await strom.getVideoTracks()[0].applyConstraints({advanced:[{torch:!licht}]});return licht=!licht}};
})();
