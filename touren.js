'use strict';
/* Eigene Touren: liegen in diesem Browser (IndexedDB). Mit persönlichem Zugang werden sie zusätzlich online gespeichert und auf allen Geräten abgeglichen.
   Tour: {id, n, st: plan|gegangen|wunsch, d, d2, p:[{y,x,n,e}], a:[{m: fuss|zug|auto|boot|luft, l:[[lat,lng,höhe?]], km, up, dn, u}]}, a hat einen Eintrag weniger als p.
   window.TOUREN: alle, hol, leg, weg, laden, sichern. Nach jeder Änderung feuert das Ereignis "touren". */
{const kiste=(db,name,key)=>{let d;const auf=()=>d??=new Promise((r,f)=>{const q=indexedDB.open(db,1);q.onupgradeneeded=()=>q.result.createObjectStore(name,{keyPath:key});q.onsuccess=()=>r(q.result);q.onerror=()=>f(q.error)}),
  tu=async(m,f)=>{const t=(await auf()).transaction(name,m),q=f(t.objectStore(name));return new Promise((r,x)=>{t.oncomplete=()=>r(q?.result);t.onerror=t.onabort=()=>x(t.error)})};
  return{alle:()=>tu('readonly',s=>s.getAll()),hol:id=>tu('readonly',s=>s.get(id)),leg:g=>tu('readwrite',s=>s.put(g)),weg:id=>tu('readwrite',s=>s.delete(id)),
   // Lesen und Ersetzen in einem Zug: f bekommt den jetzigen Eintrag und gibt den neuen zurück, null zum Löschen, undefined für keine Änderung
   async aender(id,f){let neu;await tu('readwrite',s=>{const q=s.get(id);q.onsuccess=()=>{neu=f(q.result);if(neu===null)s.delete(id);else if(neu)s.put(neu)}});return neu!==undefined}}};
const lager=kiste('wanderkarte','touren','id'),stand=kiste('wanderkarte-abgleich','stand','k');let ohneLager=false;
const neuId=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
// Text mit fester Reihenfolge der Felder, zum Vergleichen. kern lässt weg, was der Planer von allein nachträgt (Höhen, Schwierigkeit)
const stabil=v=>JSON.stringify(v,(_,o)=>o&&typeof o==='object'&&!Array.isArray(o)?Object.fromEntries(Object.keys(o).sort().map(k=>[k,o[k]])):o);
const kern=g=>stabil({n:g.n,st:g.st,d:g.d||'',d2:g.d2||'',p:g.p,a:g.a.map(({m,h,u,v,l,luft})=>({m,h,u,v,l,luft}))});
let T=[];const ordne=()=>T.sort((a,b)=>(b.d||'').localeCompare(a.d||'')||a.n.localeCompare(b.n,'de')),geg=()=>T.filter(g=>g.st==='gegangen');
const melde=()=>{ordne();mal();dispatchEvent(new Event('touren'))},weglos=a=>a.m==='luft',summe=(g,k)=>g.a.reduce((s,a)=>s+(weglos(a)?0:a[k]||0),0),ungenau=g=>g.a.some(a=>a.u),VERK={zug:'mit dem Zug',auto:'mit dem Auto',boot:'mit dem Boot'};
const mal=()=>map.setz('gegangen',S.gegangen===false?[]:geg().flatMap(g=>g.a.filter(a=>a.l?.length>1).map(a=>strich([a.l],{id:g.id,m:a.m,da:a.u||weglos(a)?1:0}))));
const wann=g=>{if(!g.d)return'';if(g.d.length<8)return g.d.length<5?g.d:new Date(g.d+'-15T12:00').toLocaleDateString('de-DE',{month:'long',year:'numeric'});const f=(d,o)=>new Date(d+'T12:00').toLocaleDateString('de-DE',o),m={month:'long',year:'numeric'};return!g.d2||g.d2===g.d?f(g.d,{day:'numeric',...m}):f(g.d,m)===f(g.d2,m)?f(g.d,{day:'numeric'})+'. bis '+f(g.d2,{day:'numeric',...m}):f(g.d,m)+' bis '+f(g.d2,m)};
const ungef='Der Verlauf ist ungefähr, deshalb ist die Linie gepunktet.';

/* Ausdünnen nach Douglas und Peucker: Punkte weg, die weniger als 6 m von der Linie abweichen */
function duenn(P,tol=6){if(P.length<3)return P;const k=mx(P[0][0]),X=P.map(p=>[p[0]*MY,p[1]*k]),an=new Uint8Array(P.length);an[0]=an[P.length-1]=1;const st=[[0,P.length-1]];
 while(st.length){const[a,b]=st.pop(),A=X[a],B=X[b],dy=B[0]-A[0],dx=B[1]-A[1],l=dy*dy+dx*dx;let m=tol*tol,w=-1;for(let i=a+1;i<b;i++){const t=l?Math.max(0,Math.min(1,((X[i][0]-A[0])*dy+(X[i][1]-A[1])*dx)/l)):0,d=(X[i][0]-A[0]-t*dy)**2+(X[i][1]-A[1]-t*dx)**2;if(d>m){m=d;w=i}}if(w>0){an[w]=1;st.push([a,w],[w,b])}}
 return P.filter((_,i)=>an[i])}
/* Länge ohne Zittern bei Pausen, Anstieg erst ab 8 m Unterschied */
function masse(seg){let k=0,h=0,mit=0;for(const s of seg){let a=s[0],e=null;for(const p of s){const d=map.distance(a,p);if(d>=12||p===s.at(-1)){k+=d;a=p}if(p[2]!=null){mit++;if(e==null)e=p[2];else if(p[2]-e>=8){h+=p[2]-e;e=p[2]}else if(p[2]<e)e=p[2]}}}return{k:k/1000,h:mit>9?Math.round(h):0}}
const zurueckM=s=>masse([[...s].reverse()]).h;

/* Lesen: GPX, TCX, KML und GeoJSON */
const zahlOk=p=>isFinite(p[0])&&isFinite(p[1])&&Math.abs(p[0])<=90&&Math.abs(p[1])<=180&&(p[0]||p[1]),hoch=v=>{const e=parseFloat(v);return isFinite(e)?Math.round(e):null};
function gelesen(text,datei){const R=[],titel=datei.replace(/\.[a-z]+$/i,'').replace(/[_-]+/g,' ').trim(),tag=(e,n)=>[...e.getElementsByTagNameNS('*',n)],t1=(e,n)=>[...e.children].find(c=>c.localName===n)?.textContent.trim();
 const dazu=(n,seg,zeit,typ)=>{seg=seg.map(s=>s.filter(zahlOk)).filter(s=>s.length>1);if(!seg.length)return;const Z=zeit.filter(z=>/^\d{4}-\d\d-\d\d/.test(z||'')).map(z=>z.slice(0,10)).filter(z=>z>'1990').sort();R.push({n:(n||titel||'Tour').slice(0,80),seg,d:Z[0]||'',d2:Z.at(-1)||'',u:/ungef/i.test(typ||'')})};
 if(/^\s*[{[]/.test(text)){const F=[];const geh=o=>{if(!o)return;if(o.features)o.features.forEach(geh);else if(o.type==='Feature')F.push(o);else if(o.coordinates)F.push({geometry:o,properties:{}})};const J=JSON.parse(text);if(J.wanderkarte&&Array.isArray(J.touren))return J.touren.filter(g=>typeof g?.id==='string'&&typeof g.n==='string'&&Array.isArray(g.p)&&Array.isArray(g.a)&&g.a.length===g.p.length-1&&g.a.every(a=>Array.isArray(a.l)&&a.l.every(zahlOk))).map(roh=>({roh}));geh(J);
  for(const f of F){const g=f.geometry,L=g?.type==='LineString'?[g.coordinates]:g?.type==='MultiLineString'?g.coordinates:[];dazu(f.properties?.name,L.map(s=>s.map(p=>[p[1],p[0],hoch(p[2])])),[f.properties?.time],f.properties?.type)}return R}
 const x=new DOMParser().parseFromString(text,'text/xml');if(x.querySelector('parsererror'))throw Error('kaputt');
 const pk=p=>[+p.getAttribute('lat'),+p.getAttribute('lon'),hoch(t1(p,'ele'))];
 for(const t of tag(x,'trk')){const P=tag(t,'trkpt');dazu(t1(t,'name'),tag(t,'trkseg').map(s=>tag(s,'trkpt').map(pk)),P.length?[t1(P[0],'time'),t1(P.at(-1),'time')]:[],t1(t,'type'))}
 if(!R.length)for(const t of tag(x,'rte'))dazu(t1(t,'name'),[tag(t,'rtept').map(pk)],[],t1(t,'type'));
 if(!R.length)for(const a of tag(x,'Activity')){const Z=tag(a,'Time').map(z=>z.textContent);dazu('',tag(a,'Track').map(s=>tag(s,'Trackpoint').map(p=>[parseFloat(tag(p,'LatitudeDegrees')[0]?.textContent),parseFloat(tag(p,'LongitudeDegrees')[0]?.textContent),hoch(tag(p,'AltitudeMeters')[0]?.textContent)])),[Z[0],Z.at(-1)])}
 if(!R.length)for(const p of tag(x,'Placemark')){const L=tag(p,'LineString').map(l=>(tag(l,'coordinates')[0]?.textContent||'').trim().split(/\s+/).map(c=>{const q=c.split(',');return[parseFloat(q[1]),parseFloat(q[0]),hoch(q[2])]})),W=tag(p,'when').map(w=>w.textContent),G=tag(p,'coord').map(c=>{const q=c.textContent.trim().split(/\s+/);return[+q[1],+q[0],hoch(q[2])]});dazu(t1(p,'name'),G.length?[G]:L,[W[0],W.at(-1)])}
 return R}
/* Aus GPX-Teilen eine Tour bauen. Lücken über 150 m werden zu Abschnitten ohne Weg */
function tour(r,id){const p=[],a=[];r.seg.forEach((s,i)=>{const l=duenn(s).map(q=>q[2]==null?[+q[0].toFixed(5),+q[1].toFixed(5)]:[+q[0].toFixed(5),+q[1].toFixed(5),q[2]]),m=masse([s]),A={y:l[0][0],x:l[0][1]},E={y:l.at(-1)[0],x:l.at(-1)[1]};
  if(!p.length)p.push(A);else{const v=p.at(-1),d=map.distance([v.y,v.x],[A.y,A.x]);if(d>150){a.push({m:'luft',l:[[v.y,v.x],[A.y,A.x]],km:d/1000,up:0,dn:0});p.push(A)}}
  const M=r.m?.[i]||'fuss';a.push({m:M,l,km:m.k,up:m.h,dn:zurueckM(s),...(r.u?{u:true}:{})});p.push(E)});
 return{id,n:r.n,st:r.st||'gegangen',d:r.d,d2:r.d2,p,a}}
const kenn=(g,seg)=>{const a=seg[0][0],e=seg.at(-1).at(-1);return'g'+[g.n.toLowerCase(),g.d,a[0].toFixed(3),a[1].toFixed(3),e[0].toFixed(3),e[1].toFixed(3)].join('|')};
async function laden(D){let neu=[],alt=0,mies=[],voll=false;for(const f of D){try{const R=gelesen(await f.text(),f.name);if(!R.length)throw 0;
   for(const r of R){const g=r.roh||tour(r,kenn(r,r.seg)),da=T.find(t=>t.id===g.id);
    if(da&&stabil(da)===stabil(g)||da&&!r.roh){alt++;continue}if(da&&an()&&kern(da)!==kern(g)){g.id=neuId();g.n=g.n.slice(0,66)+' (aus Datei)'}neu.push(g);try{await schreib(g)}catch{voll=true}}}catch{mies.push(f.name)}}
 if(neu.length){S.gegangen=true;merk('s',S);melde();try{navigator.storage?.persist?.()}catch{}zu();map.fitBounds(umfang(neu.flatMap(g=>g.a.flatMap(a=>a.l))),rand());routenListe()}
 const s=[neu.length?(neu.length===1?'1 Tour ist auf der Karte.':neu.length+' Touren sind auf der Karte.'):'',alt?(alt===1?'1 war schon da.':alt+' waren schon da.'):'',mies.length?'Kein Weg gefunden in: '+mies.slice(0,3).join(', ')+(mies.length>3?' und '+(mies.length-3)+' weiteren':''):'',voll?'Dieses Gerät lässt kein Speichern zu, nach dem Schließen sind sie weg.':''].filter(Boolean).join(' ');if(s)toast(s)}
const ein=el('input',{type:'file',multiple:true,hidden:true,id:'ggDatei',onchange:()=>{const D=[...ein.files];ein.value='';laden(D)}});document.body.append(ein);
addEventListener('dragover',e=>{if([...e.dataTransfer?.types||[]].includes('Files'))e.preventDefault()});addEventListener('drop',e=>{const D=[...e.dataTransfer?.files||[]];if(D.length){e.preventDefault();laden(D)}});

/* Eine Datei mit allen Touren, zum Übertragen auf ein anderes Gerät und als Sicherung */
async function sichern(){const t=JSON.stringify({wanderkarte:1,touren:T});
 const n='meine-touren.json',f=new File([t],n,{type:'application/json'});
 if(/iPhone|iPad|Android/.test(navigator.userAgent)&&navigator.canShare?.({files:[f]})){try{await navigator.share({files:[f]});return}catch(e){if(e.name==='AbortError')return}}
 const u=URL.createObjectURL(f),a=el('a',{href:u,download:n});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),9e3);toast('Gespeichert: '+n)}

/* Wann war die Tour? Jahr genügt, Monat und Tag nur wenn bekannt. Ergebnis: '', 2018, 2018-08 oder 2018-08-14 */
function datumFeld(d,fertig){let[J='',M='',G='']=(d||'').split('-');const wahl=(n,leer,L)=>{const s=el('select',{'aria-label':n},el('option',{value:'',textContent:leer}),L.map(([v,t])=>el('option',{value:v,textContent:t})));return s},zz=n=>String(n).padStart(2,'0');
 const j=el('input',{type:'text',inputMode:'numeric',maxLength:4,placeholder:'Jahr',value:J,'aria-label':'Jahr'}),m=wahl('Monat','Monat offen',Array.from({length:12},(_,i)=>[zz(i+1),new Date(2020,i,15).toLocaleDateString('de-DE',{month:'long'})])),t=wahl('Tag','Tag offen',Array.from({length:31},(_,i)=>[zz(i+1),i+1+'.']));
 const zeig=()=>{j.value=J;m.value=M;t.value=G;m.hidden=!J;t.hidden=!M};
 const neu=()=>{const y=j.value.trim(),mm=y?m.value:'',tt=mm?t.value:'';if(y&&(!/^\d{4}$/.test(y)||+y<1930||+y>new Date().getFullYear())){toast('Bitte das Jahr mit vier Ziffern eingeben, zum Beispiel 2018.');return zeig()}
  if(tt&&+tt>new Date(+y,+mm,0).getDate()){toast('Diesen Tag gibt es in dem Monat nicht.');return zeig()}[J,M,G]=[y,mm,tt];zeig();fertig([y,mm,tt].filter(Boolean).join('-'))};
 for(const e of[j,m,t])e.addEventListener('change',neu);zeig();return el('div',{class:'wann'},el('span',{textContent:'Gegangen'}),j,m,t)}
function zeigTour(id){const g=T.find(g=>g.id===id);if(!g)return;
 const f=el('input',{type:'text',value:g.n,maxLength:80,'aria-label':'Name der Tour'}),um=el('form',{class:'ggN',hidden:true,onsubmit:async e=>{e.preventDefault();const n=f.value.trim();if(!n)return;try{await TOUREN.leg({...TOUREN.hol(id)||g,n})}catch{toast('Der Name konnte nicht gespeichert werden.')}zeigTour(id)}},f,el('button',{class:'b h',type:'submit',textContent:'Speichern'}));
 const knopfN=el('button',{class:'b',type:'button',textContent:'Umbenennen',onclick:()=>{um.hidden=false;f.focus();f.select()}}),bearb=window.PLANER?.oeffne?el('button',{class:'b',type:'button',textContent:'Bearbeiten',onclick:()=>PLANER.oeffne(id)}):null;
 const zu2=Object.entries(VERK).map(([m,t])=>{const k=g.a.filter(a=>a.m===m).reduce((s,a)=>s+a.km,0);return k?km(k)+' '+t:null}),fuss=g.a.filter(a=>a.m==='fuss').reduce((s,a)=>s+a.km,0),up=summe(g,'up');
 gpxZeig({n:g.n,s:g.a.filter(a=>!weglos(a)).map(a=>a.l),u:g.a.every(a=>a.u||weglos(a))},{sub:'Schon gegangen',zeile:[wann(g),km(fuss)+(zu2.some(Boolean)?' zu Fuß':''),...zu2,up?zahl(Math.round(up))+' m bergauf':null].filter(Boolean),hin:(ungenau(g)?ungef+' ':'')+(an()?'Diese Tour ist online gespeichert, nur mit deinem Zugang sichtbar.':'Diese Tour liegt nur auf diesem Gerät.'),extra:el('div',{},datumFeld(g.d,async d=>{try{await TOUREN.leg({...TOUREN.hol(id)||g,d,d2:d});toast(d?'Gespeichert.':'Datum entfernt.')}catch{toast('Das Datum konnte nicht gespeichert werden.')}zeigTour(id)}),el('div',{class:'akt'},bearb,knopfN),um),wegT:'Tour entfernen',
  weg:async()=>{try{await TOUREN.weg(id)}catch{}zu();routenListe();const zurueck=el('button',{type:'button',textContent:'Rückgängig',onclick:async()=>{await TOUREN.leg(g).catch(()=>{});$('#toast').classList.remove('an');routenListe()}});toast('Entfernt: '+g.n+' ');$('#toast').append(zurueck)}})}

function liste(){const L=geg(),fu=g=>g.a.reduce((s,a)=>s+(a.m==='fuss'?a.km:0),0),s=L.reduce((a,g)=>a+fu(g),0);return el('div',{},el('h3',{textContent:'Schon gegangen'}),
  L.length?[el('p',{class:'hin',textContent:`${L.length===1?'1 Tour':L.length+' Touren'}, zusammen ${km(s)} zu Fuß`}),...L.map(g=>el('button',{class:'li',type:'button',onclick:()=>zeigTour(g.id)},el('span',{hidden:true}),el('span',{},el('b',{textContent:g.n}),el('small',{textContent:[wann(g),ungenau(g)?'ungefährer Verlauf':''].filter(Boolean).join(', ')})),el('em',{textContent:km(fu(g))})))]:el('p',{class:'hin',textContent:'Lade GPX-Dateien deiner Touren, auch mehrere auf einmal, oder bau sie unter „Planen“ nach und wähle „Gegangen“. Niemand sonst sieht sie.'}),
  el('div',{class:'akt'},el('button',{class:'b'+(L.length?'':' h'),type:'button',textContent:'Touren laden',onclick:()=>ein.click()}),T.length?el('button',{class:'b',type:'button',textContent:'Alle als Datei sichern',onclick:sichern}):null),
  onlineTeil())}
/* Online-Abgleich über /api/touren (netlify/functions/touren-api.mjs), nur mit persönlichem Zugang.
   Je Tour merkt sich "stand" den zuletzt gemeinsamen Inhalt: {k: SHA-256 der id, id, e: Stand am Server, b: Inhalt als Text oder null, weg: hier gelöscht}.
   Damit ist klar, welche Seite geändert hat. Haben beide geändert, bleiben beide Fassungen. */
const an=()=>/(?:^|; )wkz=1/.test(document.cookie),schreibt=new Map(),imPlan=id=>typeof PLAN!=='undefined'&&PLAN.an()&&PLAN.T()?.id===id,gesperrt=id=>schreibt.has(id)||imPlan(id);
const kurz=async id=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(id)))].map(b=>b.toString(16).padStart(2,'0')).join('');
const merkT=(id,g)=>{T=T.filter(t=>t.id!==id);if(g)T.push(g)};
async function waehrend(id,f){schreibt.set(id,(schreibt.get(id)||0)+1);try{return await f()}finally{const n=schreibt.get(id)-1;n?schreibt.set(id,n):schreibt.delete(id);gleich()}}
// Löschvermerk zuerst entfernen bzw. setzen, dann die Tour selbst
const schreib=g=>{merkT(g.id,g);return waehrend(g.id,async()=>{try{const k=await kurz(g.id);await stand.aender(k,s=>s?.weg?{...s,weg:false}:undefined)}catch{}await lager.leg(g)})};
const loesch=id=>{merkT(id);return waehrend(id,async()=>{try{const k=await kurz(id);await stand.aender(k,s=>({...s,k,id,weg:true}))}catch{}await lager.weg(id)})};
let gT,laeuft=false,nochmal=false,lage='',wann2=null,meldung='';
const gleich=(ms=1500)=>{if(!an()||ohneLager)return;clearTimeout(gT);gT=setTimeout(runden,ms)};
class Netz extends Error{}
async function api(pfad,o={}){let r;const c=new AbortController(),t=setTimeout(()=>c.abort(),25000);try{r=await fetch('/api/'+pfad,{...o,cache:'no-store',signal:c.signal,headers:{'x-wk':'1',...o.headers}});
  if(r.status===401&&pfad!=='zugang'){document.cookie='wkz=; Path=/; Max-Age=0; Secure; SameSite=Strict';throw Error('zugang')}
  if([200,401,404,409].includes(r.status)&&/json/.test(r.headers.get('content-type')||''))return{s:r.status,e:r.headers.get('x-stand'),d:await r.json()};if(r.status===204)return{s:204}}
 catch(e){if(e.message==='zugang')throw e;throw new Netz(e.message)}finally{clearTimeout(t)}throw r.status===413?Error('groesse'):new Netz('Status '+r.status)}
const holF=async k=>{const r=await api('touren/'+k);return r.s===200?{e:r.e,...r.d}:null};
async function schick(k,id,g,b,e){const t=JSON.stringify(g?{tour:g}:{weg:true}),r=await api('touren/'+k,{method:'PUT',body:t,keepalive:t.length<5e4,headers:{'content-type':'application/json','x-stand':e||'neu'}});
 if(r.s===200){await stand.aender(k,s=>({...s,k,id,e:r.e,b,...(g?{}:{weg:false})}));return}
 // Stand am Server ist inzwischen ein anderer: in der nächsten Runde neu vergleichen
 if(!await holF(k))await stand.aender(k,s=>s?{...s,e:null,b:null}:undefined);nochmal=true}
// Fassung vom Server übernehmen, aber nur wenn hier noch genau der verglichene Inhalt liegt
async function nimm(k,id,vorher,f){if(gesperrt(id))return false;const ok=await lager.aender(id,j=>(j?stabil(j):null)===vorher?f.tour||null:undefined);if(!ok){nochmal=true;return false}
 merkT(id,f.tour);neuDa=true;if(!imPlan(id))await stand.aender(k,s=>({...s,k,id,e:f.e,b:f.tour?stabil(f.tour):null,weg:false}));return true}
let neuDa=false;
const geraet=()=>/iPhone/.test(navigator.userAgent)?'vom iPhone':/iPad/.test(navigator.userAgent)?'vom iPad':/Macintosh/.test(navigator.userAgent)?'vom Mac':'von diesem Gerät';
async function einzeln(k,id,fe){const s=await stand.hol(k)||{k};id??=s.id;if(id&&gesperrt(id))return;const g=id?await lager.hol(id):null;
 if(s.weg){if(g)return;if(!fe&&!s.e)return stand.weg(k);let e=s.e;
  if(fe&&fe!==s.e){const f=await holF(k);if(!f)return stand.weg(k);if(f.weg)return stand.leg({k,id,e:f.e,b:null});if(!s.b||kern(f.tour)!==kern(JSON.parse(s.b))){if(await nimm(k,id,null,f))meldung=`„${f.tour.n}“ wurde auf einem anderen Gerät geändert und bleibt deshalb erhalten.`;return}e=f.e}
  return schick(k,id,null,null,e)}
 if(!g){if(!fe||fe===s.e&&s.b===null)return;const f=await holF(k);if(!f)return;if(f.weg)return stand.leg({k,id,e:f.e,b:null});await nimm(k,f.tour.id,null,f);return}
 const L=stabil(g);
 if(s.e&&(!fe||fe===s.e))return L===s.b?undefined:schick(k,id,g,L,s.e);
 if(!fe)return schick(k,id,g,L,null);
 const f=await holF(k);if(!f){nochmal=true;return}const B=s.b?kern(JSON.parse(s.b)):null,kl=kern(g);
 if(f.weg)return kl===B?nimm(k,id,L,f):schick(k,id,g,L,f.e);
 const F=stabil(f.tour),kf=kern(f.tour);if(F===L)return stand.aender(k,s=>({...s,k,id,e:f.e,b:F}));
 if(kl===kf||kl===B)return nimm(k,id,L,f);if(kf===B)return schick(k,id,g,L,f.e);
 // Beide Seiten geändert: die hiesige Fassung wird eine eigene Tour
 const z={...g,id:neuId(),n:g.n.slice(0,56)+` (Fassung ${geraet()})`};await lager.leg(z);if(await nimm(k,id,L,f)){merkT(z.id,z);nochmal=true;meldung=`„${g.n}“ war auf zwei Geräten geändert. Beide Fassungen sind noch da.`}else await lager.weg(z.id)}
async function runde(){nochmal=false;const r=await api('touren');if(r.s!==200)throw new Netz('Liste');const fern=new Map(r.d.touren),K=new Map([...fern.keys()].map(k=>[k,undefined]));
 for(const s of await stand.alle())if(s.weg||K.has(s.k))K.set(s.k,s.id);
 // Stand aus dem Speicher lesen, falls die App in zwei Tabs offen ist
 const D=await lager.alle();if(!schreibt.size){const vor=stabil([...T].sort((a,b)=>a.id<b.id?-1:1));if(stabil([...D].sort((a,b)=>a.id<b.id?-1:1))!==vor){T=D;neuDa=true}}
 for(const g of D)K.set(await kurz(g.id),g.id);let zuGross=0;
 for(const[k,id]of K)try{await einzeln(k,id,fern.get(k))}catch(e){if(e.message!=='groesse')throw e;zuGross++}
 return zuGross}
async function runden(){if(laeuft){nochmal=true;return}laeuft=true;const tun=async()=>{let n=0,z;do z=await runde();while(nochmal&&++n<4);return z};
 try{const z=navigator.locks?await navigator.locks.request('touren-abgleich',tun):await tun();lage=z?'gross':'gut';wann2=new Date()}catch(e){lage=e.message==='zugang'?'zugang':e instanceof Netz?'netz':'fehler';if(lage==='fehler')console.error(e)}
 laeuft=false;if(neuDa){neuDa=false;melde();if(offen==='routen')routenListe()}if(meldung){toast(meldung);meldung=''}zeigLage();if(nochmal){nochmal=false;gleich(lage==='gut'?1500:30000)}}
const LAGE=()=>!an()?(lage==='zugang'?'Dein Zugang gilt hier nicht mehr. Öffne deinen persönlichen Link noch einmal.':'Deine Touren liegen nur auf diesem Gerät. Mit deinem persönlichen Link werden sie online gespeichert und sind auf Mac und iPhone gleich.')
 :ohneLager?'Dieser Browser lässt kein Speichern zu, deshalb geht auch der Abgleich nicht.':lage==='gut'?`Online gespeichert, zuletzt um ${wann2.toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'})}. Nur mit deinem Zugang sichtbar.`
 :lage==='gross'?'Online gespeichert, bis auf eine Tour, die zu groß ist. Sie bleibt auf diesem Gerät.':lage==='netz'?'Gerade keine Verbindung zum Online-Speicher. Alles ist auf diesem Gerät gesichert und wird nachgeholt.':lage==='fehler'?'Der Abgleich hat nicht geklappt. Alles ist auf diesem Gerät gesichert.':'Wird abgeglichen …';
const zeigLage=()=>{const e=document.querySelector('#onlT');if(e)e.replaceWith(onlineTeil())};
async function verbinde(text){const m=String(text).match(/zugang=([\w-]+)/)||String(text).trim().match(/^([\w-]{32,})$/);if(!m)return toast('Das ist kein Zugangslink.');
 try{const r=await api('zugang',{method:'POST',body:JSON.stringify({schluessel:m[1]}),headers:{'content-type':'application/json'}});if(r.s!==200)return toast('Dieser Zugang gilt nicht.');if(!an())return toast('Der Browser lässt keine Cookies zu, ohne sie geht der Zugang nicht.');
  lage='';zeigLage();await runden();toast(lage==='gut'?(T.length?(T.length===1?'Verbunden. 1 Tour ist online gespeichert.':`Verbunden. ${T.length} Touren sind online gespeichert.`):'Verbunden. Neue Touren werden online gespeichert.'):'Verbunden, aber der Abgleich klappt gerade nicht. Er wird nachgeholt.')}
 catch{toast('Keine Verbindung. Öffne deinen Link noch einmal, wenn du Netz hast.')}}
function onlineTeil(){const f=el('input',{type:'text',placeholder:'Persönlichen Link einfügen','aria-label':'Persönlichen Link einfügen',autocomplete:'off',autocapitalize:'off',spellcheck:false}),zf=el('form',{class:'ggN',hidden:true,onsubmit:e=>{e.preventDefault();verbinde(f.value)}},f,el('button',{class:'b h',type:'submit',textContent:'Verbinden'}));
 return el('div',{class:'onl',id:'onlT'},el('p',{class:'hin',role:'status',textContent:LAGE()}),el('div',{class:'akt'},an()?[lage&&lage!=='gut'?el('button',{class:'b',type:'button',textContent:'Jetzt abgleichen',onclick:()=>gleich(0)}):null,el('button',{class:'b',type:'button',textContent:'Gerät abmelden',onclick:async()=>{try{await api('zugang',{method:'DELETE'});lage='';toast('Abgemeldet. Die Touren bleiben auf diesem Gerät.')}catch{toast('Abmelden geht nur mit Netz.')}zeigLage()}})]:el('button',{class:'b',type:'button',textContent:'Online speichern',onclick:()=>{zf.hidden=false;f.focus()}})),zf)}
async function anfang(){try{for(const s of await stand.alle())if(s.weg&&await lager.hol(s.id)&&!gesperrt(s.id)){await lager.weg(s.id);merkT(s.id);neuDa=true}}catch{}if(neuDa){neuDa=false;melde()}
 const z=()=>{if(window.ZUGANG){const k=window.ZUGANG;window.ZUGANG=null;verbinde(k)}};addEventListener('zugang',z);window.ZUGANG?z():gleich(0);
 addEventListener('online',()=>gleich(0));addEventListener('focus',()=>gleich(300));document.addEventListener('visibilitychange',()=>{if(document.hidden){if(gT)gleich(0)}else gleich(300)})}
window.TOUREN={alle:()=>T,hol:id=>T.find(g=>g.id===id),
 async leg(g){const w=schreib(g);melde();await w;try{navigator.storage?.persist?.()}catch{}},
 async weg(id){const w=loesch(id);melde();await w},laden,sichern,online:an,abgleichen:()=>gleich(0)};
window.GEGANGEN={liste,datumFeld,zeig:zeigTour,mal};
lager.alle().then(d=>{const neu=new Set(T.map(t=>t.id));T=[...T,...d.filter(t=>!neu.has(t.id))];melde();if(offen==='routen')routenListe();anfang()},()=>{ohneLager=true;melde()})}
