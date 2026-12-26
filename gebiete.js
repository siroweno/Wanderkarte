'use strict';
/* Schutzgebiete mit Fotos und Regeln je Land. Gebiete aus OpenStreetMap, Texte aus Wikipedia, Fotos live von Wikimedia Commons */
(()=>{
const GART={n:'Nationalpark',b:'Biosphärenreservat',p:'Naturpark',l:'Landschaftsschutzgebiet',s:'Naturschutzgebiet',e:'Europäisches Schutzgebiet (Natura 2000)',w:'Wald'};
const ALLG={n:'In Nationalparks darfst du oft nur an festen Plätzen oder gar nicht draußen schlafen. Hunde müssen meist an die Leine, manche Parks verbieten sie ganz.',
 b:'Hier gelten meist die Regeln des Landes. Kernzonen und Naturschutzgebiete darin sind strenger.',p:'Hier gelten meist die Regeln des Landes. Naturschutzgebiete darin sind strenger.',l:'Hier gelten meist die Regeln des Landes, manchmal kommen örtliche Verbote dazu.',
 s:'Naturschutzgebiete haben eigene Regeln. In vielen ist Übernachten verboten, du musst auf den Wegen bleiben und der Hund an die Leine.',e:'Was hier gilt, steht in der örtlichen Verordnung.',w:'Im Wald gelten die Regeln des Landes, oft braucht es die Erlaubnis des Eigentümers.'};
const URT={g:'Biwak meist erlaubt',t:'Biwak nur mit Bedingungen',v:'Biwak meist verboten',x:'Reisewarnung'},FARB={g:'--g',t:'--gt',v:'--v',x:'--x'};
const ZEI={b:'<path d="M3 17h18M5 17v-3c0-1.5 1-2.5 2.500-2.500H17c2 0 3 1 3 3v2.500M7.500 11.500a2 2 0 1 0 0-4 2 2 0 0 0 0 4M17 3.500a3 3 0 1 0 3.500 3.500"/>',z:'<path d="M12 5 3 19h18zM12 12v7"/>',w:'<path d="M8 21c0-5 6-5 6-9s-4-4-4-8M16 21c0-3 2-4 2-7"/>',h:'<path d="M5 9c0-3 2-5 3-5l2 3h4l2-3c1 0 3 2 3 5l-2 2v4c0 3-2 5-5 5s-5-2-5-5v-4zM10 12h.01M14 12h.01M12 15.500v1.500"/>',t:'<path d="M12 12c-3 0-5 3-5 5s2 3 5 2c3 1 5 0 5-2s-2-5-5-5zM5.500 11.500h.01M9 7h.01M15 7h.01M18.500 11.500h.01" stroke-width="2.600"/>',f:'<path d="M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9z"/>',p:'<path d="M12 4 3 20h18zM12 10v5M12 17.500v.01"/>',e:'<path d="M6 3h12v18H6zM12 8a3 3 0 1 0 0 6 3 3 0 0 0 0-6M9 17.500h6"/>'};
let RL=null,GL=null,LP=null,SU=null;
const amp=a=>{const i=el('i',{class:'amp '+a});i.style.setProperty('--a',`var(${FARB[a]})`);return i};
const hole=u=>fetch(u).then(r=>r.ok?r.json():Promise.reject(Error(u+' '+r.status)));
const bereit=Promise.all([hole('data/regeln.json'),hole('data/laender.json')]).then(([r,l])=>{RL=r.l;GL=r.g;LP=l;widget()});bereit.catch(()=>{});

/* ---------- In welchem Land liegt ein Punkt ---------- */
const RI=new Map(),ringe=(L,i)=>{if(!RI.has(i))RI.set(i,L[3].map(P=>P.map(s=>dec(s,1e3))));return RI.get(i)};
const inRing=(r,y,x)=>{let d=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[i],b=r[j];if(a[0]>y!==b[0]>y&&x<(b[1]-a[1])*(y-a[0])/(b[0]-a[0])+a[1])d=!d}return d};
function landBei(y,x){if(!LP)return null;for(let i=0;i<LP.length;i++){const L=LP[i],b=L[2];if(x<b[0]||x>b[2]||y<b[1]||y>b[3])continue;for(const P of ringe(L,i))if(inRing(P[0],y,x)&&!P.slice(1).some(r=>inRing(r,y,x)))return{k:L[0],r:L[1]}}
 // knapp daneben, an der Küste oder in einer Grenzlücke: nächster Eckpunkt bis rund 6 km
 let n=null;const c=Math.cos(y*Math.PI/180);for(let i=0;i<LP.length;i++){const L=LP[i],b=L[2];if(x<b[0]-.1||x>b[2]+.1||y<b[1]-.06||y>b[3]+.06)continue;for(const P of ringe(L,i))for(const p of P[0]){const d=Math.hypot(p[0]-y,(p[1]-x)*c);if(d<.055&&(!n||d<n.d))n={d,k:L[0],r:L[1]}}}return n}

/* ---------- Kleine Anzeige auf der Karte ---------- */
const W=$('#land');let hier=null;
function widget(){if(!RL)return;const c=map.getCenter(),z=map.getZoom(),l=z>=6.5?landBei(c.lat,c.lng):null;hier=l;W.hidden=false;const R=l&&RL[l.k];
 W.replaceChildren(...(R?[amp(R.r?.[l.r]?.a||R.a),el('span',{},el('b',{textContent:R.r?.[l.r]?.a?l.r:R.n}),' '+URT[R.r?.[l.r]?.a||R.a])]:[el('span',{},el('b',{textContent:'Biwakregeln'}),' je Land')]))}
W.onclick=()=>{if(offen==='regeln')return zu();if(hier)land(hier.k,hier.r);else laender()};
map.on('moveend',widget);

/* ---------- Regeln eines Landes ---------- */
const reihen=(R,g,nur)=>{const F=[['b','Biwak ohne Zelt',g?.b||R.b],['z','Zelt',R.z],['w','Am Weg schlafen',R.w||'Eine Pause am Weg ist in der Regel keine Übernachtung. Bleibst du über Nacht, gilt die Biwakregel.'],['h','Hund',g?.h||R.h||'Keine landesweite Regel geprüft. Nimm ihn bei Vieh und in Schutzgebieten an die Leine.'],['t','Tiere unterwegs',R.t],['f','Feuer',R.f],['p','Strafe',g?.p||R.p],['e','Einreise mit Hund',R.e||'Chip, Heimtierausweis und gültige Tollwutimpfung.']];
 return el('div',{class:'rg'},F.filter(f=>f[2]&&(!nur||nur.includes(f[0]))).map(([k,n,t])=>[svg(ZEI[k]),el('div',{},el('b',{textContent:n}),t)]))};
const urteil=a=>{const u=el('div',{class:'urt'},amp(a),URT[a]);u.style.setProperty('--a',`var(${FARB[a]})`);return u};
async function land(k,r,zurueck){try{await bereit}catch{return toast('Die Regeln konnten nicht geladen werden.')}
 const R=RL[k];if(!R)return laender();const g=R.r?.[r],a=g?.a||R.a,box=el('div'),wahl=Object.keys(R.r||{}).sort((x,y)=>x.localeCompare(y,'de'));
 const s=wahl.length?el('select',{class:'b','aria-label':'Region wählen',onchange:()=>land(k,s.value,zurueck)},el('option',{value:'',textContent:'Region wählen'}),wahl.map(n=>el('option',{value:n,textContent:n,selected:n===r}))):null;
 box.append(...[el('button',{class:'zr',type:'button',textContent:zurueck?'Zurück zu '+zurueck.n:'Alle Länder',onclick:zurueck?zurueck.f:laender}),el('h2',{textContent:R.n+(r&&(g||!R.r)?', '+r:'')}),urteil(a),
  g?.b?el('p',{class:'eig'},el('b',{textContent:'In '+(r==='Saarland'?'dem Saarland':r)}),g.b):null,R.a==='x'?el('p',{textContent:R.b}):reihen(R,g?{h:g.h,p:g.p}:null),
  s?el('div',{class:'akt'},s):null,
  el('p',{class:'hin',textContent:(R.u?'Nur grob geprüft, die Angaben stammen von Überblicksseiten. ':'')+'Stand Dezember 2026, keine Rechtsberatung. Gemeinden und Schutzgebiete können strenger sein.'}),
  el('p',{class:'hin'},'Quellen: ',...R.q.flatMap((q,i)=>[i?', ':'',el('a',{href:q[1],target:'_blank',rel:'noopener',textContent:q[0]})]))].filter(Boolean));
 zeig(box);offen='regeln'}
let lf='';
async function laender(){try{await bereit}catch{return toast('Die Regeln konnten nicht geladen werden.')}
 const l=el('div'),f=el('input',{type:'search',id:'q3',placeholder:'Land suchen',value:lf,oninput:()=>{lf=f.value;mal()}});f.setAttribute('aria-label','Land suchen');f.style.cssText='width:100%;height:46px;border-radius:10px;border:1px solid var(--line);background:var(--field);padding:3px 12px 0;margin:10px 0 2px';
 const mal=()=>{const q=glatt(lf);l.replaceChildren(...['g','t','v','x'].flatMap(a=>{const T=Object.entries(RL).filter(([,R])=>R.a===a&&glatt(R.n).includes(q)).sort((x,y)=>x[1].n.localeCompare(y[1].n,'de'));return T.length?[el('h3',{textContent:URT[a]}),...T.map(([k,R])=>el('button',{class:'li',type:'button',onclick:()=>land(k)},amp(a),el('span',{},el('b',{textContent:R.n}),el('small',{textContent:R.b}))))]:[]}));if(!l.children.length)l.append(el('p',{class:'hin',textContent:'Kein Land passt dazu.'}))};mal();
 zeig(el('div',{},el('h2',{textContent:'Draußen schlafen in Europa'}),el('p',{class:'hin',textContent:'Biwak, Zelt, Hund und Tiere je Land. Das Land in der Kartenmitte steht immer oben auf der Karte.'}),f,l));offen='regeln'}

/* ---------- Fotos von Wikimedia Commons ---------- */
const COM='https://commons.wikimedia.org/w/api.php?origin=*&format=json&formatversion=2&action=query&';
// Erst nur Bilder, Standort und Auszeichnung (etwa 1 s). Urheber und Lizenz für 50 Bilder auf einmal bräuchten bei Commons über 10 s, darum danach nur für die gezeigten
const API=COM+'prop=imageinfo|coordinates|categories&colimit=max&cllimit=max&clcategories='+encodeURIComponent('Category:Quality images|Category:Featured pictures on Wikimedia Commons|Category:Valued images')+'&iiprop=url|size|mime&iiurlwidth=960&';
const NICHT=/\b(map|karte|mapa|carte|plan|logo|wappen|coat|flag|sign|schild|tafel|panneau|locator|location|diagram|chart|scan|stamp|poster|cover|portrait|herbar|specimen|infotafel|orthophoto|satellite|sentinel|landsat|postcard|ansichtskarte|gravure|engraving|painting|drawing)\b|karte\b|kaart|schild|tafel|carta|cartina/i;
const rein=h=>{const d=new DOMParser().parseFromString(h||'','text/html');return d.body.textContent.replace(/\s+/g,' ').trim()};
const fotoAus=p=>{const i=p.imageinfo?.[0];if(!i||!/^image\/(jpeg|webp)$/.test(i.mime)||i.width<900||NICHT.test(p.title.replace(/_/g,' ')))return null;
 return{t:p.title,o:p.coordinates?.[0],s:i.thumburl||i.url,g:i.width>1920?(i.thumburl||'').replace(/\/960px-/,'/1920px-'):i.url,u:i.descriptionurl,q:i.width/i.height,w:!!p.categories?.length,l:'',a:'Wikimedia Commons',d:''}};
const FOT=new Map();
const urheber=async L=>{const r=await fetch(COM+'prop=imageinfo&iiprop=extmetadata&iiextmetadatafilter=LicenseShortName|LicenseUrl|Artist|ImageDescription&iiextmetadatalanguage=de&titles='+encodeURIComponent(L.map(f=>f.t).join('|')),{signal:AbortSignal.timeout(20000)});if(!r.ok)throw Error('Commons '+r.status);
 for(const p of(await r.json()).query?.pages||[]){const f=L.find(f=>f.t===p.title),m=p.imageinfo?.[0]?.extmetadata;if(f&&m){f.l=rein(m.LicenseShortName?.value)||'siehe Commons';f.lu=m.LicenseUrl?.value;f.a=rein(m.Artist?.value).slice(0,80)||'unbekannt';f.d=rein(m.ImageDescription?.value).slice(0,220)}}};
const warte=ms=>new Promise(r=>setTimeout(r,ms));
const frag=async q=>{for(let v=0;;v++)try{const r=await fetch(API+q,{signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error('Commons '+r.status);return((await r.json()).query?.pages||[]).sort((a,b)=>(a.index||0)-(b.index||0)).map(fotoAus).filter(Boolean)}catch(e){if(v>1||!navigator.onLine)throw e;await warte(1500*(v+1))}};
function fotos(i,D){if(FOT.has(i))return FOT.get(i);
 const p=(async()=>{const N=[],da=new Set(),dazu=l=>{for(const f of l)if(!da.has(f.t)){da.add(f.t);N.push(f)}},E=encodeURIComponent;let ok=0,nahe=false,fehler;
  const lauf=q=>frag(q).then(l=>{ok++;return l},e=>{fehler=e;return[]}),
   // Unterkategorien auf Commons führen oft weit weg: Fotos mit Standort außerhalb fliegen raus, die mit Standort im Gebiet kommen zuerst
   nah=f=>!f.o||f.o.lat>D.b[0]-.03&&f.o.lat<D.b[2]+.03&&f.o.lon>D.b[1]-.04&&f.o.lon<D.b[3]+.04,rang=f=>(f.q>1.1?0:4)+(f.o?0:2)+(f.w?0:1),
   ord=l=>{const L=l.filter(nah),o=L.filter(f=>f.o);return(o.length>5?o:L).sort((x,y)=>rang(x)-rang(y))};
  const[a,b]=await Promise.all([D.p?lauf('titles='+E('File:'+D.p)):[],D.k?lauf('generator=search&gsrnamespace=6&gsrlimit=50&gsrsearch='+E(`deepcat:"${D.k}" filetype:bitmap fileres:>1000`)):[]]);
  // Ausgezeichnete Landschaftsfotos mit Standort im Gebiet zuerst, dann das Titelbild (das ist manchmal nur ein Schild)
  const B=ord(b);dazu(B.filter(f=>f.w&&f.o&&f.q>1.1).slice(0,3));dazu(a);dazu(B);
  if(N.length<4&&D.k)dazu(ord(await lauf('generator=categorymembers&gcmtype=file&gcmlimit=50&gcmtitle='+E('Category:'+D.k))));
  if(N.length<3){const G=(await lauf(`generator=geosearch&ggsnamespace=6&ggslimit=30&ggsradius=${Math.round(Math.min(1e4,Math.max(800,Math.sqrt(D.f/Math.PI)*900)))}&ggscoord=${D.c[0]}|${D.c[1]}`)).filter(f=>f.q>1.1);nahe=!N.length&&G.length>0;dazu(G)}
  // Commons antwortet nicht: wenigstens das Titelbild direkt zeigen, Urheber und Lizenz stehen auf der verlinkten Seite
  if(!N.length&&fehler){if(!D.p)throw fehler;const h='https://commons.wikimedia.org/wiki/',n=E(D.p.replace(/ /g,'_'));FOT.delete(i);return{l:[{t:D.p,s:h+'Special:FilePath/'+n+'?width=960',u:h+'File:'+n,a:'Urheber und Lizenz auf Wikimedia Commons',l:'',d:''}]}}
  const l=N.slice(0,14);return{l,nahe,cr:l.length?urheber(l).catch(()=>{}):null}})();
 FOT.set(i,p);p.catch(()=>FOT.delete(i));return p}
// Kurztext: die ersten Sätze aus der deutschen Wikipedia
const TXT=new Map(),kurz=t=>{if(!TXT.has(t)){const p=fetch('https://de.wikipedia.org/api/rest_v1/page/summary/'+encodeURIComponent(t.replace(/ /g,'_')),{signal:AbortSignal.timeout(12000)}).then(r=>r.ok?r.json():Promise.reject(r.status)).then(j=>{if(j.type!=='standard')return'';const x=(j.extract||'').replace(/\s+/g,' ').trim();if(x.length<=420)return x;const k=[...x.slice(0,420).matchAll(/[a-zäöüß)\d]{3}[.!?] (?=[A-ZÄÖÜ])/g)].at(-1);return k&&k.index>120?x.slice(0,k.index+4):x.slice(0,400).replace(/\s\S*$/,'')+' …'});p.catch(()=>TXT.delete(t));TXT.set(t,p)}return TXT.get(t)};
function gross(L,i){let d=$('#gross');d?.remove();const im=el('img',{alt:''}),p=el('p');d=el('dialog',{id:'gross','aria-label':'Foto'},el('button',{id:'gX',type:'button','aria-label':'Schließen',textContent:'×',onclick:()=>d.close()}),im,L.length>1?[el('button',{id:'gV',type:'button','aria-label':'Voriges Foto',textContent:'‹',onclick:()=>zeige(i-1)}),el('button',{id:'gN',type:'button','aria-label':'Nächstes Foto',textContent:'›',onclick:()=>zeige(i+1)})]:null,p);
 const zeige=n=>{i=(n+L.length)%L.length;const f=L[i];im.onerror=()=>{im.onerror=null;im.src=f.s};im.src=f.g||f.s;im.alt=f.d||f.t.replace(/^File:|\.\w+$/g,'');p.replaceChildren(f.d?f.d+' ':'',el('a',{href:f.u,target:'_blank',rel:'noopener',textContent:'Foto: '+f.a}),f.l?', ':'',/^https?:/.test(f.lu||'')?el('a',{href:f.lu,target:'_blank',rel:'noopener',textContent:f.l}):f.l)};
 d.addEventListener('keydown',e=>{if(e.key==='ArrowLeft')zeige(i-1);if(e.key==='ArrowRight')zeige(i+1);if(e.key==='Escape')e.stopPropagation()});d.addEventListener('close',()=>d.remove());let x=null;d.addEventListener('pointerdown',e=>{x=e.clientX});d.addEventListener('pointerup',e=>{if(x!=null&&Math.abs(e.clientX-x)>50)zeige(i+(e.clientX<x?1:-1));x=null});document.body.append(d);zeige(i);d.showModal()}

/* ---------- Gebiet ---------- */
const JE=250,TEIL={},detail=i=>(TEIL[i/JE|0]??=hole(`data/gb/${i/JE|0}.json`).catch(e=>{delete TEIL[i/JE|0];throw e})).then(l=>l[i%JE]);
let pNr=0;
const flaeche=f=>f>=10?zahl(Math.round(f))+' km²':f>=1?f.toLocaleString('de-DE',{maximumFractionDigits:1})+' km²':zahl(Math.round(f*100))+' Hektar';
async function park(i,auch,flieg){const nr=++pNr;let D;try{[D]=await Promise.all([detail(i),bereit])}catch{return toast('Das Gebiet konnte nicht geladen werden. Prüf deine Verbindung.')}if(nr!==pNr)return;
 const l=landBei(D.c[0],D.c[1]),R=l&&RL[l.k],g=R?.r?.[l.r],nn=glatt(D.n+' '+(D.o||'')),eig=R&&GL.find(e=>e[1]===l.k&&nn.includes(glatt(e[0]))),box=el('div'),streif=el('div',{class:'fo laed'},el('button',{type:'button',disabled:true,'aria-label':'Fotos werden geladen'}));
 const ich=()=>park(i,auch),leer=t=>{streif.className='fo leer';streif.replaceChildren(el('p',{class:'hin',textContent:t}))};
 const T=[...(auch||[]).filter(a=>a!==i)].slice(0,4),mehr=el('div'),text=el('p',{hidden:true});
 box.append(streif,...[el('h2',{textContent:D.n}),el('div',{class:'art',textContent:[D.tt||GART[D.a],flaeche(D.f),D.j?'seit '+D.j:null].filter(Boolean).join(', ')}),D.o?el('p',{class:'hin',textContent:'Vor Ort: '+D.o}):null,
  text,
  el('h3',{textContent:'Schlafen und Hund'}),eig?el('p',{class:'eig'},el('b',{textContent:'In diesem Gebiet'}),eig[2],eig[3]?[' ',el('a',{href:eig[3],target:'_blank',rel:'noopener',textContent:'Quelle'})]:null):null,
  el('p',{textContent:ALLG[D.a]}),R?el('div',{},el('div',{class:'art',textContent:'Regeln in '+({CH:'der Schweiz',SK:'der Slowakei',TR:'der Türkei',NL:'den Niederlanden'}[l.k]||R.n)+(g?', '+l.r:'')}),urteil(g?.a||R.a),R.a==='x'?el('p',{textContent:R.b}):reihen(R,g?{b:g.b,h:g.h,p:g.p}:null,'bwht')):null,
  el('div',{class:'akt'},R?el('button',{class:'b h',type:'button',textContent:'Alle Regeln: '+R.n,onclick:()=>land(l.k,l.r,{n:D.n,f:ich})}):null,D.r?el('a',{class:'b',href:D.r,target:'_blank',rel:'noopener',textContent:'Regeln des Gebiets'}):null,D.u?el('a',{class:'b',href:D.u,target:'_blank',rel:'noopener',textContent:'Website'}):null,
   D.w2?el('a',{class:'b',href:D.w2,target:'_blank',rel:'noopener',textContent:'Wikipedia'}):null,el('button',{class:'b',type:'button',textContent:'Ganz zeigen',onclick:()=>map.fitBounds([[D.b[0],D.b[1]],[D.b[2],D.b[3]]],{...rand(),maxZoom:14})})),mehr,
  el('p',{class:'hin',textContent:'Grenzen und Namen aus OpenStreetMap. Was vor Ort ausgeschildert ist, geht vor.'})].filter(Boolean));
 zeig(box,()=>{map.gebiet(-1);pNr++});const meine=++pNr;map.gebiet(i);if(flieg)map.fitBounds([[D.b[0],D.b[1]],[D.b[2],D.b[3]]],{...rand(),maxZoom:14});
 Promise.all(T.map(a=>detail(a).then(d=>[a,d]))).then(L=>{if(L.length)mehr.replaceChildren(el('h3',{textContent:'Auch an dieser Stelle'}),...L.map(([a,d])=>el('button',{class:'li',type:'button',onclick:()=>park(a,auch)},el('span',{hidden:true}),el('span',{},el('b',{textContent:d.n}),el('small',{textContent:(d.tt||GART[d.a])+', '+flaeche(d.f)})))))}).catch(()=>{});
 if(D.w)kurz(D.w).then(x=>{if(!x||meine!==pNr)return;text.replaceChildren(x+' ',el('a',{href:'https://de.wikipedia.org/wiki/'+encodeURIComponent(D.w.replace(/ /g,'_')),target:'_blank',rel:'noopener',textContent:'Wikipedia'}),' (CC BY-SA 4.0)');text.hidden=false},()=>{});
 try{const{l:F,nahe,cr}=await fotos(i,D);if(meine!==pNr)return;if(!F.length)throw 0;streif.classList.remove('laed');
  streif.replaceChildren(...F.map((f,n)=>{const im=el('img',{alt:f.d||f.t.replace(/^File:|\.\w+$/g,''),loading:n>1?'lazy':'eager',decoding:'async'});const b=el('button',{type:'button',onclick:()=>gross(F,n)},im,el('small',{textContent:[f.a,f.l].filter(Boolean).join(', ')}));im.onerror=()=>{b.remove();if(!streif.children.length)leer('Die Fotos sind gerade nicht erreichbar.')};im.src=f.s;f.b=b;return b}));
  cr?.then(()=>{for(const f of F)if(f.b){f.b.querySelector('small').textContent=[f.a,f.l].filter(Boolean).join(', ');if(f.d)f.b.querySelector('img').alt=f.d}});
  if(nahe)streif.after(el('p',{class:'hin',textContent:'Fotos aus der Umgebung, zum Gebiet selbst gibt es keine.'}))}
 catch(e){if(meine!==pNr)return;leer(e===0?'Zu diesem Gebiet gibt es noch keine freien Fotos.':navigator.onLine?'Die Fotos sind gerade nicht erreichbar.':'Fotos brauchen Netz.')}}
window.park=park;
window.parkBei=p=>{const L=map.gebieteBei(p),mpp=156.543*Math.cos(map.getCenter().lat*Math.PI/180)/2**map.getZoom(),K=L.filter(g=>Math.sqrt(g.f)/mpp>26&&('nbp'.includes(g.a)||map.getZoom()>=10));if(!K.length)return false;park(K[0].i,L.map(g=>g.i));return true};

/* ---------- Suche ---------- */
window.parkSuche=(q,c)=>{const o=[];if(!SU){SU=[];hole('data/gb/such.json').then(l=>{SU=l.map(p=>[glatt(p[0]+' '+(p[5]||'')),...p]);if(document.activeElement===$('#q'))such()},()=>{SU=null})}
 if(RL)for(const[k,R]of Object.entries(RL))if(glatt(R.n).startsWith(q))o.push(treffer(R.n,'Land, Regeln zu Biwak und Hund',()=>land(k)));
 return[...o.slice(0,2),...(SU||[]).filter(p=>p[0].includes(q)).map(p=>[p,(p[0].startsWith(q)?0:300)+D({y:p[3],x:p[4]},{y:c.lat,x:c.lng})/4-(p[5]==='n'?200:0)]).sort((a,b)=>a[1]-b[1]).slice(0,3).map(([p])=>treffer(p[1],GART[p[5]],()=>park(p[2],null,true)))]};
})();
