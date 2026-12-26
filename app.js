'use strict';
/* Wanderkarte: Orte und Wege aus OpenStreetMap (ODbL), Karte über OpenFreeMap, Höhen von Mapterhorn. Die Kartenzeichnung steckt in karte.js und stil.js */
// Persönlicher Zugang aus dem Link: sofort aus der Adresse nehmen, touren.js meldet damit an
function zugangAus(){const m=location.hash.match(/^#zugang=([\w-]+)/);if(!m)return;window.ZUGANG=m[1];history.replaceState(null,'',location.pathname);dispatchEvent(new Event('zugang'))}zugangAus();
const $=s=>document.querySelector(s), el=(t,p={},...c)=>{const e=document.createElement(t);for(const[k,v]of Object.entries(p))k==='class'?e.className=v:k.startsWith('on')?e.addEventListener(k.slice(2),v):k in e&&k!=='list'?e[k]=v:e.setAttribute(k,v);e.append(...c.flat(4).filter(x=>x!=null&&x!==false));return e};
const svg=s=>{const t=document.createElement('template');t.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true">'+s+'</svg>';return t.content.firstChild};
const ART={
 b:{n:'Biwakhütte',c:'--biwak',i:'<path d="M12 4 3 12h3v8h12v-8h3z"/>',t:'Einfache Hütte ohne Wirt, oft offen und kostenlos. Schau vorher nach, ob du einen Schlüssel oder eine Anmeldung brauchst.'},
 n:{n:'Naturlagerplatz',c:'--biwak',i:'<path d="M12 5 2.5 20h19zM12 13v7" fill="none" stroke-width="2.6"/>',t:'Einfacher Lagerplatz in der Natur, oft ohne Wasser und Toilette.'},
 s:{n:'Schutzdach',c:'--schutz',i:'<path d="M3 10 21 5v3L3 13zM6 12v8M18 9v11" stroke-width="2.4"/>',t:'Offenes Dach gegen Wetter, meist mit zwei oder drei Wänden. Ob du dort schlafen darfst, hängt von den Regeln vor Ort ab.'},
 h:{n:'Berghütte',c:'--huette',i:'<path d="M12 4 3 12h3v8h12v-8h3z"/><path d="M10 20v-5h4v5" fill="none" stroke="#17594a" stroke-width="2"/>',t:'Bewirtschaftete Hütte. Mit Hund vorher anfragen, viele Hütten nehmen Hunde nur nach Absprache auf.'},
 c:{n:'Campingplatz',c:'--camping',i:'<path d="M12 5 2.5 20h19zM12 13v7" fill="none" stroke-width="2.6"/>',t:''},
 u:{n:'Unterstand',c:'--schutz',i:'<path d="M3 11 12 5l9 6zM6 12v8M18 12v8" stroke-width="2.2"/>',t:'Kleines Dach, oft an einem Rastplatz. Kann auch nur ein Pavillon im Ort sein.'},
 q:{n:'Quelle',c:'--wasser',i:'<path d="M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z"/>',t:'Kann im Sommer trocken sein. Wasser filtern, wenn nicht Trinkwasser dransteht.'},
 t:{n:'Trinkwasser',c:'--wasser',i:'<path d="M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z"/>',t:'Brunnen oder Wasserhahn. Kann im Winter abgestellt sein.'}};
const LAG=[['biwak','Biwaks','bn'],['schutz','Schutzdächer','su'],['huette','Hütten','h'],['wasser','Wasser','qt'],['camping','Camping','c']];
const km=v=>v<.995?Math.round(v*100)*10+' m':v.toLocaleString('de-DE',{maximumFractionDigits:v<20?1:0})+' km', zahl=v=>Number(v).toLocaleString('de-DE');
const lies=(k,d)=>{try{return JSON.parse(localStorage.getItem('wk.'+k))??d}catch{return d}}, merk=(k,v)=>{try{localStorage.setItem('wk.'+k,JSON.stringify(v));return true}catch{return false}};
let S=Object.assign({karte:'neu',wege:true,gebiete:true,routen:true,an:{biwak:true,schutz:true,huette:true,wasser:true,camping:false}},lies('s',{}));if(S.v!==2){S.v=2;S.karte='neu'}
let stern=lies('stern',[]), gpxs=lies('gpx',[]);
let tT;const toast=t=>{const e=$('#toast');e.textContent=t;e.classList.add('an');clearTimeout(tT);tT=setTimeout(()=>e.classList.remove('an'),4200)};

/* ---------- Karte ---------- */
let fehl=0;addEventListener('kartenfehler',()=>{if(++fehl===12)toast(navigator.onLine?'Der Kartenserver antwortet gerade nicht. Unter „Karte“ kannst du eine andere Karte wählen.':'Du bist offline. Nur schon angesehene Ausschnitte sind da.')});
function ebenen(){map.bild(S.karte);map.wegeAn(S.wege);map.gebieteAn(S.gebiete);merk('s',S)}
map.zeichen(ART);
const strich=(seg,p)=>({type:'Feature',properties:p,geometry:{type:'MultiLineString',coordinates:seg.map(s=>s.map(q=>[q[1],q[0]]))}}),punktF=(y,x,p={})=>({type:'Feature',properties:p,geometry:{type:'Point',coordinates:[x,y]}});
// der gewählte Weg mit Start, Ziel und Ablesepunkt
let AK={l:[],p:[],km:null};const akMal=()=>map.setz('aktiv',[...AK.l,...AK.p,...(AK.km?[punktF(AK.km[0],AK.km[1],{t:'km'})]:[])]),akLeer=()=>{AK={l:[],p:[],km:null};akMal()},akPunkt=(t,y,x)=>{AK.p.push(punktF(y,x,{t}));akMal()};

/* ---------- Orte ---------- */
let M=null,C=null,amWeg=null;const DET={},WAS={};
const kt=(y,x)=>{const r=y*Math.PI/180;return[Math.floor((x+180)/360*128),Math.floor((1-Math.asinh(Math.tan(r))/Math.PI)/2*128)]};
const hol=u=>fetch(u).then(r=>r.ok?r.json():Promise.reject(r.status));
const entp=(d,p)=>{let y=0,x=0;return d.y.map((v,i)=>({id:p+i,i,y:(y+=v)/1e5,x:(x+=d.x[i])/1e5,a:d.a[i],n:d.n[i]}))};
const wasser=(tx,ty)=>WAS[tx+'_'+ty]??=hol(`data/w/${tx}_${ty}.json`).then(l=>l.map((r,i)=>({id:`w${tx}_${ty}_${i}`,y:r[0]/1e5,x:r[1]/1e5,a:r[2],n:r[3],o:r[4]||{}})),()=>[]);
const artAn=()=>LAG.filter(l=>S.an[l[0]]).map(l=>l[2]).join('');
const ORT={};let gew=null;const SHOW=new Map();
const name=p=>p.n||ART[p.a].n;
// Ab welcher Nähe welche Orte auftauchen
const AB={b:10.5,h:10.5,n:10.5,c:11,s:12,u:13,q:13,t:13};let lauf=0;
async function orte(){
 if(!M)return;const nr=++lauf,z=map.getZoom(),b=map.getBounds().pad(.35),an=artAn(),da=[...an].filter(a=>z>=AB[a]).join('');
 if(an.includes('c')&&!C){C=[];hol('data/c.json').then(d=>{C=entp(d,'c');orte()},()=>toast('Campingplätze konnten nicht geladen werden.'))}
 const neu=new Map(),dazu=p=>neu.set(p.id,{p,y:p.y,x:p.x});
 if(amWeg&&z<12){if(z>=8)for(const p of amWeg)if(an.includes(p.a)&&b.contains([p.y,p.x]))dazu(p)}
 else if(da)for(const L of[M,C||[]])for(const p of L)if(da.includes(p.a)&&b.contains([p.y,p.x]))dazu(p);
 if(/[uqt]/.test(da)){const[a,d]=kt(b.getNorth(),b.getWest()),[e,g]=kt(b.getSouth(),b.getEast()),T=[];for(let i=a;i<=e;i++)for(let j=d;j<=g;j++)T.push(wasser(i,j));
  const W=(await Promise.all(T)).flat();if(nr!==lauf)return;let c=0;for(const p of W)if(da.includes(p.a)&&b.contains([p.y,p.x])&&c++<700)dazu(p)}
 for(const s of stern)if(!neu.has(s.id))neu.set(s.id,{p:s,y:s.y,x:s.x});
 if(gew&&ORT[gew]&&!neu.has(gew)){const p=ORT[gew];neu.set(gew,{p,y:p.y,x:p.x})}
 const F=[];SHOW.clear();for(const[k,o]of neu){SHOW.set(k,o);
  const p=o.p,an=gew===p.id,w='uqt'.includes(p.a),st=stern.some(s=>s.id===p.id);
   F.push(punktF(o.y,o.x,{id:k,b:'o-'+p.a+(an?'-an':'')+(st?'-st':''),s:an?1.12:w?(z>=15?.85:z>=14?.72:.58):z>=13?.94:z>=11?.84:.7,o:an?9:st?8:p.a==='h'||p.a==='b'?4:p.a==='n'?3:p.a==='s'?2:1,n:p.n||''}))}
 map.setz('orte',F)
}
const D=(a,b)=>map.distance([a.y,a.x],[b.y,b.x])/1000;
const JN=v=>({yes:'ja',no:'nein',only:'ja',limited:'begrenzt',seasonal:'nur zeitweise',designated:'ja',permissive:'geduldet',customers:'nur Gäste',permit:'mit Genehmigung',leashed:'an der Leine',required:'nötig',recommended:'empfohlen',unknown:'unbekannt',outside:'nur draußen'}[v]||v);
const FELD=[['e','Höhe',v=>zahl(v)+' m'],['k','Schlafplätze'],['o','Offen',v=>({yes:'nur saisonal',no:'ganzjährig','24/7':'immer'}[v]||v)],['g','Preis',v=>({yes:'kostet etwas',no:'kostenlos'}[v]||v)],['r','Reservierung',v=>v==='yes'?'möglich':v==='no'?'nicht möglich':JN(v)],['z','Winterraum',JN],['h','Hunde',v=>v==='yes'?'erlaubt':v==='no'?'nicht erlaubt':JN(v)],['a','Zugang',v=>v==='yes'?'offen für alle':JN(v)],['d','Trinkwasser',JN],['u','Feuerstelle',JN],['m','Toilette',JN],['b','Sitzbank',JN],['s','Bauart',v=>({lean_to:'offene Schutzhütte',weather_shelter:'Wetterschutz',rock_shelter:'Felsdach',basic_hut:'einfache Hütte',picnic_shelter:'Dach am Rastplatz',gazebo:'Pavillon',tent:'Zeltdach',pavilion:'Pavillon'}[v])],['i','Betreiber']];
async function ort(p,flieg){
 const A=ART[p.a],box=el('div'),r=ro;if(r&&zuFn===r.ende){zuFn=null;r.oben=$('#sb').scrollTop}
 zeig(box,art=>{const g=gew;gew=null;if(art==='zu'&&r&&ro===r){zeig(r.box,r.ende);$('#sb').scrollTop=r.oben}else if(art==='wechsel'&&r&&ro===r)r.ende();orte()},'ort');
 gew=p.id;ORT[p.id]=p;hin(p.y,p.x,flieg?Math.max(map.getZoom(),14):map.getZoom());orte();
 const mal=(d={},w)=>{const st=()=>stern.some(s=>s.id===p.id),art=el('div',{class:'art'},el('i'),A.n);art.style.setProperty('--c',`var(${A.c})`);
  const F=FELD.filter(f=>d[f[0]]).map(([k,l,f])=>[l,f?f(d[k]):d[k]]).filter(f=>f[1]);
  box.replaceChildren(r?el('button',{class:'zr',type:'button',textContent:'Zurück zu '+r.name,onclick:zu}):'',el('h2',{textContent:name(p)}),art,
   ...(d.x?[el('p',{textContent:d.x})]:[]),
   F.length||w?el('dl',{},F.map(f=>[el('dt',{textContent:f[0]}),el('dd',{textContent:f[1]})]),w?[el('dt',{textContent:'Nächstes Wasser'}),el('dd',{},el('button',{class:'b',type:'button',textContent:`${ART[w.p.a].n}, ${km(w.d)} Luftlinie`,onclick:()=>ort(w.p,true)}))]:[]):'',
   el('p',{class:'hin',textContent:A.t}),
   el('div',{class:'akt'},el('button',{class:'b h',type:'button',textContent:st()?'Gemerkt, entfernen':'Merken',onclick:()=>{stern=st()?stern.filter(s=>s.id!==p.id):[...stern,{id:p.id,i:p.i,y:p.y,x:p.x,a:p.a,n:p.n}];if(!merk('stern',stern))toast('Dieses Gerät lässt kein Speichern zu.');orte();mal(d,w)}}),
    d.w?el('a',{class:'b',href:d.w,target:'_blank',rel:'noopener',textContent:'Website'}):null,
    d.f?el('a',{class:'b',href:'tel:'+d.f.split(/[;,]/)[0].replace(/[^+\d]/g,''),textContent:'Anrufen'}):null,
    window.REISE?el('button',{class:'b',type:'button',textContent:'Anreise',onclick:()=>REISE.oeffne({n:name(p),start:{y:p.y,x:p.x,n:name(p)},zurueck:()=>ort(p,true)})}):null,
    el('button',{class:'b',type:'button',textContent:'Weg hierher',onclick:()=>weg(p.y,p.x,{n:name(p),weit:400})}),
    el('button',{class:'b',type:'button',textContent:'Koordinaten kopieren',onclick:()=>{const t=p.y.toFixed(5)+', '+p.x.toFixed(5);navigator.clipboard?.writeText(t).then(()=>toast('Kopiert: '+t),()=>toast(t))??toast(t)}})))};
 let d=p.o||{};mal(d);
 if(!p.o&&p.i!=null){const t=kt(p.y,p.x).join('_'),o=p.a==='c'?'c':'d';d=(await(DET[o+t]??=hol(`data/${o}/${t}.json`).catch(()=>({}))))[p.i]||{};if(gew!==p.id)return;mal(d)}
 if(!'qt'.includes(p.a)){const[a,b]=kt(p.y+.03,p.x-.04),[c,e]=kt(p.y-.03,p.x+.04),T=[];for(let i=a;i<=c;i++)for(let j=b;j<=e;j++)T.push(wasser(i,j));
  let w=null;for(const q of(await Promise.all(T)).flat())if(q.a!=='u'&&Math.abs(q.y-p.y)<.03&&Math.abs(q.x-p.x)<.05){const s=D(p,q);if(s<3&&(!w||s<w.d))w={p:q,d:s}}
  if(gew===p.id&&w)mal(d,w)}
}

// Punkt in den sichtbaren Teil der Karte holen, das Blatt verdeckt sonst einen Teil davon
function hin(y,x,z){const s=map.getSize(),B=innerWidth>=760,r=B?{l:430,o:20,r:90,u:50}:{l:24,o:170,r:24,u:Math.min(s.y*.58,560)+30},p=Math.abs(z-map.getZoom())<.02?map.latLngToContainerPoint([y,x]):null;
 if(p&&p.x>r.l&&p.x<s.x-r.r&&p.y>r.o&&p.y<s.y-r.u)return;map.zeige(y,x,z,{x:(r.l+s.x-r.r)/2,y:Math.max(r.o+10,(r.o+s.y-r.u)/2)})}

/* ---------- Blatt unten oder links ---------- */
let zuFn=null,ro=null;
function zeig(inh,beimZu,art='wechsel'){const f=zuFn;zuFn=null;f?.(art);zuFn=beimZu||null;$('#sb').replaceChildren(inh);$('#sheet').hidden=false;$('#sb').scrollTop=0;document.body.classList.add('offen');$('#hits').hidden=true;knopf()}
function zu(){const f=zuFn;zuFn=null;$('#sheet').hidden=true;document.body.classList.remove('offen');offen='';f?.('zu');knopf()}
let offen='';const knopf=()=>{$('#bRouten').classList.toggle('an',offen==='routen');$('#bKarte').classList.toggle('an',offen==='karte');$('#bWege').classList.toggle('an',offen==='wege')};
$('#zu').onclick=zu;addEventListener('keydown',e=>{if(e.key==='Escape')$('#hits').hidden?zu():$('#hits').hidden=true});
const zeile=(p,sub,rechts,fn)=>{const i=el('i');i.style.setProperty('--c',`var(${ART[p.a].c})`);i.append(svg(ART[p.a].i));return el('button',{class:'li',type:'button',onclick:fn},i,el('span',{},el('b',{textContent:name(p)}),sub?el('small',{textContent:sub}):null),rechts?el('em',{textContent:rechts}):null)};

/* ---------- Routen ---------- */
let R=[],akt=null;const RD={};
const dec=(s,f)=>{const o=[];let i=0,y=0,x=0;const n=()=>{let b,r=0,h=0;do{b=s.charCodeAt(i++)-63;r|=(b&31)<<h;h+=5}while(b>=32);return r&1?~(r>>1):r>>1};while(i<s.length){y+=n();x+=n();o.push([y/f,x/f])}return o};
const genau=new Map(),KAST={};
async function naeher(){if(!S.routen||map.getZoom()<10)return;const b=map.getBounds().pad(.2),F=R.filter(r=>r.l&&!genau.has(r.id)&&b.intersects(KAST[r.id]??=umfang(r.l.flatMap(s=>dec(s,1e4)))));if(!F.length)return;
 await Promise.all(F.map(async r=>{try{genau.set(r.id,(await(RD[r.id]??=hol(`data/r/${r.id}.json`))).l.map(s=>dec(s,1e5)))}catch{delete RD[r.id]}}));linien()}
function linien(){const F=[];if(S.routen)for(const r of R){if(akt===r.id)continue;const g=genau.has(r.id)?genau.get(r.id):(r.l||[]).map(s=>dec(s,1e4)),bl=akt?1:0;
  if(g.length)F.push(strich(g,{id:r.id,da:r.a==='markiert'?0:1,bl}));F.push(punktF(r.y,r.x,{id:r.id,n:r.n,bl}))}map.setz('routen',F)}
const nr=v=>v==null?null:String(v), info=r=>[r.t?nr(r.t)+' Tage':null,r.k?zahl(r.k)+' km':null].filter(Boolean).join(', ');
let filt='';
function routenListe(){offen='routen';const l=el('div'),f=el('input',{type:'search',id:'q2',placeholder:'Nach Name oder Land filtern',value:filt,oninput:()=>{filt=f.value;mal()}});f.style.cssText='width:100%;height:46px;border-radius:10px;border:1px solid var(--line);background:var(--field);padding:3px 12px 0;margin:10px 0 6px';f.setAttribute('aria-label','Routen filtern');
 const mal=()=>{const q=glatt(filt);const T=R.filter(r=>glatt(r.n+' '+r.g).includes(q));l.replaceChildren(...T.map(r=>el('button',{class:'li',type:'button',onclick:()=>route(r)},el('span',{hidden:true}),el('span',{},el('b',{textContent:r.n}),el('small',{textContent:r.g})),el('em',{textContent:info(r)}))));if(!T.length)l.append(el('p',{class:'hin',textContent:'Keine Route passt dazu.'}))};mal();
 zeig(el('div',{},el('h2',{textContent:'Routen'}),el('div',{class:'akt'},el('button',{class:'b',type:'button',textContent:'GPX-Route ansehen',onclick:()=>$('#gpx').click()})),typeof PLAN!=='undefined'?PLAN.liste():null,
  gpxs.length?el('div',{},el('h3',{textContent:'Deine GPX-Dateien'}),gpxs.map(g=>el('button',{class:'li',type:'button',onclick:()=>gpxZeig(g)},el('span',{hidden:true}),el('span',{},el('b',{textContent:g.n})),el('em',{textContent:km(g.km)})))):null,
  window.GEGANGEN?.liste(),el('h3',{textContent:'Ideen'}),f,l));offen='routen';knopf()}
const VERL={markiert:'Der Verlauf stammt aus den markierten Wegen in OpenStreetMap.',geschaetzt:'Der Verlauf ist aus markierten Wegen zwischen den Etappenorten zusammengesetzt. Er kann vom offiziellen Weg abweichen.',luftlinie:'Der genaue Weg ist noch offen. Die gestrichelte Linie verbindet nur die wichtigsten Orte.',punkt:'Der genaue Weg ist noch offen, markiert ist nur der Startort.'};
function malRoute(seg,da){AK={l:[],p:[],km:null};if(seg.length){AK.l=[strich(seg,{da:da?1:0})];const a=seg[0][0],e=seg.at(-1).at(-1);if(map.distance(e,a)>400)AK.p.push(punktF(e[0],e[1],{t:'ziel'}));AK.p.push(punktF(a[0],a[1],{t:'start'}))}akMal()}
const rand=()=>innerWidth>=760?{paddingTopLeft:[430,30],paddingBottomRight:[90,40]}:{paddingTopLeft:[20,150],paddingBottomRight:[20,Math.round(innerHeight*.58)+10]};
async function route(r,still){const vor=zuFn;zuFn=null;vor?.('wechsel');akt=r.id;linien();adr();
 const box=el('div',{},el('h2',{textContent:r.n}),el('p',{class:'hin',textContent:'Lädt …'}));const ende=()=>{ro=null;akt=null;amWeg=null;akLeer();linien();orte();adr()};zeig(box,ende);ro={box,ende,name:r.n};
 let d={l:[],p:[]};if(r.a!=='punkt')try{d=await(RD[r.id]??=hol(`data/r/${r.id}.json`))}catch{delete RD[r.id];toast('Die Route konnte nicht geladen werden.')}
 if(akt!==r.id)return;const seg=d.l.map(s=>dec(s,1e5));malRoute(seg,r.a!=='markiert');
 if(!still)seg.length?map.fitBounds(umfang(seg.flat()),rand()):map.setView([r.y,r.x],11);
 blatt(box,{titel:r.n,sub:r.g,zeile:[info(r),r.h?`Höhe ${zahl(r.h[0])} bis ${zahl(r.h[1])} m`:null,r.s].filter(Boolean),hin:[r.ab?'Das ist der ganze Weg. Such dir einen Abschnitt aus.':null,r.no||VERL[r.a],r.teil?`Eingezeichnet sind ${zahl(r.teil)} von ${zahl(r.k)} km, der Rest fehlt in OpenStreetMap.`:null,r.a==='punkt'&&r.ca?'Der Startort ist ungefähr.':null].filter(Boolean).join(' '),url:r.u,seg,p:d.p||[],e:d.e,ek:d.ek,km:d.km,name:r.n,zurueck:true,start:[r.y,r.x],nochmal:()=>route(r)})}
const luecke=(p,arten,ges)=>{let v=0,b=[0,0,0];for(const k of[...p.filter(x=>arten.includes(x[0])).map(x=>x[4]),ges]){if(k-v>b[0])b=[k-v,v,k];v=Math.max(v,k)}return b};
function blatt(box,o){const ist=t=>o.p.filter(p=>t.includes(p[0])),da=ist('bnsh').length,wa=ist('qt').length;
 const lst=el('div'),W=[['bns','Biwak und Schutz'],['h','Hütten'],['qt','Wasser']].filter(w=>ist(w[0]).length);let wahl=W[0]?.[0];
 const knb=el('div',{class:'akt'});const mal=()=>{knb.replaceChildren(...W.map(w=>el('button',{class:'b'+(w[0]===wahl?' h':''),type:'button','aria-pressed':w[0]===wahl,textContent:`${w[1]} (${ist(w[0]).length})`,onclick:()=>{wahl=w[0];mal()}})));
  lst.replaceChildren(...ist(wahl||'').map(p=>{const q={id:'r'+p[0]+p[2]+p[3],a:p[0],n:p[1],y:p[2],x:p[3]};return zeile(q,(p[1]?ART[p[0]].n+', ':'')+(p[5]<40?'direkt am Weg':km(p[5]/1000)+' neben dem Weg'),'km '+zahl(p[4]),()=>{const e=finde(q);ort(e,true)})}))};
 mal();amWeg=o.p.filter(p=>'bnsh'.includes(p[0])).map(p=>finde({id:'r'+p[0]+p[2]+p[3],a:p[0],n:p[1],y:p[2],x:p[3]}));orte();const lw=luecke(o.p,'qt',o.km),ld=luecke(o.p,'bnsh',o.km);
 box.replaceChildren(el('h2',{textContent:o.titel}),o.sub?el('div',{class:'art',textContent:o.sub}):'',el('p',{textContent:o.zeile.join(', ')}),o.e?profil(o):'',
  o.km&&o.p.length?el('dl',{},wa?[el('dt',{textContent:'Längste Strecke ohne Wasser'}),el('dd',{textContent:`${km(lw[0])} (km ${zahl(Math.round(lw[1]))} bis ${zahl(Math.round(lw[2]))})`})]:[],da?[el('dt',{textContent:'Längste Strecke ohne Dach'}),el('dd',{textContent:`${km(ld[0])} (km ${zahl(Math.round(ld[1]))} bis ${zahl(Math.round(ld[2]))})`})]:[]):'',
  el('p',{class:'hin',textContent:o.hin}),o.extra||'',
  el('div',{class:'akt'},o.seg.length?el('button',{class:'b h',type:'button',textContent:'GPX speichern',onclick:()=>gpxAus(o)}):null,window.REISE&&(o.seg.length||o.start)?el('button',{class:'b',type:'button',textContent:'Anreise',onclick:()=>{const a=o.seg[0]?.[0]||o.start,e=o.seg.at(-1)?.at(-1)||a;REISE.oeffne({n:o.titel,start:REISE.ende(a,'Start der Tour'),ziel:REISE.ende(e,'Ende der Tour'),zurueck:o.nochmal})}}):null,o.url?el('a',{class:'b',href:o.url,target:'_blank',rel:'noopener',textContent:'Infos zum Weg'}):null,o.weg?el('button',{class:'b',type:'button',textContent:o.wegT||'Datei entfernen',onclick:o.weg}):null,el('button',{class:'b',type:'button',textContent:'Alle Routen',onclick:()=>{zu();routenListe()}})),
  ...(W.length?[el('h3',{textContent:'Am Weg'}),knb,lst,el('p',{class:'hin',textContent:'Angaben aus OpenStreetMap. Bäche und Seen zählen nicht als Wasserstelle, und was dort nicht eingetragen ist, fehlt auch hier.'})]:[]))}
const finde=q=>{if('qtu'.includes(q.a))return{...q,o:{}};let b=null;for(const p of M||[])if(p.a===q.a&&Math.abs(p.y-q.y)<2e-5&&Math.abs(p.x-q.x)<2e-5){b=p;break}return b||{...q,o:{}}};
function profil(o){const w=600,h=92,mx=Math.max(...o.e),mn=Math.min(...o.e),sp=Math.max(mx-mn,60),X=k=>k/o.km*w,Y=v=>h-14-(v-mn)/sp*(h-32),P=o.e.map((v,i)=>`${X(o.ek[i]).toFixed(1)},${Y(v).toFixed(1)}`).join(' ');
 const t=document.createElement('template');t.innerHTML=`<svg id="prof" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" role="img" aria-label="Höhenprofil von ${zahl(mn)} bis ${zahl(mx)} Metern"><polygon points="0,${h} ${P} ${w},${h}" fill="var(--huette)" opacity=".28"/><polyline points="${P}" fill="none" stroke="var(--huette)" stroke-width="2" vector-effect="non-scaling-stroke"/><line y1="0" y2="${h}" stroke="var(--route)" stroke-width="2" vector-effect="non-scaling-stroke" visibility="hidden"/></svg>`;
 const s=t.content.firstChild,li=s.querySelector('line'),tx=el('small',{class:'hin',textContent:'Höhenprofil, zum Ablesen darüberfahren'});
 const pk=[];let b=0;for(const g of o.seg)for(let i=0;i<g.length;i++){if(i)b+=map.distance(g[i-1],g[i])/1000;pk.push([b,g[i]])}const f=o.km/(b||1);
 const zeige=e=>{const r=s.getBoundingClientRect(),k=Math.min(1,Math.max(0,(e.clientX-r.left)/r.width))*o.km;let i=o.ek.findIndex(v=>v>=k);if(i<0)i=o.e.length-1;li.setAttribute('x1',X(k));li.setAttribute('x2',X(k));li.setAttribute('visibility','visible');tx.textContent=`km ${zahl(Math.round(k*10)/10)}, ${zahl(o.e[i])} m`;const q=pk.find(q=>q[0]*f>=k)||pk.at(-1);AK.km=q[1];akMal()};
 s.addEventListener('pointermove',zeige);s.addEventListener('pointerdown',zeige);return el('div',{},s,tx)}
const xml=t=>String(t).replace(/[<>&"]/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;'}[c]));
async function gpxAus(o){const t=`<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Wanderkarte" xmlns="http://www.topografix.com/GPX/1/1"><metadata><name>${xml(o.name)}</name><copyright author="OpenStreetMap-Mitwirkende"><license>https://www.openstreetmap.org/copyright</license></copyright></metadata>\n${o.p.map(p=>`<wpt lat="${p[2]}" lon="${p[3]}"><name>${xml(p[1]||ART[p[0]].n)}</name><type>${ART[p[0]].n}</type></wpt>`).join('\n')}\n<trk><name>${xml(o.name)}</name>${o.seg.map(s=>'<trkseg>'+s.map(q=>`<trkpt lat="${q[0].toFixed(5)}" lon="${q[1].toFixed(5)}"/>`).join('')+'</trkseg>').join('')}</trk></gpx>`;
 const n=o.name.toLowerCase().replace(/ä/g,'ae').replace(/ö/g,'oe').replace(/ü/g,'ue').replace(/ß/g,'ss').normalize('NFD').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')+'.gpx',f=new File([t],n,{type:'application/gpx+xml'});
 if(/iPhone|iPad|Android/.test(navigator.userAgent)&&navigator.canShare?.({files:[f]})){try{await navigator.share({files:[f]});return}catch(e){if(e.name==='AbortError')return}}
 const u=URL.createObjectURL(f),a=el('a',{href:u,download:n});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),9e3);toast('Gespeichert: '+n)}

/* ---------- eigene GPX-Dateien ---------- */
$('#gpx').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{const x=new DOMParser().parseFromString(await f.text(),'text/xml'),lies=(q)=>[...x.getElementsByTagName(q)];
  let seg=lies('trkseg').map(s=>[...s.getElementsByTagName('trkpt')]);if(!seg.length)seg=lies('rte').map(s=>[...s.getElementsByTagName('rtept')]);
  seg=seg.map(s=>s.map(p=>[+p.getAttribute('lat'),+p.getAttribute('lon'),parseFloat(p.getElementsByTagName('ele')[0]?.textContent)]).filter(p=>isFinite(p[0])&&isFinite(p[1]))).filter(s=>s.length>1);
  if(!seg.length)throw 0;const n=(x.querySelector('trk>name,rte>name,metadata>name')?.textContent||f.name.replace(/\.gpx$/i,'')).trim().slice(0,80);
  // ausdünnen auf höchstens 4.000 Punkte, damit der Speicher reicht
  const ges=seg.reduce((a,s)=>a+s.length,0),sch=Math.max(1,Math.ceil(ges/4000));let k=0;seg.forEach(s=>{for(let i=1;i<s.length;i++)k+=map.distance(s[i-1],s[i])/1000});
  const g={n,km:k,s:seg.map(s=>s.filter((_,i)=>i%sch===0||i===s.length-1).map(p=>[+p[0].toFixed(5),+p[1].toFixed(5),isFinite(p[2])?Math.round(p[2]):null]))};
  gpxs=[g,...gpxs.filter(q=>q.n!==n)];if(!merk('gpx',gpxs))toast('Die Datei ist zu groß zum Merken, du siehst sie nur jetzt.');gpxZeig(g)}catch{toast('In der Datei war kein Weg zu finden.')}};
async function gpxZeig(g,mehr={}){const vor=zuFn;zuFn=null;vor?.('wechsel');akt='gpx';linien();const box=el('div',{},el('h2',{textContent:g.n}),el('p',{class:'hin',textContent:'Sucht Biwaks und Wasser am Weg …'}));const ende=()=>{ro=null;akt=null;amWeg=null;akLeer();linien();orte()};zeig(box,ende);ro={box,ende,name:g.n};
 const seg=g.s.map(s=>s.map(p=>[p[0],p[1]]));malRoute(seg,g.u);map.fitBounds(umfang(seg.flat()),rand());
 // Weg alle 100 m abtasten und in ein Raster legen, dann Orte im Raster suchen
 const Q=[];let b=0;const e=[],ek=[];for(const s of g.s)for(let i=0;i<s.length;i++){if(i){const d=map.distance(s[i-1],s[i])/1000,n=Math.ceil(d/.1);for(let j=1;j<n;j++)Q.push([s[i-1][0]+(s[i][0]-s[i-1][0])*j/n,s[i-1][1]+(s[i][1]-s[i-1][1])*j/n,b+d*j/n]);b+=d}Q.push([s[i][0],s[i][1],b]);if(s[i][2]!=null){e.push(s[i][2]);ek.push(b)}}
 const G=new Map(),key=(y,x)=>Math.floor(y/.012)+'_'+Math.floor(x/.018);for(const q of Q){const k=key(q[0],q[1]);G.has(k)?G.get(k).push(q):G.set(k,[q])}
 const nah=p=>{let m=null;for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)for(const q of G.get(key(p.y+i*.012,p.x+j*.018))||[]){const d=map.distance([p.y,p.x],[q[0],q[1]]);if(!m||d<m[1])m=[q[2],d]}return m};
 const T=new Set(Q.filter((_,i)=>i%5===0).map(q=>kt(q[0],q[1]).join('_'))),W=(await Promise.all([...T].map(t=>wasser(...t.split('_'))))).flat(),P=[],gz={b:1200,n:1200,h:1200,s:800,u:120,t:250,q:250};
 for(const p of[...M,...W]){if(p.a==='c'||!G.has(key(p.y,p.x))&&!nah(p))continue;const m=nah(p);if(m&&m[1]<gz[p.a])P.push([p.a,p.n,p.y,p.x,Math.round(m[0]*10)/10,Math.round(m[1]/10)*10])}
 P.sort((a,b)=>a[4]-b[4]);let l=-9;const F=P.filter(p=>!'qt'.includes(p[0])||(p[4]-l>=.3&&(l=p[4],true)));if(akt!=='gpx'||ro?.box!==box)return;
 blatt(box,{titel:g.n,sub:'Deine GPX-Datei',zeile:[km(b)],hin:'Diese Datei liegt nur auf diesem Gerät.',seg,p:F,e:e.length>9?e:null,ek,km:b,name:g.n,weg:()=>{gpxs=gpxs.filter(q=>q.n!==g.n);merk('gpx',gpxs);zu();toast('Entfernt: '+g.n)},...mehr})}

/* ---------- Wege antippen ---------- */
const NETZE=[{id:'rudno',box:[46.22,13.68,46.46,14.2],start:[46.3459,13.9236,'Rudno polje']}];
const netzVon=(y,x)=>NETZE.find(n=>y>n.box[0]&&y<n.box[2]&&x>n.box[1]&&x<n.box[3]);
const netz=n=>n.g??=hol(`data/g/${n.id}.json`).then(bau).catch(e=>{n.g=null;throw e});
const MY=111200,mx=y=>111320*Math.cos(y*Math.PI/180);
function bau(d){return netzAus(d.v,d.e.map(r=>({a:r[0],b:r[1],m:r[2],up:r[3],dn:r[4],art:r[5],sac:r[6]%10,vf:r[6]>=10,ski:r[7],mk:r[8],n:d.n[r[9]],h0:r[11],h1:r[12],st:r[13],l:dec(r[10],1e5)})),d.z.map(z=>({a:z[0],n:z[1],y:z[2],x:z[3]})))}
function netzAus(V,E,Z){const A=V[0].map(()=>[]),G=new Map();
 E.forEach((e,j)=>{A[e.a].push(j);A[e.b].push(j);const k=mx(e.l[0][0]);let s=0;e.c=[0];for(let i=1;i<e.l.length;i++){const p=e.l[i-1],q=e.l[i];s+=Math.hypot((q[0]-p[0])*MY,(q[1]-p[1])*k);e.c.push(s);
   for(let a=Math.floor(Math.min(p[0],q[0])/.004);a<=Math.floor(Math.max(p[0],q[0])/.004);a++)for(let b=Math.floor(Math.min(p[1],q[1])/.006);b<=Math.floor(Math.max(p[1],q[1])/.006);b++){const z=a+'_'+b;G.has(z)?G.get(z).push([j,i]):G.set(z,[[j,i]])}}});
 return{V,E,A,G,Z}}

/* Wege außerhalb der mitgelieferten Gegend: live aus OpenStreetMap, je Zelle von rund 11 km, danach offline gespeichert */
const FRAGE=['https://ovp.dresel.systems/api/interpreter','https://overpass.private.coffee/api/interpreter'],ZEL=new Map(),LIVE={k:'',g:null},WEIT=15;
const lager=async(n,k)=>{try{const c=await caches.open(n);return{lies:()=>c.match(k),leg:r=>c.put(k,r)}}catch{return{lies:async()=>null,leg:async()=>{}}}};
// Beide freien Server nacheinander anstoßen: der zweite springt ein, wenn der erste nach 5 Sekunden schweigt oder absagt
function frage(q){const A=FRAGE.map(()=>new AbortController());let weck;const spaet=new Promise(r=>{weck=r;setTimeout(r,5000)});
 const eins=async i=>{if(i)await spaet;let f;for(let v=0;v<3;v++){if(A[i].signal.aborted)throw f;const t=setTimeout(()=>A[i].abort(),60000);try{const r=await fetch(FRAGE[i],{method:'POST',body:new URLSearchParams({data:q}),signal:A[i].signal});if(r.ok){const j=await r.json();if(!j.remark||j.elements.length)return j;f=j.remark}else f=r.status;if(!i)weck()}catch(e){f=e;if(!i)weck();if(A[i].signal.aborted||!navigator.onLine)throw f}finally{clearTimeout(t)}await new Promise(r=>setTimeout(r,2500*(v+1)))}throw f};
 return Promise.any(FRAGE.map((_,i)=>eins(i))).finally(()=>A.forEach(a=>a.abort()))}
const KASTEN=(i,j)=>[i/10,j*.15,(i+1)/10,(j+1)*.15].map(v=>+v.toFixed(4));
const WEGQ='way["highway"~"^(path|track|footway|steps|bridleway|pedestrian|cycleway|unclassified|service|residential|living_street|tertiary|secondary|road)$"]';
// Fehlende Zellen in einer einzigen Anfrage holen und danach auf die Zellen verteilen
function zellen(K){const neu=K.filter(k=>!ZEL.has(k));if(neu.length){const L=new Map(),ALT=new Map(),l=(async()=>{const F=[];await Promise.all(neu.map(async k=>{const c=await lager('wege',location.origin+'/_wege/'+k),h=await c.lies(),a=h&&await h.json();L.set(k,c);if(a){ALT.set(k,a);if(Date.now()-a.t<5184e6||!navigator.onLine)return}F.push(k)}));if(!F.length)return ALT;
   const B=F.map(k=>KASTEN(...k.split('_').map(Number))),je=f=>B.map(b=>f('('+b.join(',')+')')).join('');let d;
   try{d=await frage(`[out:json][timeout:45];(${je(b=>WEGQ+b+';')});out body geom qt;(${je(b=>`node["natural"~"^(peak|saddle)$"]["name"]${b};node["mountain_pass"="yes"]["name"]${b};nwr["tourism"~"^(alpine_hut|wilderness_hut|viewpoint)$"]["name"]${b};node["place"~"^(locality|hamlet|village|isolated_dwelling)$"]["name"]${b};node["amenity"="parking"]["name"]${b};`)});out body center qt;`)}catch(e){if(F.every(k=>ALT.has(k)))return ALT;throw e}
   const O=F.map(()=>({t:Date.now(),w:[],r:[],z:[]}));for(const e of d.elements){const T=e.tags||{};if(e.type==='way'&&e.geometry){if(!begehbar(T))continue;const g=e.bounds,w=[e.id,e.nodes,e.geometry.flatMap(p=>[Math.round(p.lat*1e5),Math.round(p.lon*1e5)]),merkmal(T)];B.forEach((b,n)=>{if(!g||g.maxlat>=b[0]&&g.minlat<=b[2]&&g.maxlon>=b[1]&&g.minlon<=b[3])O[n].w.push(w)})}
    if(T.name&&(e.lat!=null||e.center)){const a=T.natural==='peak'?'g':T.natural==='saddle'||T.mountain_pass==='yes'?'s':/_hut$/.test(T.tourism||'')?'h':T.tourism==='viewpoint'?'v':T.amenity==='parking'?'p':T.place?'o':null,c=e.center||e;if(a){const n=B.findIndex(b=>c.lat>=b[0]&&c.lat<=b[2]&&c.lon>=b[1]&&c.lon<=b[3]);O[Math.max(0,n)].z.push([a,T.name.split(' | ')[0],+c.lat.toFixed(5),+c.lon.toFixed(5)])}}}
   F.forEach((k,n)=>{ALT.set(k,O[n]);L.get(k).leg(new Response(JSON.stringify(O[n]))).catch(()=>{})});return ALT})();
  for(const k of neu){const p=l.then(m=>m.get(k));ZEL.set(k,p);p.catch(()=>ZEL.delete(k))}}
 return Promise.all(K.map(k=>ZEL.get(k)))}
const begehbar=t=>!(t.area==='yes'||/^(no|private)$/.test(t.foot||'')||/^(no|private)$/.test(t.access||'')&&!/^(yes|designated|permissive)$/.test(t.foot||'')||t.footway==='sidewalk'||/^(driveway|parking_aisle|drive-through)$/.test(t.service||''));
const SACS=['','hiking','mountain_hiking','demanding_mountain_hiking','alpine_hiking','demanding_alpine_hiking','difficult_alpine_hiking'];
const merkmal=t=>[/^(path|footway|bridleway|steps|pedestrian)$/.test(t.highway)?0:/^(track|cycleway)$/.test(t.highway)?1:2,Math.max(0,SACS.indexOf(t.sac_scale||'')),t.via_ferrata_scale?1:0,/nordic/.test(t['piste:type']||'')?1:0,t.name||''];
// Geländemodell (Terrarium, rund 26 m je Bildpunkt): Höhe und Hänge ab 30 Grad im Umkreis von 100 m
async function gelaende(b){const n=2**12,X=x=>(x+180)/360*n,Y=y=>(1-Math.asinh(Math.tan(y*Math.PI/180))/Math.PI)/2*n,x0=Math.floor(X(b[1])),x1=Math.floor(X(b[3])),y0=Math.floor(Y(b[2])),y1=Math.floor(Y(b[0])),W=(x1-x0+1)*256,H=(y1-y0+1)*256,D=new Float32Array(W*H);let fehlt=0;const J=[];
 for(let i=x0;i<=x1;i++)for(let j=y0;j<=y1;j++)J.push((async()=>{const u=`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/12/${i}/${j}.png`;try{const L=await lager('hoehe',u);let r=await L.lies();if(!r){r=await fetch(u);if(!r.ok)throw 0;L.leg(r.clone()).catch(()=>{})}
   const m=await createImageBitmap(await r.blob(),{premultiplyAlpha:'none',colorSpaceConversion:'none'}),c=document.createElement('canvas');c.width=c.height=256;const k=c.getContext('2d',{willReadFrequently:true});k.drawImage(m,0,0);const a=k.getImageData(0,0,256,256).data;for(let y=0;y<256;y++)for(let x=0;x<256;x++){const q=(y*256+x)*4;D[((j-y0)*256+y)*W+(i-x0)*256+x]=a[q]*256+a[q+1]+a[q+2]/256-32768}}catch{fehlt++}})());
 await Promise.all(J);const res=156543.03/n*Math.cos((b[0]+b[2])/2*Math.PI/180),S=new Uint8Array(W*H),T=new Uint8Array(W*H),gr=Math.tan(Math.PI/6)*2*res,R=Math.max(1,Math.round(100/res));
 for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){const i=y*W+x;if(Math.hypot(D[i+1]-D[i-1],D[i+W]-D[i-W])>=gr)S[i]=1}
 for(let y=0;y<H;y++){let l=-1e9;for(let x=0;x<W+R;x++){if(x<W&&S[y*W+x])l=x;const c=x-R;if(c>=0&&c<W&&l>=c-R)T[y*W+c]=1}}
 S.fill(0);for(let x=0;x<W;x++){let l=-1e9;for(let y=0;y<H+R;y++){if(y<H&&T[y*W+x])l=y;const c=y-R;if(c>=0&&c<H&&l>=c-R)S[c*W+x]=1}}
 return{fehlt,h:(y,x)=>{const a=(X(x)-x0)*256-.5,c=(Y(y)-y0)*256-.5,i=Math.max(0,Math.min(W-2,Math.floor(a))),j=Math.max(0,Math.min(H-2,Math.floor(c))),u=a-i,v=c-j,q=j*W+i;return(D[q]*(1-u)+D[q+1]*u)*(1-v)+(D[q+W]*(1-u)+D[q+W+1]*u)*v},
  st:(y,x)=>S[Math.max(0,Math.min(H-1,Math.floor((Y(y)-y0)*256)))*W+Math.max(0,Math.min(W-1,Math.floor((X(x)-x0)*256)))]}}
async function baue(C){const W=new Map(),N=new Map(),Z=new Map(),U=new Map();let b=[90,180,-90,-180];
 for(const c of C){for(const w of c.w)W.set(w[0],w);for(const r of c.r)for(const i of r[2]){const v=N.get(i);if(!v||r[1]<v[1])N.set(i,[r[0],r[1]])}for(const z of c.z)Z.set(z.join(),{a:z[0],n:z[1],y:z[2],x:z[3]})}
 for(const w of W.values()){const n=w[1];for(const i of n)U.set(i,(U.get(i)||0)+1);U.set(n[0],U.get(n[0])+1);U.set(n.at(-1),U.get(n.at(-1))+1);for(let i=0;i<w[2].length;i+=2){const y=w[2][i]/1e5,x=w[2][i+1]/1e5;if(y<b[0])b[0]=y;if(y>b[2])b[2]=y;if(x<b[1])b[1]=x;if(x>b[3])b[3]=x}}
 // lange Straßen können weit hinausragen, das Gelände nur für die geladenen Zellen holen
 const K=C.box,H=await gelaende([Math.max(b[0],K[0]-.01),Math.max(b[1],K[1]-.015),Math.min(b[2],K[2]+.01),Math.min(b[3],K[3]+.015)]),ID=new Map(),V=[[],[]],E=[],kn=(id,y,x)=>{let i=ID.get(id);if(i==null){i=V[0].length;ID.set(id,i);V[0].push(y);V[1].push(x)}return i};
 for(const[id,n,p,t]of W.values()){let a=0;const rn=N.get(id);for(let k=1;k<n.length;k++){if(U.get(n[k])<2&&k<n.length-1)continue;const l=[];for(let i=a;i<=k;i++)l.push([p[2*i]/1e5,p[2*i+1]/1e5]);const v=a;a=k;const f=mx(l[0][0]);let m=0;const c=[0];for(let i=1;i<l.length;i++){m+=Math.hypot((l[i][0]-l[i-1][0])*MY,(l[i][1]-l[i-1][1])*f);c.push(m)}if(m<=0)continue;
   const q=Math.max(2,Math.floor(m/40)+1),h=[];let st=0,s=1;for(let i=0;i<q;i++){const d=m*i/(q-1);while(s<l.length-1&&c[s]<d)s++;const u=Math.min(1,(d-c[s-1])/((c[s]-c[s-1])||1)),y=l[s-1][0]+u*(l[s][0]-l[s-1][0]),x=l[s-1][1]+u*(l[s][1]-l[s-1][1]);h.push(H.h(y,x));st+=H.st(y,x)}
   const g=q>7?h.map((e,i)=>{if(!i||i===q-1)return e;let r=0,z=0;for(let o=Math.max(0,i-3);o<=Math.min(q-1,i+3);o++){r+=h[o];z++}return r/z}):h;let e=[g[0]];for(let i=1;i<q;i++)if(Math.abs(g[i]-e.at(-1))>=10)e.push(g[i]);if(e.length>1)e[e.length-1]=g[q-1];else e.push(g[q-1]);let up=0,dn=0;for(let i=1;i<e.length;i++){const d=e[i]-e[i-1];d>0?up+=d:dn-=d}
   E.push({a:kn(n[v],p[2*v],p[2*v+1]),b:kn(n[k],p[2*k],p[2*k+1]),m,up,dn,art:t[0],sac:t[1],vf:!!t[2],ski:t[3],mk:rn?1:0,n:t[4]||rn?.[0]||'',h0:Math.round(h[0]),h1:Math.round(h[q-1]),st:st/q>.3?1:0,l})}}
 // lose Wegstücke ohne Anschluss weglassen
 const P=V[0].map((_,i)=>i),wz=i=>{while(P[i]!==i)i=P[i]=P[P[i]];return i};for(const e of E)P[wz(e.a)]=wz(e.b);const z=new Map();for(const e of E){const w=wz(e.a);z.set(w,(z.get(w)||0)+1)}const min=Math.min(60,Math.max(0,...z.values()));
 const g=netzAus(V,E.filter(e=>z.get(wz(e.a))>=min),[...Z.values()]);g.ohneH=H.fehlt>0;return g}
async function gebiet(P,sag){const f=netzVon(P[0][0],P[0][1]);if(f&&P.every(p=>netzVon(p[0],p[1])===f))return netz(f);
 const r=P.length>1?.018:.045,Y=P.map(p=>p[0]),X=P.map(p=>p[1]),i0=Math.floor((Math.min(...Y)-r)*10),i1=Math.floor((Math.max(...Y)+r)*10),j0=Math.floor((Math.min(...X)-r*1.5)/.15),j1=Math.floor((Math.max(...X)+r*1.5)/.15),K=[];for(let i=i0;i<=i1;i++)for(let j=j0;j<=j1;j++)K.push(i+'_'+j);
 const alt=LIVE.k?LIVE.k.split(' '):[];if(LIVE.g&&K.every(k=>alt.includes(k)))return LIVE.g;const nahe=alt.filter(k=>{const[i,j]=k.split('_').map(Number);return i>=i0-1&&i<=i1+1&&j>=j0-1&&j<=j1+1});const A=[...new Set([...K,...(nahe.length+K.length<=8?nahe:[])])];
 sag?.();const C=await zellen(A);const I=A.map(k=>k.split('_').map(Number));C.box=[Math.min(...I.map(i=>i[0]))/10,Math.min(...I.map(i=>i[1]))*.15,(Math.max(...I.map(i=>i[0]))+1)/10,(Math.max(...I.map(i=>i[1]))+1)*.15];
 const g=await baue(C);LIVE.k=A.join(' ');LIVE.g=g;return g}
// nächster Punkt auf einem Weg: Kante j, Stelle f (0 bis 1)
function nah(g,y,x){let b=null;const k=mx(y);for(let i=-1;i<2;i++)for(let o=-1;o<2;o++)for(const[j,s]of g.G.get((Math.floor(y/.004)+i)+'_'+(Math.floor(x/.006)+o))||[]){const e=g.E[j],p=e.l[s-1],q=e.l[s],X=(q[1]-p[1])*k,Y=(q[0]-p[0])*MY,L2=X*X+Y*Y,t=L2?Math.max(0,Math.min(1,((x-p[1])*k*X+(y-p[0])*MY*Y)/L2)):0,d=Math.hypot((x-p[1])*k-t*X,(y-p[0])*MY-t*Y);
  if(!b||d<b.d)b={j,d,f:(e.c[s-1]+t*(e.c[s]-e.c[s-1]))/(e.c.at(-1)||1),y:p[0]+t*(q[0]-p[0]),x:p[1]+t*(q[1]-p[1])}}return b}
const zeit=(m,up,dn)=>{const h=m/4200,v=up/400+dn/800;return Math.max(h,v)+Math.min(h,v)/2};
const kost=(e,vor,an,teuer)=>zeit(e.m*an,(vor?e.up:e.dn)*an,(vor?e.dn:e.up)*an)*(e.art===2?1.4:1)*(e.vf?9:e.sac>3?2.5:e.sac>2?1.2:1)*(teuer?.has(e)?5:1);
function weite(g,S,teuer,max=99){const n=g.V[0].length,C=new Float64Array(n).fill(1/0),P=new Int32Array(n).fill(-1),H=[],e=g.E[S.j];
 const rein=(c,v)=>{let i=H.length;H.push([c,v]);while(i){const p=i-1>>1;if(H[p][0]<=c)break;H[i]=H[p];i=p}H[i]=[c,v]},raus=()=>{const r=H[0],l=H.pop();if(H.length){let i=0;for(;;){let k=2*i+1;if(k>=H.length)break;if(k+1<H.length&&H[k+1][0]<H[k][0])k++;if(H[k][0]>=l[0])break;H[i]=H[k];i=k}H[i]=l}return r};
 const setz=(v,c,p)=>{if(c<C[v]&&c<=max){C[v]=c;P[v]=p;rein(c,v)}};setz(e.a,kost(e,false,S.f,teuer),-2);setz(e.b,kost(e,true,1-S.f,teuer),-2);
 while(H.length){const[c,v]=raus();if(c>C[v])continue;for(const j of g.A[v]){const q=g.E[j];if(q.a===v)setz(q.b,c+kost(q,true,1,teuer),j);if(q.b===v)setz(q.a,c+kost(q,false,1,teuer),j)}}
 return{C,P,S}}
// Stücke vom Start bis Knoten v
function bis(g,W,v){const T=[];while(W.P[v]>=0){const j=W.P[v],e=g.E[j],vor=e.b===v;T.push({e,f:vor?0:1,t:vor?1:0});v=vor?e.a:e.b}const s=g.E[W.S.j];T.push({e:s,f:W.S.f,t:v===s.a?0:1});
 return T.reverse().filter(p=>p.f!==p.t)}
function pfad(g,S,Z,teuer){const W=weite(g,S,teuer),e=g.E[Z.j],K=[[W.C[e.a]+kost(e,true,Z.f,teuer),e.a,0],[W.C[e.b]+kost(e,false,1-Z.f,teuer),e.b,1]];if(S.j===Z.j)K.push([kost(e,Z.f>S.f,Math.abs(Z.f-S.f),teuer),-1]);K.sort((a,b)=>a[0]-b[0]);
 if(!isFinite(K[0][0]))return null;if(K[0][1]<0)return[{e,f:S.f,t:Z.f}];return[...bis(g,W,K[0][1]),{e,f:K[0][2],t:Z.f}].filter(p=>p.f!==p.t)}
const um=T=>T.map(p=>({e:p.e,f:p.t,t:p.f})).reverse();
function linie(T){const o=[];for(const{e,f,t}of T){const L=e.c.at(-1),a=Math.min(f,t)*L,b=Math.max(f,t)*L,at=s=>{let i=1;while(i<e.c.length-1&&e.c[i]<s)i++;const k=(s-e.c[i-1])/((e.c[i]-e.c[i-1])||1);return[e.l[i-1][0]+k*(e.l[i][0]-e.l[i-1][0]),e.l[i-1][1]+k*(e.l[i][1]-e.l[i-1][1])]};
  const l=[at(a),...e.l.filter((_,i)=>e.c[i]>a&&e.c[i]<b),at(b)];if(f>t)l.reverse();o.push(...(o.length?l.slice(1):l))}return o}
function summe(T){const s={m:0,up:0,dn:0,str:0,pf:0,ski:0,st:0,sac:0,vf:false,e:[],ek:[]};for(const{e,f,t}of T){const a=Math.abs(t-f),vor=t>f,m=e.m*a;if(!s.e.length){s.e.push(Math.round(e.h0+(e.h1-e.h0)*f));s.ek.push(0)}s.m+=m;s.up+=(vor?e.up:e.dn)*a;s.dn+=(vor?e.dn:e.up)*a;if(e.art===2)s.str+=m;if(!e.art)s.pf+=m;if(e.ski)s.ski+=m;if(e.st)s.st+=m;s.sac=Math.max(s.sac,e.sac);s.vf||=e.vf;s.e.push(Math.round(e.h0+(e.h1-e.h0)*t));s.ek.push(s.m/1000)}s.h=zeit(s.m,s.up,s.dn);return s}
const doppelt=(A,B)=>{const S=new Set(A.map(p=>p.e));let m=0,g=0;for(const p of B){const l=p.e.m*Math.abs(p.t-p.f);g+=l;if(S.has(p.e))m+=l}return g?m/g:1};
const std=h=>{const m=Math.max(5,Math.round(h*12)*5);return m<60?m+' min':Math.floor(m/60)+' h'+(m%60?' '+String(m%60).padStart(2,'0'):'')};
const uhr=d=>d.toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'});
function abend(y,x){const n=Math.floor((Date.now()-Date.UTC(new Date().getUTCFullYear(),0,0))/864e5),r=Math.PI/180,B=2*Math.PI*(n-81)/365,z=9.87*Math.sin(2*B)-7.53*Math.cos(B)-1.5*Math.sin(B),d=23.44*Math.sin(2*Math.PI*(n+284)/365)*r,c=(Math.sin(-.833*r)-Math.sin(y*r)*Math.sin(d))/(Math.cos(y*r)*Math.cos(d));if(Math.abs(c)>1)return null;const t=new Date();t.setUTCHours(0,0,0,0);return new Date(+t+(720-4*x-z+4*Math.acos(c)/r)*6e4)}
let wst=null;// selbst gesetzter Start
const luft=(a,b)=>Math.hypot((a[0]-b[0])*MY,(a[1]-b[1])*mx(a[0]))/1000;
// Start zu einem Ort: selbst gesetzt, eigener Standort oder Vorgabe der mitgelieferten Gegend, höchstens 15 km entfernt
function startFuer(y,x){const p=ich,N=netzVon(y,x),A=[wst,p&&{y:p.lat,x:p.lng,n:'deinem Standort'},N&&{y:N.start[0],x:N.start[1],n:N.start[2]}];return A.find(s=>s&&luft([s.y,s.x],[y,x])<=WEIT)||null}
const anWeg=(g,s)=>{const z=nah(g,s.y,s.x);return z&&z.d<500?{...z,n:s.n}:null};
const laden=t=>{const p=el('p',{class:'hin',textContent:'Lädt die Wege …'}),b=el('div',{},el('h2',{textContent:t}),p);zeig(b);return()=>{p.textContent='Holt die Wege der Gegend aus OpenStreetMap. Beim ersten Mal kann das bis zu einer halben Minute dauern, danach geht es sofort und auch ohne Netz.'}};
const NETZWEG='Die Wege konnten nicht geladen werden. Prüf deine Verbindung und versuch es noch einmal.';
const ortBei=(g,y,x,m)=>{let b=null;for(const z of g.Z){const d=Math.hypot((z.y-y)*MY,(z.x-x)*mx(y));if(d<m&&(!b||d<b.d))b={...z,d}}return b};
const WARN='Die Karte kennt weder Schnee und Lawinengefahr noch Sperrungen oder umgestürzte Bäume. Die Zeiten gelten für schneefreie Wege.';
function wegEnde(){ro=null;akt=null;akLeer();linien();orte();adr()}
let wNr=0;
async function weg(y,x,o={}){const nr=++wNr,s=startFuer(y,x);let g;const da=s&&netzVon(y,x)&&netzVon(y,x)===netzVon(s.y,s.x),sag=da?null:laden(o.n||'Weg wählen');
 try{g=await gebiet(s?[[s.y,s.x],[y,x]]:[[y,x]],sag)}catch{if(nr===wNr){zu();toast(NETZWEG)}return}if(nr!==wNr)return;
 const Z=nah(g,y,x),nix=t=>{if(!da)zu();toast(t)};if(!Z||Z.d>(o.weit||200))return nix('Hier ist kein Weg eingetragen.');
 const z=ortBei(g,Z.y,Z.x,150);if(!s){wst={y:Z.y,x:Z.x,n:o.n||z?.n||'gewähltem Punkt'};return wegListe()}
 const S=anWeg(g,s);if(!S)return nix('Von '+s.n+' führt kein eingetragener Weg weg.');const hz=pfad(g,S,Z);if(!hz?.length)return nix(hz?'Das ist dein Startpunkt.':'Von '+s.n+' führt kein eingetragener Weg dorthin.');
 const r=pfad(g,Z,S,new Set(hz.map(p=>p.e))),e=g.E[Z.j];wegZeig({g,S,hin:hz,rueck:r&&doppelt(hz,r)<.6?r:null,Z,n:o.n||z?.n||e.n||'Gewählter Weg'},o.art||'zurueck')}
function wegZeig(w,art){const T=art==='hin'?w.hin:[...w.hin,...(art==='runde'?w.rueck:um(w.hin))],s=summe(T),h=summe(w.hin),Li=linie(T),vor=zuFn;zuFn=null;vor?.('wechsel');akt='weg';linien();
 const box=el('div'),ende=wegEnde;zeig(box,ende);ro={box,ende,name:'deinem Weg'};malRoute([Li]);zielPunkt(w.Z);map.fitBounds(umfang(Li),{...rand(),maxZoom:Math.max(map.getZoom(),13)});
 const j=new Date(),an=new Date(+j+s.h*36e5),so=abend(w.S.y,w.S.x),knapp=so&&an>new Date(+so-18e5)&&j<so;
 const a=[];if(s.vf)a.push('mit Klettersteig');else if(s.sac>=4)a.push('alpine Stellen, Trittsicherheit und Schwindelfreiheit nötig');else if(s.sac===3)a.push('anspruchsvoller Bergweg');else if(s.sac===2)a.push('Bergweg');
 const bel=[[s.pf,'Pfad'],[s.m-s.pf-s.str,'Forstweg'],[s.str,'Straße']].filter(b=>b[0]/s.m>.05).sort((p,q)=>q[0]-p[0]).map(b=>Math.round(b[0]/s.m*20)*5+' % '+b[1]).join(', ');
 const kn=(k,t)=>el('button',{class:'b'+(art===k?' h':''),type:'button','aria-pressed':art===k,textContent:t,onclick:()=>wegZeig(w,k)});
 box.replaceChildren(el('h2',{textContent:w.n}),el('div',{class:'art',textContent:'Start: '+w.S.n}),
  el('p',{class:'gr'},el('b',{textContent:std(s.h)}),' ',km(s.m/1000)+(art==='zurueck'?' hin und zurück':art==='runde'?' als Runde':' nur hin')),
  el('div',{class:'akt'},kn('zurueck','Hin und zurück'),w.rueck?kn('runde','Als Runde'):null,kn('hin','Nur hin')),
  el('dl',{},art!=='hin'?[el('dt',{textContent:'Bis zum Ziel'}),el('dd',{textContent:`${std(h.h)}, ${km(h.m/1000)}`})]:[],el('dt',{textContent:'Bergauf'}),el('dd',{textContent:zahl(Math.round(s.up/10)*10)+' m'}),bel?[el('dt',{textContent:'Wegart'}),el('dd',{textContent:bel})]:[],a.length?[el('dt',{textContent:'Schwierigkeit'}),el('dd',{textContent:a.join(', ')})]:[],
   so&&j<so&&art!=='hin'?[el('dt',{textContent:'Zurück, wenn du jetzt gehst'}),el('dd',{textContent:`gegen ${uhr(an)}, Sonnenuntergang ${uhr(so)}`})]:[]),
  knapp&&art!=='hin'?el('p',{class:'warn',textContent:'Das wird knapp mit dem Tageslicht. Wähl lieber einen kürzeren Weg oder dreh früher um.'}):'',
  s.st>30?el('p',{class:'warn',textContent:`Etwa ${km(s.st/1000)} führen durch oder nah an Hänge mit mehr als 30 Grad. Bei Schnee ist das mögliches Lawinengelände.`}):'',
  w.g.ohneH?el('p',{class:'warn',textContent:'Das Höhenmodell fehlt gerade teilweise. Zeiten und Hangwarnungen sind deshalb unvollständig.'}):'',
  s.ski>100?el('p',{class:'hin',textContent:`Etwa ${km(s.ski/1000)} sind im Winter Loipe. Geh dort am Rand und nimm den Hund an die Leine.`}):'',
  el('p',{class:'hin',textContent:WARN}),s.e.length>2?profil({e:s.e,ek:s.ek,km:s.m/1000,seg:[Li]}):'',
  el('div',{class:'akt'},el('button',{class:'b',type:'button',textContent:'Andere Wege',onclick:()=>{zu();wegListe()}}),el('button',{class:'b',type:'button',textContent:'Hier starten',onclick:()=>{wst={y:w.Z.y,x:w.Z.x,n:w.n==='Gewählter Weg'?'gewähltem Punkt':w.n};zu();wegListe()}}),el('button',{class:'b',type:'button',textContent:'GPX speichern',onclick:()=>gpxAus({name:w.n,seg:[Li],p:[]})})));adr()}
const zielPunkt=Z=>akPunkt('ziel',Z.y,Z.x);
let dauer=1.5;
const RICHT=['Norden','Nordosten','Osten','Südosten','Süden','Südwesten','Westen','Nordwesten'];
function runden(g,S,T){const W=weite(g,S,null,T*.75),K=new Map();for(let v=0;v<W.C.length;v++){const c=W.C[v];if(c<T*.28||c>T*.62)continue;const y=g.V[0][v]/1e5,x=g.V[1][v]/1e5,w=Math.atan2((x-S.x)*mx(y),(y-S.y)*MY),k=Math.floor((w+Math.PI)/(Math.PI/8))+'_'+Math.floor(c/T/.085);if(!K.has(k))K.set(k,[]);K.get(k).push([Math.abs(c-T*.46),v])}
 const A=[];for(const l of K.values()){l.sort((a,b)=>a[0]-b[0]);for(const i of new Set([0,l.length>>1])){const v=l[i][1],hin=bis(g,W,v),ho=summe(hin);if(ho.sac>2||ho.vf)continue;const j=g.A[v][0],e=g.E[j],Z={j,f:e.a===v?0:1,y:g.V[0][v]/1e5,x:g.V[1][v]/1e5},r=pfad(g,Z,S,new Set(hin.map(p=>p.e)));if(!r)continue;const s=summe([...hin,...r]),d=doppelt(hin,r);
   if(s.h<T*.72||s.h>T*1.12||d>.4||s.sac>2||s.vf)continue;A.push({hin,rueck:r,Z,s,w:Math.abs(s.h-T)/T+d+s.str/s.m*.7+s.st/s.m*4})}}
 A.sort((a,b)=>a.w-b.w);const B=[];for(const a of A){if(B.length>4)break;if(B.some(b=>doppelt([...b.hin,...b.rueck],[...a.hin,...a.rueck])>.55))continue;B.push(a)}
 for(const b of B){const Li=linie([...b.hin,...b.rueck]);let z=null;for(const q of g.Z){if(q.a==='p')continue;const d=Math.min(...Li.filter((_,i)=>i%3===0).map(p=>Math.hypot((q.y-p[0])*MY,(q.x-p[1])*mx(q.y)))),weg=Math.hypot((q.y-S.y)*MY,(q.x-S.x)*mx(q.y));if(d<250&&weg>400&&(!z||weg>z.w))z={n:q.n,w:weg}}
  const m=Li.reduce((a,p)=>[a[0]+p[0]/Li.length,a[1]+p[1]/Li.length],[0,0]);b.n=z?'Runde über '+z.n:'Runde nach '+RICHT[Math.round((Math.atan2((m[1]-S.x)*mx(S.y),(m[0]-S.y)*MY)/Math.PI*4+8))%8]}
 return B}
function ziele(g,S,T){const W=weite(g,S,null,T),o=[],da=new Set();for(const z of g.Z){if(z.a==='p'||da.has(z.n))continue;const Z=nah(g,z.y,z.x);if(!Z||Z.d>150)continue;const e=g.E[Z.j],c=Math.min(W.C[e.a],W.C[e.b]);if(!(c<T*.75))continue;const hin=pfad(g,S,Z);if(!hin?.length)continue;const s=summe([...hin,...um(hin)]);if(s.h<T*.55||s.h>T*1.2||s.vf)continue;da.add(z.n);o.push({z,Z,hin,s,w:Math.abs(s.h-T)/T+s.st/s.m*3+(s.sac>2?.5:0)-(z.a==='h'?.3:0)})}return o.sort((a,b)=>a.w-b.w).slice(0,6)}
async function wegListe(){const c=map.getCenter(),nr=++wNr,s=startFuer(c.lat,c.lng),fuss=()=>el('div',{class:'akt'},el('button',{class:'b'+(s?'':' h'),type:'button',textContent:'Mein Standort als Start',onclick:()=>{wst=null;hinOrt=true;nachOrt=()=>{if(offen==='wege')wegListe()};standort()}}),wst?el('button',{class:'b',type:'button',textContent:'Start löschen',onclick:()=>{wst=null;wegListe()}}):null);
 const auf=b=>{zeig(b);offen='wege';knopf()};
 if(!s){if(map.getZoom()<13)map.setZoom(13);return auf(el('div',{},el('h2',{textContent:'Weg wählen'}),el('p',{textContent:'Tippe auf der Karte auf deinen Startpunkt, zum Beispiel einen Parkplatz oder Bahnhof. Danach schlage ich dir Runden vor, und du kannst jedes Ziel antippen.'}),fuss()))}
 let g;const sag=laden('Weg wählen');offen='wege';knopf();try{g=await gebiet([[s.y,s.x]],sag)}catch{if(nr===wNr)auf(el('div',{},el('h2',{textContent:'Weg wählen'}),el('p',{textContent:NETZWEG}),el('div',{class:'akt'},el('button',{class:'b h',type:'button',textContent:'Noch einmal versuchen',onclick:wegListe}))));return}if(nr!==wNr||offen!=='wege')return;
 const S=anWeg(g,s);if(!S)return auf(el('div',{},el('h2',{textContent:'Weg wählen'}),el('p',{textContent:'In der Nähe von '+s.n+' ist kein Weg eingetragen. Tippe auf der Karte auf einen anderen Startpunkt.'}),fuss()));
 if(map.getZoom()<12||!map.getBounds().contains([S.y,S.x]))hin(S.y,S.x,13);const box=el('div');auf(box);akLeer();startMal(S);zuFn=()=>{if(!akt)akLeer()};
 const mal=()=>{const A=runden(g,S,dauer),B=ziele(g,S,dauer),zl=(n,s,fn)=>el('button',{class:'li',type:'button',onclick:fn},el('span',{hidden:true}),el('span',{},el('b',{textContent:n}),el('small',{textContent:[km(s.m/1000),zahl(Math.round(s.up/10)*10)+' m bergauf',s.st>30?'steile Hänge in der Nähe':null].filter(Boolean).join(', ')})),el('em',{textContent:std(s.h)}));
  box.replaceChildren(el('h2',{textContent:'Weg wählen'}),el('div',{class:'art',textContent:'Start: '+S.n}),el('p',{textContent:'Tippe auf der Karte auf einen Weg oder ein Ziel, oder nimm einen Vorschlag.'}),g.ohneH?el('p',{class:'warn',textContent:'Das Höhenmodell fehlt gerade teilweise. Zeiten und Hangwarnungen sind deshalb unvollständig.'}):'',
   el('div',{class:'akt'},[1,1.5,2,3,4].map(t=>el('button',{class:'b'+(t===dauer?' h':''),type:'button','aria-pressed':t===dauer,textContent:String(t).replace('.',',')+' h',onclick:()=>{dauer=t;mal()}}))),
   A.length?el('div',{},el('h3',{textContent:'Runden'}),A.map(a=>zl(a.n,a.s,()=>wegZeig({g,S,hin:a.hin,rueck:a.rueck,Z:a.Z,n:a.n},'runde')))):'',
   B.length?el('div',{},el('h3',{textContent:'Ziele, hin und zurück'}),B.map(b=>zl(b.z.n,b.s,()=>weg(b.z.y,b.z.x,{n:b.z.n})))):'',!A.length&&!B.length?el('p',{class:'hin',textContent:'Für diese Dauer gibt es hier keinen Vorschlag. Tippe auf die Karte.'}):'',
   el('p',{class:'hin',textContent:WARN}),fuss())};mal()}
const startMal=S=>akPunkt('start',S.y,S.x);

/* ---------- Karte wählen, Messen, Drucken ---------- */
function kartenBlatt(){offen='karte';const w=(art,n,d,an,fn,typ)=>{const i=el('input',{type:typ,name:art,checked:an,onchange:()=>fn(i.checked)});return el('label',{class:'wahl'},i,el('span',{},n,el('small',{textContent:d})))};
 zeig(el('div',{},el('h2',{textContent:'Karte'}),...Object.entries(BILDER).map(([k,v])=>w('karte',v.n,v.d,S.karte===k,()=>{S.karte=k;fehl=0;ebenen();kartenBlatt();$('#sb input:checked')?.focus()},'radio')),
  S.karte==='relief'?el('div',{class:'gest'},el('h3',{textContent:'Farben der Reliefkarte'}),el('div',{},GESTEIN.map(([,c,n])=>{const f=el('i');f.style.background=c;return el('span',{},f,n)})),el('p',{class:'hin'},'Die Farben zeigen, wie alt das Gestein ist. Vorlage ist die Geologische Karte von Europa 1:5 Mio. der Bundesanstalt für Geowissenschaften und Rohstoffe, ',el('a',{href:'https://www.bgr.bund.de/igme5000',target:'_blank',rel:'noopener',textContent:'© BGR, IGME5000'}),', hier zu 13 Farben zusammengefasst. Von Nahem sind die Grenzen deshalb nur grob. Berge und Schatten sind absichtlich überhöht.')):null,
  w('wege','Markierte Wanderwege','Rote Linien, tauchen beim Heranzoomen auf',S.wege,v=>{S.wege=v;ebenen()},'checkbox'),w('gebiete','Schutzgebiete','Grüne Namen mit Baum, antippen für Fotos und Regeln',S.gebiete,v=>{S.gebiete=v;ebenen()},'checkbox'),w('routen','Routenideen','Violette Punkte, von Nahem mit Verlauf',S.routen,v=>{S.routen=v;merk('s',S);linien()},'checkbox'),w('gegangen','Schon gegangen','Gelb hinterlegt, nur für dich sichtbar',S.gegangen!==false,v=>{S.gegangen=v;merk('s',S);window.GEGANGEN?.mal()},'checkbox'),
  el('div',{class:'leg'},[['<path d="M1 7h40" stroke="#c23b1e" stroke-width="3"/>','Markierter Wanderweg'],['<path d="M1 7h40" stroke="#c23b1e" stroke-width="3" stroke-dasharray="7 4.5"/>','Alpiner oder gesicherter Weg, Trittsicherheit nötig (ab T4)'],['<path d="M1 7h40" stroke="currentColor" stroke-width="1.6"/><path d="M3 7h38" stroke="currentColor" stroke-width="9" stroke-dasharray="1.8 5.4"/>','Klettersteig, nichts für Hunde']].map(([s,n])=>{const g=svg(s);g.setAttribute('viewBox','0 0 42 14');return el('div',{},g,n)}),el('p',{class:'hin',textContent:'Die Schwierigkeit ist nur dort eingezeichnet, wo sie in OpenStreetMap, bei swisstopo oder in den Daten aus Trentino und Lombardei steht. Auch ein normal gezeichneter Weg kann schwer sein.'})),
  el('div',{class:'akt'},el('button',{class:'b h',type:'button',textContent:'Ausschnitt drucken',onclick:drucken}),el('button',{class:'b',type:'button',textContent:'Strecke messen',onclick:messAn})),
  ...(stern.length?[el('h3',{textContent:'Gemerkt'}),...stern.map(p=>zeile(p,p.n?ART[p.a].n:'',null,()=>ort(p,true)))]:[]),
  el('h3',{textContent:'Gut zu wissen'}),el('p',{class:'hin'},'Biwaks, Hütten, Wasser und die meisten Wege kommen aus OpenStreetMap, Stand 21. Dezember 2026. Freiwillige tragen sie ein, deshalb fehlt manches oder ist veraltet. In der Schweiz, Liechtenstein, Tirol, Südtirol, Trentino, der Lombardei, Bayern, Schottland, Spanien, Norwegen, Schweden und Finnland füllen amtliche Daten die Lücken. In Schottland sind das die Core Paths, die nicht überall ausgeschildert sind, in Spanien die Caminos Naturales. Ob ein Weg gerade gesperrt ist, zeigt die Karte nicht. Ein Schutzdach auf der Karte heißt nicht, dass du dort schlafen darfst.'),
  el('p',{class:'hin'},'Wenn du einen Weg antippst, holt die Karte die Wege der Gegend live aus OpenStreetMap. Wege, die nur in amtlichen Daten stehen, siehst du, kannst sie aber nicht antippen. Die Abfrage läuft über die freien Server overpass.private.coffee und dresel.systems. Danach funktioniert die Gegend auch ohne Netz.'),
  el('p',{class:'hin'},'Fotos und Texte zu Schutzgebieten kommen von Wikimedia Commons und Wikipedia. Beim Antippen lädt dein Gerät die Fotos direkt von dort, dafür brauchst du Netz.'),
  el('p',{class:'hin'},'Quellen: ',el('a',{href:'https://www.openstreetmap.org/copyright',target:'_blank',rel:'noopener',textContent:'OpenStreetMap'}),' (ODbL), Kartendaten über ',el('a',{href:'https://openfreemap.org',target:'_blank',rel:'noopener',textContent:'OpenFreeMap'}),' (OpenMapTiles), Relief von ',el('a',{href:'https://mapterhorn.com/attribution',target:'_blank',rel:'noopener',textContent:'Mapterhorn'}),', Höhen für Gehzeit und Hangwarnung von Mapzen und Tilezen.'),
  el('p',{class:'hin'},'Amtliche Wege, abgerufen am 26. Dezember 2026, vereinfacht und nur dort übernommen, wo sie in OpenStreetMap fehlen: ',el('a',{href:'https://www.swisstopo.admin.ch/ogd-conditions',target:'_blank',rel:'noopener',textContent:'© swisstopo'}),', ',el('a',{href:'https://data.norge.no/en/datasets/7872ef3d-f9b7-3743-9efe-42fff216133d',target:'_blank',rel:'noopener',textContent:'© Kartverket'}),', ',el('a',{href:'https://geodaten.bayern.de/opengeodata/',target:'_blank',rel:'noopener',textContent:'Bayerische Vermessungsverwaltung'}),', ',el('a',{href:'https://data.tirol.gv.at',target:'_blank',rel:'noopener',textContent:'Datenquelle: Land Tirol - data.tirol.gv.at'}),', ','Autonome Provinz Bozen – Südtirol, Autonome Provinz Trient (beide über ',el('a',{href:'https://www.europaregion.info/en/euregio/projekte/nachhaltigkeit/digiway-geodata-for-safety-in-the-mountains/',target:'_blank',rel:'noopener',textContent:'DIGIWAY'}),'), ',el('a',{href:'https://www.jyu.fi/fi/avoimet-rajapinnat-ja-ladattavat-lipas-aineistot',target:'_blank',rel:'noopener',textContent:'Jyväskylän yliopisto, Lipas Liikuntapaikat.fi'}),', ',el('a',{href:'https://geodata.naturvardsverket.se/nedladdning/friluftsliv/Leder_och_friluftsanordningar_beskrivning_av_oppna_data.pdf',target:'_blank',rel:'noopener',textContent:'Naturvårdsverket'}),', ',el('a',{href:'https://www.cartografia.servizirl.it/rel/',target:'_blank',rel:'noopener',textContent:'Regione Lombardia, Rete Escursionistica Lombarda'}),', ',el('a',{href:'https://data.spatialhub.scot/dataset/core_paths-is',target:'_blank',rel:'noopener',textContent:'Spatial Hub Scotland, Core Paths'}),' (',el('a',{href:'https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/',target:'_blank',rel:'noopener',textContent:'Open Government Licence'}),'), ',el('a',{href:'https://www.mapa.gob.es',target:'_blank',rel:'noopener',textContent:'© Ministerio de Agricultura, Pesca y Alimentación, Caminos Naturales'}),'. Norwegen, Bayern, Tirol, Trentino, Lombardei und Finnland unter ',el('a',{href:'https://creativecommons.org/licenses/by/4.0/deed.de',target:'_blank',rel:'noopener',textContent:'CC BY 4.0'}),'.')));offen='karte';knopf()}
async function drucken(){zu();toast('Druckansicht wird vorbereitet …');try{const d=await map.druckbild(),i=new Image();i.src=d.bild;await i.decode();$('#druck')?.remove();
  const n=d.mpp/.0002646,s=[.1,.2,.5,1,2,5,10,20,50,100,200].filter(k=>k*1000/d.mpp<260).at(-1)||.1,b=el('b');b.style.width=s*1000/d.mpp+'px';
  document.body.append(el('div',{id:'druck'},i,el('p',{},b,km(s)+', Maßstab etwa 1:'+zahl(Number(n.toPrecision(2))),el('small',{textContent:d.quelle}))));$('#toast').classList.remove('an');window.print()}catch{toast('Der Ausdruck hat nicht geklappt. Versuch es noch einmal.')}}
let messen=null;function messAn(){zu();messen={p:[]};$('#mess').hidden=false;$('#tools').hidden=true;document.body.classList.add('misst');messMal();toast('Tippe Punkte auf die Karte.')}
function punkt(l){messen.p.push(l);messMal()}
function messMal(){const p=messen.p,F=p.map(q=>punktF(q.lat,q.lng));if(p.length>1)F.unshift({type:'Feature',properties:{},geometry:{type:'LineString',coordinates:p.map(q=>[q.lng,q.lat])}});map.setz('mess',F);let d=0;for(let i=1;i<p.length;i++)d+=map.distance(p[i-1],p[i]);$('#messT').textContent=km(d/1000)}
$('#messU').onclick=()=>{messen.p.pop();messMal()};$('#messX').onclick=()=>{messen=null;map.setz('mess',[]);$('#mess').hidden=true;$('#tools').hidden=false};
// Tippen: erst Orte und Routen, sonst der Weg darunter. Kurz warten, damit doppeltes Tippen nur zoomt
let tippT;map.on('zoomstart',()=>clearTimeout(tippT)).on('dblclick',()=>clearTimeout(tippT));
map.on('click',e=>{const l=e.latlng;if(messen)return punkt(l);clearTimeout(tippT);if(typeof PLAN!=='undefined'&&PLAN.klick(e))return;const zuerst=!$('#hits').hidden;$('#hits').hidden=true;$('#q').blur();const t=map.treffer(e.point);
 if(t?.l==='or'){const o=SHOW.get(t.id);if(o)ort(o.p);return}
 if(t?.l==='ge')return window.park?.(t.id);
 if(t?.l==='gg')return GEGANGEN.zeig(t.id);
 if(t){const r=R.find(r=>r.id===t.id);if(r)return route(r)}
 if(!zuerst&&map.getZoom()<13&&map.getZoom()>=7&&window.parkBei?.(e.point))return;
 if(!zuerst&&map.getZoom()>=13)tippT=setTimeout(()=>weg(l.lat,l.lng,{weit:Math.max(60,34*156543*Math.cos(l.lat*Math.PI/180)/2**map.getZoom())}),280)});

/* ---------- Suche ---------- */
const glatt=s=>(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ß/g,'ss').replace(/ø/g,'o').replace(/ł/g,'l').replace(/đ/g,'d').trim();
let NX=null,sT;const treffer=(b,s,fn)=>el('button',{class:'hit',type:'button',onclick:()=>{$('#hits').hidden=true;$('#q').blur();fn()}},el('b',{textContent:b}),el('small',{textContent:s}));
function such(){const q=$('#q').value.trim(),g=glatt(q),h=$('#hits');if(g.length<2){h.hidden=true;return}NX??=(M||[]).filter(p=>p.n).map(p=>[glatt(p.n),p]);const c=map.getCenter();
 const o=R.filter(r=>glatt(r.n+' '+r.g).includes(g)).slice(0,4).map(r=>treffer(r.n,'Route, '+r.g,()=>route(r)));
 const p=NX.filter(n=>n[0].includes(g)).map(n=>[n[1],(n[0].startsWith(g)?0:500)+D(n[1],{y:c.lat,x:c.lng})/4]).sort((a,b)=>a[1]-b[1]).slice(0,6).map(([p])=>treffer(p.n,ART[p.a].n+', '+km(D(p,{y:c.lat,x:c.lng}))+' von hier',()=>ort(p,true)));
 h.replaceChildren(...o,...(window.parkSuche?.(g,c)||[]),...p,treffer('„'+q+'“ als Ort suchen','Städte, Dörfer, Berge und Seen',()=>orteSuche(q)));h.hidden=false}
async function orteSuche(q){const h=$('#hits');h.hidden=false;h.replaceChildren(el('p',{class:'hit',textContent:'Sucht …'}));try{const b=map.getBounds(),r=await hol('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&accept-language=de&viewbox='+[b.getWest(),b.getNorth(),b.getEast(),b.getSouth()].map(v=>v.toFixed(3)).join(',')+'&q='+encodeURIComponent(q));
  if(r.length===1){h.hidden=true;return ziel(r[0])}h.replaceChildren(...(r.length?r.map(o=>treffer(o.name||o.display_name.split(',')[0],o.display_name.split(', ').slice(1).join(', '),()=>ziel(o))):[el('p',{class:'hit',textContent:'Nichts gefunden. Probier eine andere Schreibweise.'})]))}catch{h.replaceChildren(el('p',{class:'hit',textContent:'Die Ortssuche ist gerade nicht erreichbar.'}))}}
let zielM;function ziel(o){const b=o.boundingbox?.map(Number);zielM?.remove();zielM=map.marke(el('div',{class:'rp',title:o.name||''}),+o.lat,+o.lon);b?map.fitBounds([[b[0],b[2]],[b[1],b[3]]],{maxZoom:14}):map.setView([+o.lat,+o.lon],13)}
$('#q').oninput=()=>{clearTimeout(sT);sT=setTimeout(such,140)};$('#q').onfocus=such;$('#sform').onsubmit=e=>{e.preventDefault();clearTimeout(sT);const q=$('#q').value.trim();$('#q').blur();if(q)orteSuche(q)};

/* ---------- Knöpfe ---------- */
for(const[k,n,a]of LAG){const b=el('button',{class:'chip',type:'button','aria-pressed':S.an[k],onclick:()=>{S.an[k]=!S.an[k];b.setAttribute('aria-pressed',S.an[k]);merk('s',S);orte();if(S.an[k]&&map.getZoom()<AB[a[0]])toast('Das siehst du, sobald du näher heranzoomst.')}},el('i',{},svg(ART[a[0]].i)),n);b.style.setProperty('--c',`var(${ART[a[0]].c})`);$('#chips').append(b)}
$('#bRouten').onclick=()=>offen==='routen'?zu():routenListe();$('#bKarte').onclick=()=>offen==='karte'?zu():kartenBlatt();$('#bWege').onclick=()=>offen==='wege'?zu():wegListe();$('#zin').onclick=()=>map.zoomIn();$('#zout').onclick=()=>map.zoomOut();
let ich=null,ichM,wache=null,nachOrt=null,hinOrt=false;
function standort(){const G=navigator.geolocation,weg=()=>ich?0:toast('Kein Standort. Erlaube ihn in den Einstellungen des Browsers.');if(!G)return weg();toast('Sucht deinen Standort …');if(wache!=null)G.clearWatch(wache);
 wache=G.watchPosition(p=>{const{latitude:lat,longitude:lng}=p.coords;$('#toast').classList.remove('an');ich={lat,lng};ichM?ichM.setLngLat([lng,lat]):ichM=map.marke(el('div',{class:'ich',title:'Dein Standort'}),lat,lng);if(hinOrt){hinOrt=false;map.setView(ich,Math.max(map.getZoom(),14))}const f=nachOrt;nachOrt=null;f?.()},weg,{enableHighAccuracy:true,timeout:20000,maximumAge:5000})}
$('#bOrt').onclick=()=>{hinOrt=true;if(ich){hinOrt=false;map.setView(ich,Math.max(map.getZoom(),14))}standort()};
$('#bDrei').onclick=()=>{const an=!map.istDrei();map.drei(an);$('#bDrei').classList.toggle('an',an);$('#bDrei').setAttribute('aria-pressed',an);if(an&&!lies('drei',0)){merk('drei',1);toast(matchMedia('(pointer:coarse)').matches?'Mit zwei Fingern drehen und kippen.':'Mit der rechten Maustaste drehen und kippen.')}};

/* ---------- Adresse und Start ---------- */
let bereit=false;const adr=()=>{if(!bereit)return;const c=map.getCenter();history.replaceState(null,'',`#${+map.getZoom().toFixed(1)}/${c.lat.toFixed(4)}/${c.lng.toFixed(4)}${akt&&akt!=='gpx'?'/'+akt:''}`)};
map.on('moveend',()=>{const c=map.getCenter();merk('v',[c.lat,c.lng,map.getZoom()]);adr();orte();naeher()});let zAlt=0;map.on('zoom',()=>{const z=Math.round(map.getZoom());if(z!==zAlt){zAlt=z;orte()}});
function start(){zugangAus();if(location.hash.startsWith('#plan=')){bereit=true;return}const h=decodeURIComponent(location.hash.slice(1)).split('/'),v=lies('v',[47,10.5,5]);const r=R.find(r=>r.id===(h[3]||h[0]));isFinite(h[1])&&h[1]!==''&&h.length>2?map.setView([+h[1],+h[2]],+h[0]):map.setView([v[0],v[1]],v[2]);bereit=true;if(h[3]==='weg')return()=>wegListe();return r&&(()=>route(r,h.length>3))}
addEventListener('hashchange',()=>start()?.());
ebenen();
hol('data/routen.json').then(d=>{R=d;const f=start();linien();naeher();f?.()},()=>{start();toast('Die Routen konnten nicht geladen werden.')});
hol('data/m.json').then(d=>{M=entp(d,'m');orte()},()=>toast('Biwaks und Hütten konnten nicht geladen werden. Lade die Seite neu.'));
if('serviceWorker'in navigator&&isSecureContext)navigator.serviceWorker.register('sw.js').catch(()=>{});
