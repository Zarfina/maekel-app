'use strict';
/* Macht aus den gelesenen Wörtern Marke, Linie und Sorte. Gleicht verlesene Wörter mit einer Wortliste ab («hiska» ist Whiskas).
   Die Listen sind von Hand geschrieben. Eigene, schon erfasste Marken und Linien kommen beim Aufruf dazu und gehen vor. */
const Woerter=(()=>{
const MARKEN={
'Whiskas':['Temptations','1+','7+'],'Felix':['So gut wie es aussieht','Knabber Mix','Party Mix','Sensations','Tasty Shreds'],'Sheba':['Fresh & Fine','Selection','Filets','Nature\'s Collection'],
'Kitekat':[],'Gourmet':['Perle','Gold','Mon Petit','A la Carte','Nature\'s Creations','Revelations'],'Purina ONE':['Bifensis','Sterilcat'],'Purina Pro Plan':['Sterilised','Delicate'],'Purina':[],
'Perfect Fit':[],'Dreamies':[],'animonda':['Carny','Vom Feinsten','Integra Protect','Rafiné'],'MjAMjAM':['Quetschie'],'Pets Deli':['Pure Meat','Juicy Filets','Saucen Menü','Winter Gulasch'],'Lucky Lou':['Lifestage','Extrafood'],
'MAC\'s':[],'catz finefood':['Purrrr','Bio'],'Miamor':['Feine Filets','Ragout Royale','Pastete','Milde Mahlzeit'],'Schesir':[],'Almo Nature':['HFC','Daily','Holistic'],'Applaws':[],'Royal Canin':[],'Hill\'s':['Science Plan','Prescription Diet'],
'Coshida':['Schlemmerhappen'],'Cosma':['Nature','Asia','Thai'],'Bozita':[],'GranataPet':['Symphonie','DeliCatessen'],'Leonardo':[],'Feringa':[],'Wild Freedom':[],'Josera':[],'Sanabelle':[],'Porta 21':[],
'Concept for Life':[],'Smilla':[],'Rosie\'s Farm':[],'Vitakraft':['Poésie','Cat Stick'],'Yarrah':[],'Kattovit':[],'Happy Cat':[],'MultiFit':[],'Real Nature':['Wilderness'],'Select Gold':[],'Winston':[],'Cachet':[],
'Dein Bestes':[],'Edgard & Cooper':[],'Lily\'s Kitchen':[],'Wildes Land':[],'Venandi Animal':[],'Ropocat':[],'Tundra':[],'Strayz':[],'Schmusy':['Nature'],'Vet-Concept':[],'Trovet':[],'Eukanuba':[],'Acana':[],'Orijen':[]};
/* Fleisch, Fisch und Beilagen. Nach dem Doppelpunkt fremdsprachige Wörter, sie zählen nur, wenn nichts auf Deutsch dasteht. */
const ZUTAT=`Huhn:chicken poulet kip pollo Hühnchen Hühnerfilet Hähnchen Hühnerbrust Hühnerleber Hühnerherzen Geflügel:poultry volaille Pute:turkey dinde kalkoen Truthahn Ente:duck canard eend anatra Gans:goose
Rind:beef boeuf rund manzo Rindfleisch Kalb:veal veau vitello Lamm:lamb agneau agnello Schwein:pork Wild:venison gibier Wildschwein Hirsch Reh Rentier Känguru Strauss Wachtel Fasan Kaninchen:rabbit lapin konijn coniglio Pferd Ziege
Lachs:salmon saumon zalm salmone Thunfisch:tuna thon tonijn tonno Forelle:trout truite Kabeljau:cod Seelachs Hering:herring Sardine Sardinen:sardines Makrele:mackerel Dorade Seebrasse Weissfisch Fisch:fish poisson Meeresfrüchte Garnelen:shrimp crevettes prawn Shrimps Krabben Tintenfisch Surimi
Wildente Rebhuhn Perlhuhn Wildlachs Rinderherz Kalbfleisch Lammfleisch Hühnerfleisch Putenfleisch Putenherzen Entenfilet Entenbrust Lachsfilet Thunfischfilet Herz Herzen Leber:liver foie Multifleisch Multifleisch-Cocktail Fleisch-Cocktail Katzenminze:catnip Kürbis:pumpkin Zucchini Karotte Karotten:carrots carottes Möhren Spargel Spinat:spinach Tomate Tomaten Kartoffel Kartoffeln Süsskartoffel Erbsen Brokkoli Reis:rice Nudeln Pasta Käse:cheese fromage Gemüse:vegetables Preiselbeeren Cranberry Cranberries Heidelbeeren Apfel Birne:pear Banane Beeren Hagebutte Pastinake Topinambur Fenchel Bohnen Linsen Quinoa Petersilie Papaya Mango Ananas Aloe Kräuter Kräutern Malz Joghurt Rahm`;
const FORM=`Sauce:gravy salsa saus sosse Gulasch Gelee:jelly gelei gelatina Pastete:pâté Paté Ragout Mousse Terrine Suppe:soup Bouillon Brühe Filet Filets Stückchen Häppchen Streifen Crème`;
const ALTER={Junior:'Junior',Kitten:'Kitten',Senior:'Senior',Sterilised:'Sterilised',Sterilized:'Sterilised',Sterilcat:'Sterilcat',Sterile:'Sterilised'};
const BINDE=new Set(['mit','und','in','an','auf','vom','von','aus','&']);

const eng=t=>(t||'').toLowerCase().replace(/ß/g,'ss').normalize('NFD').replace(/[^a-z0-9&]/g,'');
/* 0 und o, 1, i und l werden oft verwechselt und gelten beim Vergleichen als gleich */
const engO=t=>{const e=eng(t);return/[a-z]/.test(e)?e.replace(/0/g,'o').replace(/[1i]/g,'l'):e};
const abstand=(a,b)=>{let v=Array.from({length:b.length+1},(_,i)=>i);for(let i=1;i<=a.length;i++){const n=[i];for(let j=1;j<=b.length;j++)n[j]=Math.min(v[j]+1,n[j-1]+1,v[j-1]+(a[i-1]!=b[j-1]));v=n}return v[b.length]};
const spiel=n=>n<5?0:n<8?1:2;
/* 1 heisst gleich, 0 heisst passt nicht. Kürzere Wörter müssen genauer stimmen. */
const gleich=(t,z,stueck)=>{
  if(!t||!z)return 0;if(t==z)return 1;
  const s=spiel(z.length);if(s&&t.length>=4&&Math.abs(t.length-z.length)<=s&&(t[0]==z[0]||z.length>=7)){const a=abstand(t,z);if(a<=s)return 1-a/z.length}
  return stueck&&t.length>=4&&t.length/z.length>=.55&&z.includes(t)?t.length/z.length*.9:0;
};
const lexikon=(()=>{const l=[];for(const[art,text]of[['z',ZUTAT],['f',FORM]]){let de='',fremd=false;for(const w of text.split(/\s+/)){if(/^\p{Lu}/u.test(w)){const[a,b]=w.split(':');de=a;l.push({e:eng(a),de,art});fremd=!!b;if(b)l.push({e:eng(b),de,art,fremd:true})}else if(fremd)l.push({e:eng(w),de,art,fremd:true})}}return l})();
const gemerkt=new Map();
const schlag=t=>{if(!gemerkt.has(t))gemerkt.set(t,schlage(t));return gemerkt.get(t)};
const schlage=t=>{let b=null;for(const x of lexikon){const g=gleich(engO(t),engO(x.e));if(g<1&&x.e=='fisch')continue;if(g>(b?.g||0))b={...x,g}}return b};

/* Sucht einen Namen aus einem oder mehreren Wörtern. Ergibt die Güte, gewichtet mit Sicherheit und Schriftgrösse. */
const finde=(name,zeilen,gross)=>{
  const z=engO(name),n=name.split(/\s+/).length;let best=0;
  for(const l of zeilen)for(let i=0;i<l.length;i++)for(let k=1;k<=n+1&&i+k<=l.length;k++){
    const s=l.slice(i,i+k),c=s.reduce((a,w)=>a+w.c,0)/k;
    const g=gleich(s.map(w=>engO(w.t)).join(''),z,k==1&&n==1);if(!g||c<(g<1?35:z.length>5?0:30))continue;
    best=Math.max(best,g*(.5+c/200)*(.6+.4*Math.min(1,Math.max(...s.map(w=>w.h))/gross)))}
  /* Mehrteilige Namen stehen oft auf mehreren Zeilen («PURINA» über «ONE»). */
  if(n>1&&!best){const alle=zeilen.flat().filter(w=>w.c>=60).map(w=>engO(w.t)),teile=name.split(/\s+/).map(engO).filter(t=>t!='&');if(teile.every(t=>alle.some(a=>gleich(a,t)>.8)))best=.6}
  return best;
};
const beste=(namen,zeilen,gross,bonus)=>namen.map(n=>({n,g:finde(n,zeilen,gross)*(bonus?.(n)||1)})).filter(x=>x.g>.3).sort((a,b)=>b.g-a.g||b.n.length-a.n.length)[0]?.n||'';

/* «MTBIR» ist «mit Bir…»: kleines «mit» klebt oft am nächsten Wort. Nach «mit» genügt ein eindeutiger Wortanfang. */
const teilen=w=>{
  const m=/^(m[il1rt]{0,2}t)([a-z]{3,})$/.exec(eng(w.t));if(!m||schlag(eng(w.t)))return[w];
  let x=schlag(m[2]);
  if(!x)for(const r of[m[2],m[2].slice(0,-1)]){if(r.length<3)break;const l=[...new Set(lexikon.filter(x=>!x.fremd&&x.art=='z'&&engO(x.e).startsWith(engO(r))).map(x=>x.de))];if(l.length==1){x={e:eng(l[0]),de:l[0],art:'z',g:.7};break}}
  if(!x)return[w];
  const mitte=w.x0+(w.x1-w.x0)*m[1].length/(m[1].length+m[2].length);
  return[{...w,t:'mit',x1:mitte},{...w,t:x.de,x0:mitte,x,c:Math.max(w.c,45)}];
};
/* Exakt gelesene lange Wörter zählen immer, auch wenn die Erkennung sich selbst nicht traut. */
const treffer=w=>{const e=eng(w.t);if(w.x)return{...w,e};const x=schlag(e);return{...w,e,x:x&&w.c>=(x.g==1?(e.length>5?0:35):e.length<7?65:50)?x:null,c:x?.g==1&&e.length>5?Math.max(w.c,50):w.c}};
/* Setzt aus allen Durchgängen ein gemeinsames Bild zusammen: an jeder Stelle das beste Futterwort. */
const vereint=paesse=>{
  const guete=w=>(w.x?w.x.g:.6)*(.4+w.c/170),deckt=(a,b)=>{const x=Math.min(a.x1,b.x1)-Math.max(a.x0,b.x0),y=Math.min(a.y1,b.y1)-Math.max(a.y0,b.y0);return x>0&&y>0&&x*y>.35*Math.min((a.x1-a.x0)*(a.y1-a.y0),(b.x1-b.x0)*(b.y1-b.y0))};
  const wahl=[];for(const w of paesse.flat(2).filter(w=>w.x||BINDE.has(w.e)&&w.c>=45).sort((a,b)=>guete(b)-guete(a)))if(!wahl.some(o=>deckt(o,w)))wahl.push(w);
  const zeilen=[];for(const w of wahl.sort((a,b)=>a.y0+a.y1-b.y0-b.y1)){const y=(w.y0+w.y1)/2,z=zeilen.find(z=>z.some(o=>Math.abs((o.y0+o.y1)/2-y)<Math.min(o.h,w.h)*.6));z?z.push(w):zeilen.push([w])}
  return zeilen.map(z=>z.sort((a,b)=>a.x0-b.x0));
};

const sorteAus=(roh,weg)=>{
  const paesse=roh.map(p=>p.map(z=>z.flatMap(teilen).map(w=>weg.has(eng(w.t))?{...w,e:eng(w.t),x:null}:treffer(w)).map(w=>w.x&&weg.has(eng(w.x.de))?{...w,x:null}:w)));
  if(paesse.length>1)paesse.push(vereint(paesse));
  const kand=[];
  for(const zeilen of paesse){
    const l=zeilen.map(z=>{
      const w=z,a=w.findIndex(w=>w.x),b=w.findLastIndex(w=>w.x);if(a<0)return null;
      const kern=w.slice(a,b+1).filter(w=>w.x||BINDE.has(w.e)||w.c>=88&&w.t.length>3&&/^\p{L}+$/u.test(w.t));
      const vor=w[a-1]&&BINDE.has(w[a-1].e)?w[a-1].e:'';
      return{kern,vor,h:Math.max(...kern.map(w=>w.h)),y0:Math.min(...kern.map(w=>w.y0)),y1:Math.max(...kern.map(w=>w.y1)),x0:kern[0].x0,x1:kern.at(-1).x1};
    }).filter(Boolean).sort((a,b)=>a.y0-b.y0);
    for(let i=0;i<l.length;i++){
      let g=[l[i]];const fremd=x=>x.kern.every(w=>!w.x||w.x.fremd);
      for(let j=i+1;j<l.length&&g.length<3;j++){const o=g.at(-1),u=l[j];if(u.y0-o.y1<o.h*1.1&&u.y0>o.y0+o.h*.4&&u.x0<o.x1&&u.x1>o.x0&&u.h>o.h*.55&&u.h<o.h*1.8&&fremd(u)==fremd(o))g.push(u)}
      const aus=[],da=new Set();let vorher='',luecke=1,zut=0,form=0,guete=0,fr=0;
      for(const[n,z]of g.entries()){
        if(n&&z.vor)aus.push(z.vor);
        for(const w of z.kern){if(w.x){if(da.has(w.x.de))continue;da.add(w.x.de);if(w.x.art=='z'&&vorher=='z'&&!BINDE.has(aus.at(-1))){aus.push('&');luecke=.9}vorher=w.x.art;aus.push(w.x.de);w.x.art=='z'?zut++:form++;guete+=w.x.g*w.c/100;fr+=!!w.x.fremd}else aus.push(BINDE.has(w.e)?w.e:Text.putzen(w.t))}
      }
      while(BINDE.has(aus[0]))aus.shift();while(BINDE.has(aus.at(-1)))aus.pop();
      const t=aus.filter((w,i)=>!(BINDE.has(w)&&BINDE.has(aus[i+1]))).join(' ');
      if(t&&zut)kand.push({t,da,p:(guete/(zut+form))*(1+.35*Math.min(3,zut-1)+.3*Math.min(1,form))*(fr?.45:1)*luecke*Math.sqrt(Math.max(...g.map(z=>z.h)))});
    }
  }
  /* Was mehrere Durchgänge lesen, stimmt eher. Kürzere Lesungen stützen auch die längere, in der sie enthalten sind. */
  const punkte=k=>k.p+.15*kand.reduce((s,o)=>o!=k&&[...o.da].every(w=>k.da.has(w))?s+o.p:s,0);
  return kand.filter(k=>k.t.length<=60).map(k=>[k.t,punkte(k)]).sort((a,b)=>b[1]-a[1])[0]?.[0]||'';
};

/* Unbekannte Marken bleiben leer. Das grösste Wort zu raten lag im Versuch meistens falsch.
   paesse: je Durchgang die Zeilen mit Wörtern {t Text, c Sicherheit, h Höhe, x0, x1, y0, y1}. eigen: [{b, l}] der erfassten Sorten. */
const felder=(paesse,eigen=[])=>{
  const alle=paesse.flat(),sicher=alle.flat().filter(w=>w.c>=50&&eng(w.t).length>2),gross=Math.max(1,...sicher.map(w=>w.h));
  const eigenB=[...new Set(eigen.map(p=>p.b).filter(b=>eng(b).length>1))],bek=new Set(eigenB.map(eng));
  const namen=[...eigenB,...Object.keys(MARKEN).filter(m=>!bek.has(eng(m)))];
  const b=beste(namen,alle,gross,n=>n=='Purina'?.45:bek.has(eng(n))?1.25:1);
  const schl=Object.keys(MARKEN).find(m=>eng(m)==eng(b)),linien=b?[...new Set([...eigen.filter(p=>p.b==b).map(p=>p.l).filter(Boolean),...(MARKEN[schl]||[])])].filter(l=>eng(l).length>2):[];
  const l=beste(linien,alle,gross),weg=new Set([...b.split(/\s+/),...l.split(/\s+/)].map(eng));
  let n=sorteAus(paesse,weg);
  const alt=alle.flat().filter(w=>w.c>=75).map(w=>Object.keys(ALTER).find(a=>gleich(eng(w.t),eng(a))>.85)).find(Boolean);
  if(alt&&eng(l)!=eng(alt))n=n&&`${n}, ${ALTER[alt]}`;
  return{b,l,n};
};
/* Verbessert ein einzelnes Wort zum Antippen, zum Beispiel «Katzenmlnze». */
const richtig=t=>{const x=schlag(eng(t));return x&&!x.fremd&&x.g<1?x.de:t};
return{felder,richtig};
})();
