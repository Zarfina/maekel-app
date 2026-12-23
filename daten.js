'use strict';
/* Speicher auf dem Gerät (IndexedDB) und Sicherung.
   Jeder Eintrag hat eine weltweit eindeutige Kennung (id) sowie t (erstellt) und u (geändert).
   So lassen sich die Daten später in einen gemeinsamen Speicher übernehmen.
   Katze:     {id, n Name, img Foto, c Farbe, t, u}
   Sorte:     {id, codes Barcodes, b Marke, l Linie, n Sorte, a Futterart, k Verpackung, c Farbe, m Motiv, img Foto, src Herkunft, t, u}
   Bewertung: {id, p Sorte, c Katze, v 0 verschmäht / 1 halb / 2 gefressen, t, u} */
const Daten=(()=>{
const LAGER={cats:'katzen',p:'sorten',r:'bewertungen'};
let db=null,kette=Promise.resolve();
const alt={cats:new Map(),p:new Map(),r:new Map(),e:''};

const oeffnen=()=>new Promise((ok,nein)=>{
  const q=indexedDB.open('maekel',1);
  q.onupgradeneeded=()=>{for(const s of [...Object.values(LAGER),'einstellungen'])q.result.createObjectStore(s,{keyPath:'id'})};
  q.onsuccess=()=>{db=q.result;db.onversionchange=()=>db.close();ok()};
  q.onerror=()=>nein(q.error);
});

const laden=async()=>{
  await oeffnen();
  const alle=s=>new Promise((ok,nein)=>{const q=db.transaction(s).objectStore(s).getAll();q.onsuccess=()=>ok(q.result);q.onerror=()=>nein(q.error)});
  const o={};
  for(const[k,s]of Object.entries(LAGER)){o[k]=await alle(s);o[k].sort((a,b)=>a.t-b.t);o[k].forEach(x=>alt[k].set(x.id,x))}
  o.e=(await alle('einstellungen')).find(x=>x.id=='e')||{id:'e'};alt.e=JSON.stringify(o.e);
  return o;
};

/* Schreibt nur, was sich geändert hat. Einträge werden nie verändert, sondern ersetzt, deshalb genügt der Vergleich mit dem alten Objekt. */
const schreiben=b=>new Promise((ok,nein)=>{
  if(!db)return nein(new Error('Kein Speicher'));
  const e=JSON.stringify(b.e),tun=[];
  for(const[k,s]of Object.entries(LAGER)){
    const da=new Set(b[k].map(x=>x.id));
    for(const x of b[k])if(alt[k].get(x.id)!==x)tun.push([s,'put',x]);
    for(const id of alt[k].keys())if(!da.has(id))tun.push([s,'delete',id]);
  }
  if(e!=alt.e)tun.push(['einstellungen','put',b.e]);
  if(!tun.length)return ok();
  const tx=db.transaction([...Object.values(LAGER),'einstellungen'],'readwrite');
  for(const[s,was,x]of tun)tx.objectStore(s)[was](x);
  tx.oncomplete=()=>{for(const k in LAGER)alt[k]=new Map(b[k].map(x=>[x.id,x]));alt.e=e;ok()};
  tx.onerror=tx.onabort=()=>nein(tx.error||new Error('Abgebrochen'));
});
const speichern=S=>{const b={cats:S.cats,p:S.p,r:S.r,e:{...S.e}};return kette=kette.catch(()=>{}).then(()=>schreiben(b))};

const okBild=u=>typeof u=='string'&&/^data:image\/jpeg;base64,[\w+/=]+$/.test(u);
const okCode=c=>typeof c=='string'&&/^(\d{8}|\d{13})$/.test(c);

const packen=S=>JSON.stringify({app:'maekel',version:1,t:Date.now(),katzen:S.cats,sorten:S.p,bewertungen:S.r});

/* Liest eine Sicherung und übernimmt nur bekannte, gültige Felder. */
const auspacken=text=>{
  const o=JSON.parse(text);
  if(o?.app!='maekel'||![o.katzen,o.sorten,o.bewertungen].every(Array.isArray))throw new Error('Keine Sicherung');
  if(o.version>1)throw new Error('Neuere Version');
  const str=(x,n)=>typeof x=='string'?x.slice(0,n):'',zeit=x=>Number.isFinite(x)?x:Date.now(),farbe=x=>/^#[0-9a-f]{6}$/i.test(x)?x:'#8a8a94';
  const id=x=>typeof x=='string'&&/^[\w-]{1,64}$/.test(x),eindeutig=l=>[...new Map(l.map(x=>[x.id,x])).values()];
  const cats=eindeutig(o.katzen.filter(x=>x&&id(x.id)&&str(x.n,24).trim()).map(x=>({id:x.id,n:str(x.n,24),img:okBild(x.img)?x.img:'',c:farbe(x.c),t:zeit(x.t),u:zeit(x.u)})));
  const p=eindeutig(o.sorten.filter(x=>x&&id(x.id)&&str(x.n,60).trim()).map(x=>({id:x.id,codes:Array.isArray(x.codes)?x.codes.filter(okCode):[],b:str(x.b,40),l:str(x.l,40),n:str(x.n,60),a:x.a=='trocken'?'trocken':'nass',k:['dose','beutel','sack'].includes(x.k)?x.k:'dose',c:farbe(x.c),m:['f','b','r'].includes(x.m)?x.m:'',img:okBild(x.img)?x.img:'',src:x.src=='opff'?'opff':'',t:zeit(x.t),u:zeit(x.u)})));
  const kc=new Set(cats.map(x=>x.id)),kp=new Set(p.map(x=>x.id));
  const r=eindeutig(o.bewertungen.filter(x=>x&&id(x.id)&&kc.has(x.c)&&kp.has(x.p)&&[0,1,2].includes(x.v)).map(x=>({id:x.id,p:x.p,c:x.c,v:x.v,t:zeit(x.t),u:zeit(x.u)})));
  if(!cats.length)throw new Error('Keine Katze');
  return{t:zeit(o.t),cats,p,r};
};

/* Schlägt einen Barcode in Open Pet Food Facts nach. Gesendet wird nur der Barcode, keine Bilder werden übernommen.
   Ergebnis: Angaben, null (unbekannt) oder ein Fehler (keine Verbindung). */
const nachschlagen=async code=>{
  const a=await fetch(`https://world.openpetfoodfacts.org/api/v3/product/${encodeURIComponent(code)}.json?fields=product_name,product_name_de,brands,packaging,categories_tags`,{signal:AbortSignal.timeout(6000),credentials:'omit',referrerPolicy:'no-referrer'});
  if(a.status==404)return null;
  if(!a.ok)throw new Error('Status '+a.status);
  const x=(await a.json()).product;if(!x)return null;
  const n=String(x.product_name_de||x.product_name||'').trim().slice(0,60),b=String(x.brands||'').split(',')[0].trim().slice(0,40);
  if(!n&&!b)return null;
  const kat=[].concat(x.categories_tags||[]).join(' '),pk=String(x.packaging||'').toLowerCase(),art=/dry/.test(kat)?'trocken':'nass';
  return{n,b,a:art,k:/pouch|beutel|sachet/.test(pk)?'beutel':art=='trocken'?'sack':'dose'};
};

return{laden,speichern,packen,auspacken,nachschlagen,okBild,okCode};
})();
