'use strict';
/* Mäkel-App, Version 1. Ansichten und Bedienung. Speicher: daten.js, Kamera: scan.js, Zeichnungen: bilder.js. */
{
const $=q=>document.querySelector(q),esc=t=>String(t??'').replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`),D=864e5;
/* Gleiche Nummer wie STAND in sw.js. Steht unter «Katzen», damit klar ist, welche Fassung auf dem Handy läuft. */
const VERSION={nr:5,tag:'24. Dezember 2026'};
const M=['Verschmäht','Halb','Gefressen'],ART={nass:'Nassfutter',trocken:'Trockenfutter'};
const VERPACKUNG=[['dose','Dose oder Schale'],['beutel','Beutel'],['sack','Sack']];
const neueId=()=>crypto.randomUUID();
/* S.cats, S.p, S.r und S.e werden dauerhaft gespeichert. Der Rest gilt nur, solange die App offen ist. */
const S={cats:[],p:[],r:[],e:{id:'e'},f:'',q:'',pick:{},d:{},kd:null,ed:'',im:null};
let tm,after=null,last=null,kam={an:false,warte:false,text:'',licht:false,hell:false,zoom:0};

/* ---------- Urteil ---------- */
const rs=(p,c)=>S.r.filter(r=>r.p==p&&(!c||r.c==c)).sort((a,b)=>b.t-a.t);
/* Es zählen die letzten fünf Bewertungen, neueste zuerst. Neuere zählen mehr (3, 2, 1, 1, 1).
   «Finger weg» braucht mindestens zweimal verschmäht. Zweimal hintereinander verschmäht ist immer «Finger weg». */
const avg=l=>{let a=0,w=0;l.slice(0,5).forEach((r,i)=>{const g=[3,2,1,1,1][i];a+=g*r.v;w+=g});return w?a/w:-1};
const VT={2:'Mag ich',1:'Geht so',0:'Finger weg',n:'Noch nicht bewertet'};
const st=l=>{if(!l.length)return{v:'n',t:VT.n};const a=avg(l),no=l.slice(0,5).filter(r=>!r.v).length;let v=a>=1.5?2:a>=.75?1:0;if(!v&&no<2)v=1;if(l.length>1&&!l[0].v&&!l[1].v)v=0;return{v,t:v==1&&!l[0].v?l.length>1?'Zuletzt verschmäht':'Einmal verschmäht':VT[v]}};
const verdict=p=>{const k=S.cats.map(c=>[c,st(rs(p,c.id))]).filter(y=>y[1].v!='n');if(!k.length)return['n',VT.n];const g=k.filter(y=>y[1].v==2);if(g.length==k.length)return[2,'Kaufen!'];if(g.length)return[1,'Nur für '+g.map(y=>y[0].n).join(' und ')];return k.some(y=>y[1].v==1)?[1,k.length==1?k[0][1].t:'Geht so']:[0,'Finger weg!']};

/* ---------- Kleine Helfer ---------- */
const ago=t=>{const a=new Date(t),b=new Date();a.setHours(0,0,0,0);b.setHours(0,0,0,0);const d=Math.round((b-a)/D);return d<1?'heute':d==1?'gestern':`vor ${d} Tagen`};
const zahl=(n,e,m)=>`${n} ${n==1?e:m}`;
const name=p=>[p.l,p.n].filter(Boolean).join(' ');
const pic=p=>Daten.okBild(p.img)?`<img src="${p.img}" alt="">`:can(p);
const av=(c,k)=>Daten.okBild(c.img)?`<img class="face" src="${c.img}" alt="">`:face(k,c.c);
const motiv=n=>/lachs|fisch|forelle|makrele/i.test(n)?'f':/huhn|hühn|poulet|pute|truthahn|ente|geflügel/i.test(n)?'b':/rind|kalb|beef|wild|lamm/i.test(n)?'r':'';
const shrink=(f,sq,done)=>{const i=new Image(),u=URL.createObjectURL(f);i.onload=()=>{const c=document.createElement('canvas'),W=i.width,H=i.height,m=Math.min(W,H),w=sq?m:W,h=sq?m:H,s=Math.min(1,400/Math.max(w,h));c.width=w*s;c.height=h*s;c.getContext('2d').drawImage(i,(W-w)/2,(H-h)/2,w,h,0,0,c.width,c.height);URL.revokeObjectURL(u);done(c.toDataURL('image/jpeg',.78))};i.onerror=()=>{URL.revokeObjectURL(u);toast('Dieses Bild lässt sich nicht lesen.')};i.src=u};
const toast=(t,undo)=>{clearTimeout(tm);const e=$('#toast');e.innerHTML=`<span>${esc(t)}</span>${undo?'<button id="undo">Rückgängig</button>':''}`;e.hidden=false;if(undo)$('#undo').onclick=()=>{undo();e.hidden=true;draw()};tm=setTimeout(()=>e.hidden=true,6000)};
const go=h=>{if(location.hash=='#'+h)draw();else location.hash=h};
const seite=()=>{const[v,...r]=location.hash.slice(1).split('-');return{v,id:r.join('-')}};
/* Meldet Fehler immer, damit nie unbemerkt etwas verloren geht. */
const save=()=>Daten.speichern(S).then(()=>true,()=>{toast('Speichern hat nicht geklappt. Ist der Speicher des Handys voll?');return false});

/* ---------- Suche und Listen ---------- */
const norm=t=>t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const finde=q=>{const w=norm(q).split(/\s+/).filter(Boolean);return S.p.filter(p=>{const t=norm(`${p.b} ${name(p)} ${ART[p.a]}`);return w.every(x=>t.includes(x))})};
const item=(p,was='p')=>{const f=S.f&&st(rs(p.id,S.f)),[k,t]=f?[f.v,f.t]:verdict(p.id);return`<button class="it" data-${was}="${esc(p.id)}">${pic(p)}<span><span class="s">${esc(p.b)}${p.a=='trocken'?', Trockenfutter':''}</span><h3>${esc(name(p))}</h3><span class="s">${esc(t)}</span></span>${face(k)}</button>`};
const suche=()=>`<form id="sf" class="such" role="search"><svg class="line" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6"/><path d="M16 16l4 4"/></svg><input id="q" type="search" enterkeyhint="search" autocomplete="off" aria-label="Futter suchen" value="${esc(S.q)}" placeholder="Marke oder Sorte suchen"></form>`;
/* Das Regal: ein Boden pro Urteil, darauf die Packungen, beliebteste zuerst. Weicht das Urteil einer Sorte vom Titel ab, steht es auf dem Schild. */
const BODEN={2:'Mag ich',1:'Geht so',0:'Finger weg',n:'Noch nicht bewertet'};
const regal=(l,art)=>{const g={2:[],1:[],0:[],n:[]};
  for(const p of l){const r=rs(p.id,S.f),f=S.f&&st(r),[v,t]=f?[f.v,f.t]:verdict(p.id);g[v].push({p,t,a:avg(r),z:(r[0]||p).t})}
  return[2,1,0,'n'].filter(v=>g[v].length).map(v=>`<section class="boden f${v}" style="--e:var(--e${v})"><h2>${BODEN[v]}</h2><div class="reihe">${g[v].sort((x,y)=>y.a-x.a||y.z-x.z).map(({p,t})=>`<button class="ware" data-p="${esc(p.id)}"><span class="pk">${pic(p)}</span><span class="schild"><small>${esc(p.b)}</small>${art&&p.a=='trocken'?'<small>Trockenfutter</small>':''}${esc(name(p))}${v==1&&t!=BODEN[1]?`<em>${esc(t)}</em>`:''}</span></button>`).join('')}${'<i class="leer"></i>'.repeat((3-g[v].length%3)%3)}</div></section>`).join('')};
const liste=()=>regal(finde(S.q),true)||'<div class="leerz"><p>Nichts gefunden. Ist das Futter neu, scanne die Packung oder erfasse es von Hand.</p><button class="voll" data-a="hand">Von Hand erfassen</button></div>';
const sortiert=()=>regal(S.p.filter(p=>p.a==(S.e.art||'nass')))||`<div class="leerz"><p>Noch kein ${ART[S.e.art||'nass']} im Regal. Scanne eine Packung, um sie aufzunehmen.</p><button class="voll" data-n="scannen">Zum Scannen</button></div>`;
const raten=(attr,an)=>`<div class="rate">${[2,1,0].map(v=>`<button class="f${v}" ${attr(v)} aria-pressed="${an(v)}">${M[v]}<svg viewBox="0 0 120 80" aria-hidden="true">${head(v,`var(--f${v})`)}</svg></button>`).join('')}</div>`;
/* Die Bewertung, die gerade eben auf dieser Seite gemacht wurde. Nach 30 Minuten gilt ein neuer Tipp als neue Fütterung. */
const frisch=(p,c)=>{const r=S.r.find(r=>r.id==S.pick[c]&&r.p==p);return r&&Date.now()-r.t<18e5?r:null};
const seitZuletzt=()=>S.r.filter(r=>r.u>(S.e.sicher||0)).length;

/* ---------- Ansichten ---------- */
const riesig=(t,max)=>{const w=t.split(' ');let z=[t];
  if(t.length>11&&w.length>1){let b=1e9;for(let i=1;i<w.length;i++){const x=[w.slice(0,i).join(' '),w.slice(i).join(' ')],g=Math.max(x[0].length,x[1].length);if(g<b){b=g;z=x}}}
  return`<h1 class="riesig" data-max="${max||150}">${z.map(x=>`<span>${esc(x)}</span>`).join(' ')}</h1>`};
const napf=()=>{const l=[...new Set([...S.r].sort((a,b)=>b.t-a.t).map(r=>r.p))].slice(0,3).map(id=>S.p.find(p=>p.id==id)).filter(Boolean);return l.length?`<h2>Zuletzt im Napf</h2><div class="napf">${l.map(p=>`<button data-p="${esc(p.id)}"><i>${pic(p)}</i>${esc(name(p))}</button>`).join('')}</div>`:''};
const V={
scannen(){const an=kam.an||kam.warte;return`<div class="oben start"><div class="field fn">${an?`<h1 class="weg">Scannen</h1><p>Halte die Packung eine Handlänge entfernt.</p><div class="cam"><svg class="fr line" viewBox="0 0 120 120" aria-hidden="true"><path d="M2 24V14A12 12 0 0 1 14 2h10M96 2h10a12 12 0 0 1 12 12v10M118 96v10a12 12 0 0 1-12 12H96M24 118H14a12 12 0 0 1-12-12V96"/></svg><i></i></div>`:`<h1 class="riesig" data-max="104"><span>Schon mal probiert?</span></h1>${peek('n')}`}</div>
<div class="sheet"><button class="go" data-a="scan">${an?'Stoppen':'<svg class="line" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8V5a2 2 0 0 1 2-2h3M16 3h3a2 2 0 0 1 2 2v3M21 16v3a2 2 0 0 1-2 2h-3M8 21H5a2 2 0 0 1-2-2v-3M7 12h10"/></svg>Scannen'}</button>
${kam.an&&(kam.licht||kam.zoom)?`<div class="werk">${kam.licht?`<button data-a="licht" aria-pressed="${kam.hell}">${kam.hell?'Licht aus':'Licht an'}</button>`:''}${kam.zoom?`<button data-a="zoom">Zoom ${kam.zoom}×</button>`:''}</div>`:''}
<p class="meld" id="meld" role="status" ${kam.text?'':'hidden'}>${esc(kam.text)}</p>
${suche()}<div id="hits">${S.q.trim()?liste():''}</div>
<div id="rest" ${S.q.trim()?'hidden':''}>${an?'':napf()}
${seitZuletzt()>=10&&Date.now()-(S.e.sicher||0)>30*D?'<div class="hin"><p>Deine Bewertungen liegen nur auf diesem Handy. Zeit für eine Sicherung.</p><button data-n="sicherung">Zur Sicherung</button></div>':''}</div></div></div>`},

futter(id){const p=S.p.find(x=>x.id==id);if(!p)return V.sorten();const[l,t]=verdict(id),h=rs(id),viele=S.cats.length>1,h0=h[0],c0=h0&&S.cats.find(c=>c.id==h0.c);
return`<div class="oben"><div class="field f${l}"><div class="wer">${BACK}<div><p>${esc(p.b)}${p.a=='trocken'?', Trockenfutter':''}</p><h2>${esc(name(p))}</h2></div>${pic(p)}</div>${riesig(t)}<p class="grund">${h0&&/verschmäht/.test(t)?`Das war ${ago(h0.t)}.`:h0?`${viele&&c0?esc(c0.n)+': zuletzt':'Zuletzt'} ${M[h0.v].toLowerCase()}, ${ago(h0.t)}`:'Probier es aus und bewerte es hier.'}</p>${peek(l)}</div>
<div class="wie ${viele?'mehr':''}"><h2>Wie war es heute?</h2>${S.cats.map(c=>{const k=st(rs(id,c.id));return`${viele?`<div class="ch">${av(c,k.v)}<div><h3>${esc(c.n)}</h3><span class="s">${k.t}</span></div></div>`:''}${raten(v=>`data-r="${esc(c.id)}:${v}"`,v=>frisch(id,c.id)?.v===v)}`}).join('')}</div></div>
<div class="sheet"><h2 style="margin-top:14px">Verlauf</h2>${h.map(r=>{const c=S.cats.find(c=>c.id==r.c);if(!c)return'';const e=S.ed==r.id;return`<div class="log"><i class="f${r.v}"></i><p>${viele?esc(c.n)+': '+M[r.v].toLowerCase():M[r.v]}<br><span class="s">${ago(r.t)}</span></p>${e?'':`<button data-ed="${esc(r.id)}" aria-label="Bewertung von ${esc(c.n)}, ${ago(r.t)}, ändern">Ändern</button>`}</div>${e?`<div class="edit">${raten(v=>`data-set="${v}"`,v=>r.v==v)}<div class="two"><button class="ln" data-a="delrate">Eintrag löschen</button><button class="ln" data-a="noedit">Abbrechen</button></div></div>`:''}`}).join('')||'<p class="s">Noch leer. Bewerte die Sorte nach dem Füttern.</p>'}
<h2>Angaben</h2><p class="s">${p.codes.length?'Barcode '+p.codes.map(esc).join(', '):'Noch ohne Barcode'}</p>${p.src=='opff'&&p.codes[0]?`<p class="s">Name aus <a href="https://world.openpetfoodfacts.org/product/${esc(p.codes[0])}" target="_blank" rel="noopener noreferrer">Open Pet Food Facts</a> (ODbL)</p>`:''}<button class="ln" data-n="sorte-${esc(p.id)}">Angaben ändern</button></div>`},

neu(){return formular(false)},
sorte(id){return S.p.some(p=>p.id==id)?formular(true):V.sorten()},

zuordnen(){return`<div class="plain">${BACK}<h1>Welche Sorte ist es?</h1><p class="s" style="margin-top:8px">Der Barcode ${esc(S.d.code)} wird dieser Sorte hinzugefügt. Praktisch, wenn es sie in mehreren Packungsgrössen gibt.</p><div style="margin-top:12px">${[...S.p].sort((a,b)=>(a.b+name(a)).localeCompare(b.b+name(b),'de')).map(p=>item(p,'z')).join('')}</div></div>`},

sorten(){const art=S.e.art||'nass';
return`<h1 class="weg">Alle Sorten</h1><div class="kopf">${suche()}<div id="rest" ${S.q.trim()?'hidden':''}><div class="art" role="group" aria-label="Futterart">${Object.entries(ART).map(([a,t])=>`<button data-sa="${a}" aria-pressed="${a==art}">${t}</button>`).join('')}</div>${S.cats.length>1?`<div class="chips" role="group" aria-label="Katze">${[{id:'',n:'Alle Katzen'},...S.cats].map(c=>`<button data-f="${esc(c.id)}" aria-pressed="${S.f==c.id}">${esc(c.n)}</button>`).join('')}</div>`:''}</div><div style="height:12px"></div></div>
<div id="hits">${S.q.trim()?liste():sortiert()}</div>`},

katzen(){return`<div class="plain"><h1>Meine Katzen</h1><div style="margin-top:14px">${S.cats.map(c=>`<button class="cat ch" data-k="${esc(c.id)}">${av(c,'n')}<span><h3>${esc(c.n)}</h3><span class="s">${zahl(S.r.filter(r=>r.c==c.id).length,'Bewertung','Bewertungen')}</span></span><span class="s" style="flex:none">Ändern</span></button>`).join('')}</div>
<button class="voll" style="margin-top:20px" data-k="neu">Katze hinzufügen</button>
<h2>Sicherung</h2><p class="s">${S.e.sicher?`Letzte Sicherung ${ago(S.e.sicher)}, seither ${zahl(seitZuletzt(),'Bewertung','Bewertungen')}.`:'Noch keine Sicherung. Deine Daten liegen nur auf diesem Handy.'}</p><button class="voll" data-n="sicherung">Sichern oder wiederherstellen</button>
<h2>Über die App</h2><p class="s" style="margin-bottom:8px">Version ${VERSION.nr} vom ${VERSION.tag}</p><p class="s">Neue Barcodes schlägt die App bei <a href="https://world.openpetfoodfacts.org" target="_blank" rel="noopener noreferrer">Open Pet Food Facts</a> nach (Daten unter <a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noopener noreferrer">ODbL</a>). Dorthin geht nur der Barcode. Katzen, Fotos und Bewertungen bleiben auf diesem Handy.</p><p class="s" style="margin-top:8px">Barcode-Leser: zxing-wasm (MIT) mit zxing-cpp (Apache 2.0). Texterkennung: Tesseract.js (Apache 2.0). Schrift: Sofia Sans (SIL OFL 1.1).</p></div>`},

katze(id){const c=S.cats.find(c=>c.id==id),neu=!c,erste=!S.cats.length;if(!S.kd)S.kd=neu?{n:'',img:''}:{n:c.n,img:c.img};const d=S.kd,has=Daten.okBild(d.img);
return`<div class="plain">${erste?'':BACK}<h1>${erste?'Wie heisst deine Katze?':neu?'Neue Katze':esc(c.n)}</h1>${erste?'<p style="margin-top:10px">Danach kannst du gleich das erste Futter scannen. Weitere Katzen fügst du später hinzu.</p>':''}<form id="kf">
<label for="kn">Name</label><input id="kn" required maxlength="24" autocomplete="off" value="${esc(d.n)}">
<label for="kp">${has?'Anderes Foto wählen':'Foto (freiwillig)'}</label><input id="kp" type="file" accept="image/*" style="padding:12px">${has?`<div class="shot">${av(d,'n')}<button type="button" class="ln" data-a="nophoto">Foto entfernen</button></div>`:''}
<button class="go" style="margin-top:28px">${erste?'Los gehts':'Speichern'}</button></form>${!neu&&S.cats.length>1?'<button class="ln" style="margin-top:12px" data-a="delcat">Katze entfernen</button>':''}${erste?'<button class="ln" style="margin-top:12px" data-n="sicherung">Ich habe schon eine Sicherung</button>':''}</div>`},

sicherung(){const i=S.im,teilbar=!!teilDatei('{}');
return`<div class="plain">${BACK}<h1>Sicherung</h1>${S.cats.length?`<p style="margin-top:10px">Eine Datei mit Katzen, Fotos, Sorten und Bewertungen. Bewahre sie ausserhalb dieses Handys auf, zum Beispiel in deiner Cloud oder per E-Mail an dich selbst.</p>
${teilbar?'<button class="go" style="margin-top:20px" data-a="teilen">Sicherung verschicken</button><button class="voll" data-a="laden">Auf dem Handy speichern</button>':'<button class="go" style="margin-top:20px" data-a="laden">Sicherung speichern</button>'}
<p class="s" style="margin-top:12px">${S.e.sicher?'Letzte Sicherung '+ago(S.e.sicher)+'.':'Noch keine Sicherung gemacht.'}</p>`:''}
<h2>Wiederherstellen</h2>${i?`<div class="hin" style="margin-top:0"><h3>Sicherung vom ${new Date(i.t).toLocaleDateString('de-CH')}</h3><p>${zahl(i.cats.length,'Katze','Katzen')}, ${zahl(i.p.length,'Sorte','Sorten')}, ${zahl(i.r.length,'Bewertung','Bewertungen')}.${S.cats.length?` Sie ersetzt alles, was jetzt in der App ist (${zahl(S.p.length,'Sorte','Sorten')}, ${zahl(S.r.length,'Bewertung','Bewertungen')}).`:''}</p><button data-a="einspielen">${S.cats.length?'Ersetzen':'Wiederherstellen'}</button> <button data-a="nichteinspielen">Abbrechen</button></div>`:'<label for="im" style="margin-top:0">Sicherungsdatei wählen</label><input id="im" type="file" accept=".json,.txt,application/json,text/plain" style="padding:12px">'}</div>`}};

const formular=alt=>{const d=S.d,art=d.a||'nass',k=d.k||(art=='trocken'?'sack':'dose'),vor=f=>[...new Set(S.p.map(p=>p[f]).filter(Boolean))].map(x=>`<option value="${esc(x)}">`).join('');
return`<div class="field fn">${BACK}<h1>${alt?'Angaben ändern':'Neue Sorte'}</h1>${alt?'':'<p style="margin:8px 0 16px">Dieses Futter kennt die App noch nicht. Einmal erfassen genügt.</p>'}${peek('n')}</div><div class="sheet"><form id="nf">
${d.code&&!alt?`<p style="margin-top:24px">Barcode <b>${esc(d.code)}</b><br><span class="s">Stimmt die Nummer mit der Packung überein? Sonst geh zurück und scanne nochmals.</span></p><p class="meld" id="dbm" role="status">${esc(d.info||'')}</p>${S.p.length?'<button type="button" class="ln" data-n="zuordnen">Diese Sorte habe ich schon erfasst</button>':''}`:'<div style="height:12px"></div>'}
<h3 style="margin:18px 0 6px">Foto</h3><input id="ph" type="file" accept="image/*" capture="environment" hidden><input id="pg" type="file" accept="image/*" hidden><button type="button" class="voll" style="margin-top:0" data-a="knipsen">${Daten.okBild(d.img)?'Neu fotografieren':'Packung fotografieren'}</button>${Daten.okBild(d.img)?'':'<p class="s" style="margin-top:8px">Fotografiere die Vorderseite nah und gerade. Die App füllt Marke und Sorte aus, soweit sie sie lesen kann.</p>'}<button type="button" class="ln" data-a="galerie">Aus der Galerie wählen</button>${Daten.okBild(d.img)?`<div class="what" style="align-items:center;margin-top:34px"><button type="button" class="ln" data-a="keinbild">Foto entfernen</button>${pic(d)}</div>`:''}
<div id="tx" role="status">${tafel()}</div>
<label id="al">Futterart</label><div class="seg" role="group" aria-labelledby="al">${Object.entries(ART).map(([a,t])=>`<button type="button" data-art="${a}" aria-pressed="${a==art}">${t}</button>`).join('')}</div>
<label for="b">Marke</label><input id="b" required maxlength="40" autocomplete="off" list="bl" value="${esc(d.b)}"><datalist id="bl">${vor('b')}</datalist>
<label for="n">Sorte</label><input id="n" required maxlength="60" autocomplete="off" placeholder="z. B. Ente mit Spargel" value="${esc(d.n)}">
<label for="l">Linie (freiwillig)</label><input id="l" maxlength="40" autocomplete="off" list="ll" placeholder="z. B. Juicy Filets" value="${esc(d.l)}"><datalist id="ll">${vor('l')}</datalist>
<label for="k">Verpackung</label><select id="k">${VERPACKUNG.map(([v,t])=>`<option value="${v}" ${k==v?'selected':''}>${t}</option>`).join('')}</select>
<button class="go" style="margin-top:28px">${alt?'Speichern':'Speichern und bewerten'}</button></form>${alt?'<button class="ln" style="margin-top:12px" data-a="delsorte">Sorte löschen</button>':''}</div>`};

/* ---------- Text vom Packungsfoto ---------- */
/* S.d.les gehört zum offenen Formular: nr des Fotos, stand (laeuft, da, leer, fehler), w gelesene Wörter. */
const FELD={b:'Marke',n:'Sorte',l:'Linie'},LANG={b:40,n:60,l:40};
const teile=t=>(t||'').split(/\s+/).filter(Boolean);
const tafel=()=>{const d=S.d,x=d.les;if(!x)return'';
  if(x.stand!='da')return`<p class="meld">${{laeuft:'Der Text wird gelesen … Du kannst schon weiter ausfüllen.',leer:'Auf dem Foto war kein Text lesbar. Versuch es näher und ohne Spiegelung, oder trag das Futter selbst ein.',fehler:'Der Text liess sich nicht lesen. Beim ersten Mal braucht es dafür Internet. Trag das Futter bitte selbst ein.'}[x.stand]}</p>`;
  const z=d.ziel||'b',in_=teile(d[z]).map(norm),fehlt=['b','n'].filter(f=>!d[f]).map(f=>FELD[f]);
  return`<p class="meld">${x.aus.length?`Vom Foto ausgefüllt: ${x.aus.map(f=>FELD[f]).join(', ')}. Bitte kurz prüfen.`:'Marke und Sorte waren auf dem Foto nicht sicher zu erkennen.'}${x.aus.length&&fehlt.length?` ${fehlt.join(' und ')} bitte noch eintragen.`:''}</p><details class="tafel" ${x.auf?'open':''}><summary>Gelesene Wörter antippen</summary><p class="s">Wähle ein Feld und tippe die passenden Wörter an.</p><div class="seg" role="group" aria-label="Feld">${Object.entries(FELD).map(([f,t])=>`<button type="button" data-ziel="${f}" aria-pressed="${f==z}">${t}<span>${esc(d[f])||'leer'}</span></button>`).join('')}</div><div class="chips" role="group" aria-label="Gelesene Wörter">${x.w.map((w,i)=>`<button type="button" data-w="${i}" aria-pressed="${in_.includes(norm(w))}">${esc(w)}</button>`).join('')}</div></details>`};
/* Zeichnet nur die Tafel neu, damit beim Tippen in den Feldern nichts verloren geht. */
const tafelNeu=()=>{const e=$('#tx');if(e)e.innerHTML=tafel()};
const setze=(f,t)=>{S.d[f]=t;const e=$('#'+f);if(e)e.value=t};
const wort=i=>{const d=S.d,z=d.ziel||'b',w=d.les.w[i],l=teile(d[z]),ohne=l.filter(x=>norm(x)!=norm(w)),neu=(ohne.length<l.length?ohne:[...l,w]).join(' ');
  if(neu.length>LANG[z])return toast(`${FELD[z]} ist schon voll.`);setze(z,neu);tafelNeu();$(`[data-w="${i}"]`)?.focus()};
const lies=async f=>{
  const nr=neueId();S.d.les={nr,stand:'laeuft',w:[]};tafelNeu();
  let e=null,stand;try{e=await Text.lesen(f);stand=e?.zeilen.flat(2).length?'da':'leer'}catch{stand='fehler'}
  const d=S.d;if(d.les?.nr!=nr)return;if(!e&&stand!='fehler'){delete d.les;return tafelNeu()}
  d.les={nr,stand,w:[...new Set((e?.w||[]).map(Woerter.richtig))],aus:[]};
  /* Füllt nur leere Felder und solche, die ein früheres Foto gefüllt hat. Selbst Eingetipptes bleibt stehen. */
  if(stand=='da'){
    const f=Woerter.felder(e.zeilen,S.p.map(p=>({b:p.b,l:p.l}))),auto=d.auto||{};
    /* Andere Marke als beim vorigen Foto: Dessen Angaben gehören nicht zu diesem Futter. */
    if(f.b&&auto.b&&f.b!=auto.b)for(const k of['b','l','n'])if(auto[k]&&d[k]==auto[k]){setze(k,'');delete auto[k]}
    for(const k of d.id?['b','n']:['b','l','n']){const v=f[k].slice(0,LANG[k]).trim();if(v&&(!d[k]||d[k]==auto[k])){setze(k,v);auto[k]=v;d.les.aus.push(k)}}
    d.auto=auto;d.les.auf=!d.les.aus.length;if(d.les.auf&&!d.les.w.length)d.les.stand='leer';
  }
  d.ziel=d.b?'n':'b';tafelNeu();
};

/* ---------- Zeichnen ---------- */
/* Schreibt grosse Wörter so gross, dass sie die Breite füllen, höchstens data-max. Auf niedrigen Bildschirmen kleiner, damit die Knöpfe sichtbar bleiben. */
const passt=()=>document.querySelectorAll('.riesig').forEach(e=>{const z=[...e.children],b=e.parentElement.clientWidth-48,hoch=$('#m').clientHeight;if(b<1)return;e.style.fontSize='100px';const w=Math.max(...z.map(s=>s.offsetWidth));e.style.fontSize=Math.floor(Math.min(hoch<580?120/z.length:150,+e.dataset.max||150,100*b/w))+'px'});
const NAV=[['scannen','Scannen','M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M4 12h16'],['sorten','Sorten','M3 10h18M3 20h18M6 10V5h4v5M14 10V4h4v6M6 20v-5h4v5M14 20v-6h4v6'],['katzen','Katzen','M4 20V5l5 4h6l5-4v15q-8 3-16 0zM9 14h.01M15 14h.01']];
const ORT={futter:'sorten',sorte:'sorten',katze:'katzen',sicherung:'katzen'};
const video=document.createElement('video');video.muted=true;video.playsInline=true;video.setAttribute('playsinline','');
const draw=()=>{
  let{v,id}=seite();const h=location.hash,wechsel=h!=last;
  if(!Object.hasOwn(V,v))v='scannen';
  if(!S.cats.length&&v!='sicherung'){v='katze';id='neu'}
  if(v=='zuordnen'&&!S.d.code)v='scannen';
  if(wechsel){
    S.ed='';S.q='';S.kd=null;S.im=null;S.pick={};
    if(v!='scannen')kameraAus();
    if(v!='neu'&&v!='zuordnen'){Text.stop();if(S.d.les?.stand=='laeuft')delete S.d.les}
    if(v=='neu'&&S.d.id)S.d={};
    if(v=='sorte')S.d={...(S.p.find(p=>p.id==id)||{})};
    if(v=='futter'){const p=S.p.find(p=>p.id==id);if(p&&p.a!=(S.e.art||'nass'))S.e={...S.e,art:p.a}}
  }
  const m=$('#m'),y=wechsel?0:m.scrollTop;m.classList.toggle('fresh',wechsel);last=h;
  $('#app').dataset.v=v;m.innerHTML=V[v](id);passt();m.scrollTop=y;
  if(v=='scannen'&&(kam.an||kam.warte)){$('.cam').prepend(video);if(kam.an)video.play().catch(()=>{})}
  $('nav').hidden=!S.cats.length;
  $('nav').innerHTML=NAV.map(([n,t,d])=>`<button data-n="${n}" ${n==(ORT[v]||v)?'aria-current="page"':''}><svg class="line" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>${t}</button>`).join('');
  return save();
};

/* ---------- Scannen ---------- */
const kameraAus=text=>{Scan.stop();video.srcObject=null;kam={an:false,warte:false,text:text||'',licht:false,hell:false,zoom:0}};
const melde=t=>{kam.text=t;const e=$('#meld');if(e){e.textContent=t;e.hidden=!t}};
const FEHLER={NotAllowedError:'Die Kamera ist nicht freigegeben. Erlaube sie in den Einstellungen des Browsers für diese Seite.',NotFoundError:'Hier wurde keine Kamera gefunden. Du kannst das Futter suchen oder von Hand erfassen.',NotReadableError:'Eine andere App benutzt gerade die Kamera. Schliesse sie und versuch es nochmals.'};
const scannen=async()=>{
  if(kam.an||kam.warte){kameraAus();return draw()}
  kam.warte=true;kam.text='Kamera wird gestartet …';draw();
  try{
    const i=await Scan.start(video,{melden:melde,fertig:c=>{kameraAus();oeffne(c)},ende:t=>{kameraAus(t);draw()}});
    if(!i)return;
    kam={an:true,warte:false,text:'Barcode in den Rahmen halten',licht:i.licht,hell:false,zoom:i.zoom};draw();
  }catch(e){if(!kam.warte)return;kameraAus(FEHLER[e.name]||'Die Kamera liess sich nicht starten. Versuch es nochmals.');draw()}
};
const oeffne=code=>{const p=S.p.find(p=>p.codes.includes(code));if(p)return go('futter-'+p.id);S.d={code,info:'Suche in der Futterdatenbank …'};go('neu');nachschlagen(code)};
/* Füllt das Formular nur, wenn noch nichts eingetippt wurde. */
const nachschlagen=async code=>{
  let x=null,info;
  try{x=await Daten.nachschlagen(code);info=x?'In der Futterdatenbank gefunden. Bitte kurz prüfen.':'Die Futterdatenbank kennt dieses Futter nicht. Trag es bitte selbst ein.'}
  catch{info='Die Futterdatenbank ist gerade nicht erreichbar. Trag das Futter bitte selbst ein.'}
  const d=S.d;if(d.code!=code||d.id)return;
  const leer=!d.b&&!d.n&&!d.l&&!d.a&&!d.k&&!d.img;
  if(x&&leer){const eng=t=>norm(t).replace(/[^a-z0-9]/g,''),b=S.p.find(p=>eng(p.b)==eng(x.b))?.b||x.b;S.d={...d,...x,b,src:x.n?'opff':'',info};if(seite().v=='neu')draw();return}
  if(x)info=`Futterdatenbank: ${[x.b,x.n].filter(Boolean).join(', ')}`;
  d.info=info;const e=$('#dbm');if(e)e.textContent=info;
};

/* ---------- Sicherung ---------- */
const dateiname=()=>{const d=new Date(),z=n=>String(n).padStart(2,'0');return`maekel-sicherung-${d.getFullYear()}-${z(d.getMonth()+1)}-${z(d.getDate())}`};
/* Chrome erlaubt beim Teilen keine .json-Dateien, deshalb wenn nötig als .txt mit gleichem Inhalt. */
const teilDatei=t=>{if(!navigator.canShare)return null;for(const[e,m]of[['.json','application/json'],['.txt','text/plain']]){const f=new File([t],dateiname()+e,{type:m});if(navigator.canShare({files:[f]}))return f}return null};
const gesichert=()=>{S.e={...S.e,sicher:Date.now()};draw()};

/* ---------- Aktionen ---------- */
const rated=async(t,old)=>{S.ed='';if(await draw())toast(t+verdict(seite().id)[1],()=>S.r=old)};
/* Ein Tipp speichert. Wer gleich danach etwas anderes antippt, verbessert dieselbe Bewertung, statt eine zweite anzulegen. */
const bewerte=async(c,v,knopf)=>{
  const p=seite().id,t=Date.now(),old=S.r,da=frisch(p,c);if(da?.v===v)return;
  if(da)S.r=old.map(r=>r.id==da.id?{...r,v,u:t}:r);
  else{const id=neueId();S.r=[...old,{id,p,c,v,t,u:t}];S.pick[c]=id}
  const ok=draw();$(`[data-r="${knopf}"]`)?.focus({preventScroll:true});
  if(await ok)toast(`${M[v]} gespeichert`,()=>S.r=old);
};
const act={
back(){const{v,id}=seite();go({neu:'scannen',zuordnen:'neu',sorte:'futter-'+id,katze:'katzen',sicherung:S.cats.length?'katzen':'katze-neu'}[v]||'sorten')},
scan:scannen,
async zoom(){try{kam.zoom=await Scan.zoom()}catch{kam.zoom=0}draw()},
async licht(){try{kam.hell=await Scan.licht()}catch{kam.licht=false}draw()},
hand(){S.d={};go('neu')},
noedit(){S.ed='';draw()},
delrate(){const old=S.r;S.r=old.filter(r=>r.id!=S.ed);rated('Gelöscht. Urteil: ',old)},
nophoto(){S.kd.img='';draw()},
keinbild(){S.d.img='';delete S.d.les;Text.stop();draw()},
/* «capture» am ersten Feld öffnet auf dem Handy direkt die Rückkamera, das zweite die Galerie. */
knipsen(){$('#ph').click()},
galerie(){$('#pg').click()},
delcat(){const{id}=seite(),c=S.cats.find(c=>c.id==id),o=[S.cats,S.r];S.cats=o[0].filter(x=>x.id!=id);S.r=o[1].filter(r=>r.c!=id);if(S.f==id)S.f='';after=[c.n+' entfernt',()=>{[S.cats,S.r]=o}];go('katzen')},
delsorte(){const{id}=seite(),o=[S.p,S.r];S.p=o[0].filter(x=>x.id!=id);S.r=o[1].filter(r=>r.p!=id);S.d={};after=['Sorte gelöscht',()=>{[S.p,S.r]=o}];go('sorten')},
async teilen(){const f=teilDatei(Daten.packen(S));if(!f)return act.laden();try{await navigator.share({files:[f],title:'Mäkel-App Sicherung'});gesichert();toast('Sicherung weitergegeben')}catch(e){if(e.name!='AbortError')toast('Verschicken hat nicht geklappt. Speichere die Datei auf dem Handy.')}},
laden(){const u=URL.createObjectURL(new Blob([Daten.packen(S)],{type:'application/json'})),a=document.createElement('a');a.href=u;a.download=dateiname()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),6e4);gesichert();toast('Die Datei liegt in deinen Downloads.')},
nichteinspielen(){S.im=null;draw()},
einspielen(){const i=S.im,o=[S.cats,S.p,S.r],leer=!o[0].length;[S.cats,S.p,S.r]=[i.cats,i.p,i.r];S.im=null;S.f='';after=['Sicherung wiederhergestellt',leer?null:()=>{[S.cats,S.p,S.r]=o}];go('sorten')}
};

document.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;const d=b.dataset;
  if(d.n)go(d.n);
  else if(d.k)go('katze-'+d.k);
  else if(d.p)go('futter-'+d.p);
  else if(d.z){const t=Date.now();S.p=S.p.map(p=>p.id==d.z?{...p,codes:[...new Set([...p.codes,S.d.code])],u:t}:p);S.d={};go('futter-'+d.z)}
  else if(d.ziel){S.d.ziel=d.ziel;tafelNeu();$(`[data-ziel="${d.ziel}"]`).focus()}
  else if(d.w)wort(+d.w);
  else if(d.art){S.d.a=d.art;S.d.k='';draw();$(`[data-art="${d.art}"]`).focus()}
  else if(d.sa){S.e={...S.e,art:d.sa};draw();$(`[data-sa="${d.sa}"]`).focus()}
  else if(d.ed){S.ed=d.ed;draw();$('[data-set][aria-pressed=true]')?.focus()}
  else if(d.set){const old=S.r;S.r=old.map(r=>r.id==S.ed?{...r,v:+d.set,u:Date.now()}:r);rated('Geändert. Urteil: ',old)}
  else if('f'in d){S.f=d.f;draw()}
  else if(d.r){const i=d.r.lastIndexOf(':');bewerte(d.r.slice(0,i),+d.r.slice(i+1),d.r)}
  else if(d.a)act[d.a]();
});
document.addEventListener('input',e=>{const t=e.target;
  if(t.id=='q'){const zu=!S.q.trim();S.q=t.value;const an=!!S.q.trim(),r=$('#rest');if(r)r.hidden=an;$('#hits').innerHTML=an?liste():seite().v=='sorten'?sortiert():'';if(zu&&an)t.closest('form').scrollIntoView({block:'start'})}
  if(['b','n','l','k'].includes(t.id)){S.d[t.id]=t.value;if(S.d.les?.stand=='da')tafelNeu()}
  if(t.id=='kn'&&S.kd)S.kd.n=t.value;
});
document.addEventListener('change',async e=>{const t=e.target,f=t.files?.[0];
  if(!f)return;
  if(t.id=='ph'||t.id=='pg'){const d=S.d;shrink(f,0,u=>{if(S.d!==d)return;d.img=u;draw()});lies(f)}
  if(t.id=='kp'){const d=S.kd;shrink(f,1,u=>{if(S.kd!==d)return;d.img=u;draw()})}
  if(t.id=='im'){try{S.im=Daten.auspacken(await f.text());draw()}catch{t.value='';toast('Das ist keine lesbare Sicherung der Mäkel-App.')}}
});
document.addEventListener('toggle',e=>{if(e.target.matches?.('details.tafel')&&S.d.les)S.d.les.auf=e.target.open},true);
document.addEventListener('submit',e=>{e.preventDefault();const id=e.target.id,t=Date.now();
  if(id=='sf')$('#q').blur();
  if(id=='kf'){
    const n=$('#kn').value.trim(),k=seite().id,o=S.cats,img=S.kd.img||'';if(!n)return toast('Bitte einen Namen eintragen.');
    const alt=o.some(c=>c.id==k);
    S.cats=alt?o.map(c=>c.id==k?{...c,n,img,u:t}:c):[...o,{id:neueId(),n,img,c:['#e58a3c','#8a7168','#c9a27a','#b0b7c3'][o.length%4],t,u:t}];
    navigator.storage?.persist?.().catch(()=>{});
    if(!o.length){if(/^#?(scannen)?$/.test(location.hash)){last=null;return draw()}return go('scannen')}
    after=[alt?'Gespeichert':n+' ist dabei',()=>S.cats=o];go('katzen');
  }
  if(id=='nf'){
    const d=S.d,b=$('#b').value.trim(),n=$('#n').value.trim(),l=$('#l').value.trim();if(!b||!n)return toast('Bitte Marke und Sorte eintragen.');
    const neu={b,l,n,a:d.a||'nass',k:$('#k').value,m:motiv(l+' '+n),img:d.img||'',u:t};
    if(d.id){S.p=S.p.map(p=>p.id==d.id?{...p,...neu}:p);S.d={};return go('futter-'+d.id)}
    const da=d.code&&S.p.find(p=>p.codes.includes(d.code));S.d={};if(da)return go('futter-'+da.id);
    const p={id:neueId(),codes:d.code?[d.code]:[],...neu,c:['#3f7d6b','#b5527a','#4a6fb0','#a5482f','#6d5aa8'][S.p.length%5],src:d.src||'',t};
    S.p=[...S.p,p];go('futter-'+p.id);
  }
});
addEventListener('hashchange',()=>{$('#toast').hidden=true;draw();if(after){toast(...after);after=null}});
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(kam.an||kam.warte){kameraAus();draw()}}else if(seite().v=='futter'&&!S.ed)draw()});
addEventListener('resize',passt);document.fonts?.addEventListener('loadingdone',passt);

(async()=>{
  try{const o=await Daten.laden();S.cats=o.cats;S.p=o.p;S.r=o.r;S.e=o.e}
  catch{$('#m').innerHTML='<div class="plain"><h1>Kein Speicher</h1><p style="margin-top:12px">Die App kann hier nichts speichern. Öffne sie in einem normalen Fenster statt im Inkognito-Modus.</p></div>';return}
  draw();
  if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
})();
}
