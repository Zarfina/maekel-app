'use strict';
/* Liest den Text auf einem Packungsfoto. Läuft ganz auf dem Handy (Tesseract.js), das Foto wird nirgends hingeschickt.
   Die Bibliothek wird erst beim ersten Foto geladen, rund 5 MB, und bleibt danach gespeichert (siehe sw.js). */
const Text=(()=>{
const url=n=>new URL(n,document.baseURI).href;
let lib=null,arbeiter=null,lauf=0;

const bibliothek=()=>lib??=new Promise((ok,nein)=>{const s=document.createElement('script');s.src='tesseract.min.js';s.onload=ok;s.onerror=()=>{s.remove();lib=null;nein(new Error('Bibliothek fehlt'))};document.head.append(s)});

const blur=(g,w,h,r)=>{const t=new Float32Array(w*h),o=new Float32Array(w*h),n=2*r+1;for(let y=0;y<h;y++){let s=0;for(let x=-r;x<=r;x++)s+=g[y*w+Math.min(w-1,Math.max(0,x))];for(let x=0;x<w;x++){t[y*w+x]=s/n;s+=g[y*w+Math.min(w-1,x+r+1)]-g[y*w+Math.max(0,x-r)]}}for(let x=0;x<w;x++){let s=0;for(let y=-r;y<=r;y++)s+=t[Math.min(h-1,Math.max(0,y))*w+x];for(let y=0;y<h;y++){o[y*w+x]=s/n;s+=t[Math.min(h-1,y+r+1)*w+x]-t[Math.max(0,y-r)*w+x]}}return o};
/* Mehrere Durchgänge, weil Packungen helle und dunkle, grosse und kleine, gerade und schräge Schrift mischen. Am 24. Dezember
   2026 an 13 Packungsfotos, in je sechs Aufnahmearten ausgewählt (auch schräg, dunkel, mit viel Umgebung). gr = längste Seite,
   lok = Schrift gegen die Umgebung hervorheben, um = hell und dunkel tauschen, dreh = Grad,
   kanal = dunkelster oder hellster Farbwert statt Grau, hilft bei bunter Schrift. Die wichtigsten zuerst. */
const GAENGE=[{gr:800,lok:67,kanal:'min'},{gr:1600,lok:50},{gr:2400},{gr:1000,lok:83,um:true,kanal:'max'},{gr:1000,lok:83,kanal:'min'},{gr:1200,lok:100},{gr:700,lok:58,um:true,dreh:-7},{gr:700,lok:58,um:true,dreh:7},{gr:500,lok:42,um:true}];
/* Auf langsamen Handys ist nach dieser Zeit Schluss, die ersten drei Durchgänge laufen immer. */
const FRIST=20000;
const vorbereiten=(bild,{gr,lok,um,dreh,kanal})=>{
  const f=Math.min(3,gr/Math.max(bild.width,bild.height)),w=Math.round(bild.width*f),h=Math.round(bild.height*f),c=document.createElement('canvas');c.width=w;c.height=h;
  const x=c.getContext('2d',{willReadFrequently:true});if(dreh){x.fillStyle='#888';x.fillRect(0,0,w,h);x.translate(w/2,h/2);x.rotate(dreh*Math.PI/180);x.translate(-w/2,-h/2)}x.drawImage(bild,0,0,w,h);
  const d=x.getImageData(0,0,w,h),p=d.data,g=new Float32Array(w*h);
  for(let i=0;i<g.length;i++){const r=p[4*i],q=p[4*i+1],b=p[4*i+2];g[i]=kanal=='min'?Math.min(r,q,b):kanal=='max'?Math.max(r,q,b):.3*r+.59*q+.11*b}
  if(lok){const m=blur(g,w,h,lok);for(let i=0;i<g.length;i++)g[i]=128+2.5*(g[i]-m[i])}
  for(let i=0;i<g.length;i++)p[4*i]=p[4*i+1]=p[4*i+2]=um?255-g[i]:g[i];
  x.putImageData(d,0,0);return{c,f};
};
const oeffnen=async datei=>{const u=URL.createObjectURL(datei),i=new Image();try{i.src=u;await i.decode();return i}finally{URL.revokeObjectURL(u)}};
const KLEIN=/^(mit|und|in|an|auf|vom|von|aus|für|ohne|with|and|of)$/i;
/* GROSSSCHRIFT in normale Schreibweise bringen, Satzzeichen am Rand entfernen */
const putzen=t=>{t=t.replace(/^[^\p{L}\d&]+|[^\p{L}\d%&]+$/gu,'');if(KLEIN.test(t))return t.toLowerCase();return t.length>3&&t==t.toUpperCase()?t.toLowerCase().replace(/(^|-)\p{L}/gu,x=>x.toUpperCase()):t};
const brauchbar=t=>t=='&'||KLEIN.test(t)||(t.match(/\p{L}/gu)||[]).length>=3&&(t.length>3||/[aeiouyäöü]/i.test(t));

/* Behält die sicher gelesenen Wörter. Bei zu vielen zählen die grössten, denn Marke und Sorte stehen gross. */
const auswaehlen=(listen,max=14)=>{
  const alle=[];
  for(const l of listen)for(const w of l){const t=putzen(w.text);if(w.confidence<75||!brauchbar(t))continue;
    const h=w.bbox.y1-w.bbox.y0,da=alle.find(a=>a.t.toLowerCase()==t.toLowerCase());
    if(da)da.h=Math.max(da.h,h);else alle.push({t,h,x:w.bbox.x0,y:(w.bbox.y0+w.bbox.y1)/2})}
  /* Bruchstücke weglassen, die in einem längeren Wort stecken */
  const ganz=alle.filter(a=>!alle.some(b=>b!=a&&a.t.length>2&&b.t.length>a.t.length&&!KLEIN.test(a.t)&&b.t.toLowerCase().includes(a.t.toLowerCase())));
  const top=ganz.sort((a,b)=>b.h-a.h).slice(0,max).sort((a,b)=>a.y-b.y),zeilen=[];
  for(const w of top){const z=zeilen.at(-1);if(z&&Math.abs(w.y-z.y)<Math.min(w.h,z.h)*.6)z.w.push(w);else zeilen.push({y:w.y,h:w.h,w:[w]})}
  return zeilen.flatMap(z=>z.w.sort((a,b)=>a.x-b.x).map(w=>w.t));
};

/* Lage im ungedrehten Bild, damit sich die Durchgänge vergleichen lassen */
const lage=(b,f,g,bild)=>{let x=(b.x0+b.x1)/2/f,y=(b.y0+b.y1)/2/f;const br=(b.x1-b.x0)/2/f,ho=(b.y1-b.y0)/2/f;if(g.dreh){const w=-g.dreh*Math.PI/180,mx=bild.width/2,my=bild.height/2,u=x-mx,v=y-my;x=mx+u*Math.cos(w)-v*Math.sin(w);y=my+u*Math.sin(w)+v*Math.cos(w)}return{x0:x-br,x1:x+br,y0:y-ho,y1:y+ho}};

const stop=()=>{lauf++;arbeiter?.terminate();arbeiter=null};
/* Ergibt w, die Wörter zum Antippen, und zeilen, alles Gelesene je Durchgang für woerter.js. Oder null, wenn inzwischen ein neues Foto kam. */
const lesen=async datei=>{
  stop();const id=lauf;await bibliothek();if(id!=lauf)return null;
  const a=await Tesseract.createWorker('deu',1,{workerPath:url('tesseract-worker.min.js'),corePath:url('tesseract-core-simd-lstm.wasm.js'),langPath:url('.').replace(/\/$/,''),workerBlobURL:false,cacheMethod:'none',gzip:true,errorHandler:()=>{}});
  if(id!=lauf){a.terminate();return null}
  arbeiter=a;
  try{
    await a.setParameters({tessedit_pageseg_mode:'11'});
    const listen=[];
    const bild=await oeffnen(datei),los=Date.now();
    for(const g of GAENGE){
      if(listen.length>2&&Date.now()-los>FRIST)break;
      const{c,f}=vorbereiten(bild,g),{data}=await a.recognize(c,{},{blocks:true,text:false});
      if(id!=lauf)return null;
      listen.push((data.blocks||[]).flatMap(b=>b.paragraphs).flatMap(p=>p.lines).map(l=>l.words.map(w=>({text:w.text,confidence:w.confidence,bbox:lage(w.bbox,f,g,bild)}))));
    }
    return{w:auswaehlen(listen.map(l=>l.flat())),zeilen:listen.map(l=>l.map(z=>z.map(w=>({t:w.text,c:w.confidence,h:w.bbox.y1-w.bbox.y0,x0:w.bbox.x0,x1:w.bbox.x1,y0:w.bbox.y0,y1:w.bbox.y1}))))};
  }catch(e){if(id!=lauf)return null;throw e}
  finally{if(id==lauf)stop()}
};
return{lesen,stop,auswaehlen,putzen,vorbereiten,lage,GAENGE};
})();
