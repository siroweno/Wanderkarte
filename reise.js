'use strict';
/* Reiseplaner: Hin- und Heimreise zu einer Tour mit Bahn, Bus, Fähre, Auto oder Flug vergleichen.
   Fahrpläne: Transitous (https://transitous.org, freie Fahrplandaten), Auto: OSRM von FOSSGIS, Flugstrecken: data/fluege.json (ADSB.lol, ODbL).
   Preise werden nie geraten: Es gibt nur Spritkosten nach eigener Angabe und die Hunderegeln der Betreiber. */
const REISE=(()=>{
const API='https://api.transitous.org/api/',AUTO='https://routing.openstreetmap.de/routed-car/route/v1/driving/';
const ORTE=()=>lies('reise.orte',{}),NAH=350;
// Öffentlicher Verkehr ohne Flug und ohne Fernbus, der Fernbus wird getrennt gesucht
const NAHV='RAIL,SUBWAY,TRAM,BUS,FERRY,FUNICULAR,AERIAL_LIFT';
const MOD={WALK:['Zu Fuß','fuss'],CAR:['Taxi oder Mitfahrt','auto'],COACH:['Fernbus','bus'],BUS:['Bus','bus'],TRAM:['Tram','zug'],SUBWAY:['U-Bahn','zug'],FERRY:['Fähre','boot'],AIRPLANE:['Flug','flug'],FUNICULAR:['Standseilbahn','zug'],AERIAL_LIFT:['Seilbahn','zug'],SUBURBAN:['S-Bahn','zug'],HIGHSPEED_RAIL:['Zug','zug'],LONG_DISTANCE:['Zug','zug'],NIGHT_RAIL:['Nachtzug','zug'],REGIONAL_RAIL:['Zug','zug'],REGIONAL_FAST_RAIL:['Zug','zug'],RAIL:['Zug','zug']};
const mod=l=>MOD[l.mode]||['Bus oder Bahn','zug'],FARB={zug:'--zug',auto:'--auto',boot:'--boot',bus:'--bus',flug:'--flug',fuss:'--route'};

/* ---------- Zeit ---------- */
const MIN=6e4,TAG=864e5,zz=n=>String(n).padStart(2,'0');
const dauer=min=>{min=Math.round(min);return min<60?min+' min':Math.floor(min/60)+' h'+(min%60?' '+zz(min%60):'')};
const hm=(d,tz)=>new Date(d).toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit',timeZone:tz}),tagT=(d,tz)=>new Date(d).toLocaleDateString('de-DE',{weekday:'short',day:'numeric',month:'numeric',timeZone:tz});
const datumT=s=>new Date(s+'T12:00Z').toLocaleDateString('de-DE',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
const datumK=s=>new Date(s+'T12:00Z').toLocaleDateString('de-DE',{day:'numeric',month:'numeric',year:'numeric',timeZone:'UTC'});
// Uhrzeit am Ort in Weltzeit umrechnen
function welt(tag,uhr,tz){const u=Date.parse(`${tag}T${uhr}:00Z`),teil=t=>{const p=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:tz,hourCycle:'h23',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'}).formatToParts(t).map(x=>[x.type,x.value]));return Date.UTC(p.year,p.month-1,p.day,p.hour,p.minute)};let t=u-(teil(u)-u);return u-(teil(t)-t)}
const plusTage=(s,n)=>new Date(Date.parse(s+'T12:00Z')+n*TAG).toISOString().slice(0,10);
// Sonnenuntergang für einen Tag und Ort, null wenn die Sonne dann nicht untergeht
function sonne(tag,y,x){const t=Date.parse(tag+'T00:00Z'),n=Math.floor((t-Date.UTC(+tag.slice(0,4),0,0))/TAG),r=Math.PI/180,B=2*Math.PI*(n-81)/365,z=9.87*Math.sin(2*B)-7.53*Math.cos(B)-1.5*Math.sin(B),d=23.44*Math.sin(2*Math.PI*(n+284)/365)*r,c=(Math.sin(-.833*r)-Math.sin(y*r)*Math.sin(d))/(Math.cos(y*r)*Math.cos(d));return Math.abs(c)>1?null:t+(720-4*x-z+4*Math.acos(c)/r)*MIN}

/* ---------- Abfragen ---------- */
const CACHE=new Map();
async function hole(u,ab){if(CACHE.has(u))return CACHE.get(u);const c=new AbortController(),t=setTimeout(()=>c.abort(),30000),stop=()=>c.abort();ab?.addEventListener('abort',stop);
 try{const r=await fetch(u,{signal:c.signal,credentials:'omit'}),d=await r.json().catch(()=>null);if(!r.ok){const e=Error(d?.error||'Status '+r.status);e.status=r.status;throw e}CACHE.set(u,d);if(CACHE.size>60)CACHE.delete(CACHE.keys().next().value);return d}
 finally{clearTimeout(t);ab?.removeEventListener('abort',stop)}}
const pkt=p=>p.y.toFixed(5)+','+p.x.toFixed(5);
// Reicht der Fahrplan noch nicht bis zum Wunschtag, denselben Wochentag aus dem geladenen Zeitraum nehmen
const fenster=e=>{const m=/window \[(\d{4}-\d\d-\d\d)[^,]*, (\d{4}-\d\d-\d\d)/.exec(e?.message||'');return m&&[m[1],m[2]]};
function ersatz(tag,[a,b]){let t=tag;if(t>=b){const w=Math.ceil((Date.parse(t)-Date.parse(b)+8*TAG)/(7*TAG));t=plusTage(t,-7*w)}else if(t<a)t=plusTage(t,7*Math.ceil((Date.parse(a)-Date.parse(t)+TAG)/(7*TAG)));return t}
/* Umsteigewege meldet der Dienst manchmal als gestrichen, obwohl die Züge fahren. Es zählen nur Ausfälle von Fahrzeugen und ihren Halten. */
async function plan(a,b,o,ab){const q=new URLSearchParams({fromPlace:pkt(a),toPlace:pkt(b),time:new Date(o.zeit).toISOString().slice(0,19)+'Z',arriveBy:!!o.an,numItineraries:5,searchWindow:o.fenster||14400,maxPreTransitTime:o.taxi==='pre'?2700:1800,maxPostTransitTime:o.taxi==='post'?2700:5400,transitModes:o.modes||NAHV,language:'de',maxMatchingDistance:250});
 if(o.taxi)q.set(o.taxi+'TransitModes','WALK,CAR');if(o.fuss==='beide')q.set('maxPreTransitTime',5400);if(o.fuss==='pre'){q.set('maxPreTransitTime',5400);if(!o.taxi)q.set('maxPostTransitTime',1800)}
 const d=await hole(API+'v5/plan?'+q,ab);return(d.itineraries||[]).filter(i=>i.legs.some(l=>l.mode!=='WALK'&&l.mode!=='CAR')&&!i.legs.some(l=>l.mode!=='WALK'&&(l.cancelled||l.from.cancelled||l.to.cancelled)))}
async function autoWeg(a,b,ab){const d=await hole(`${AUTO}${a.x.toFixed(5)},${a.y.toFixed(5)};${b.x.toFixed(5)},${b.y.toFixed(5)}?overview=simplified&geometries=polyline`,ab);if(d.code!=='Ok')throw Error(d.code);const r=d.routes[0],n=d.waypoints?.at(-1)?.distance||0;return{km:r.distance/1000,min:r.duration/60,l:dec(r.geometry,1e5),rest:n}}
async function ortSuche(t,ab){const d=await hole(API+'v1/geocode?'+new URLSearchParams({text:t,language:'de'}),ab),S=new Set(),O=[];for(const o of d){if(o.lat==null)continue;const g=(o.areas||[]).filter(a=>a.default||a.adminLevel===2).map(a=>a.name).filter(n=>n!==o.name).join(', '),k=o.name+g;if(S.has(k))continue;S.add(k);O.push({n:o.name,g:(o.type==='STOP'?'Haltestelle, ':'')+g,y:o.lat,x:o.lon,tz:o.tz});if(O.length>5)break}return O}

/* ---------- Hund: Regeln der Betreiber, geprüft am 26.12.2026 ---------- */
const HUND=[
 [/flixbus/i,'nein','FlixBus nimmt keine Hunde mit, nur Assistenzhunde.','https://support.flixbus.com/de/de/haustiere-und-besondere-gegenst%C3%A4nde'],
 [/öbb|österreichische bundesbahnen/i,'ja','ÖBB: Leine und Maulkorb, 10 % des Vollpreises, mindestens 2 €.','https://www.oebb.at/de/reiseplanung-services/vor-ihrer-reise/mit-haustieren-verreisen'],
 [/^sbb|schweizerische bundesbahnen/i,'ja','SBB: halbes Ticket 2. Klasse oder Hunde-Tageskarte für 25 CHF.','https://www.evz.de/reisen-verkehr/reiserecht/bahnreisen/bahnfahrt-mit-hund.html'],
 [/trenitalia/i,'ja','Trenitalia: Leine, Maulkorb und Impfpass dabei. Hundeticket 5 €, samstags 1 €.','https://www.trenitalia.com/it/informazioni/la-guida-del-viaggiatore/se-viaggi-con-il-tuo-animale-domestico.html'],
 [/sncf|tgv|ouigo|intercit[eé]s/i,'ja','SNCF: Maulkorb, ab 10 € je Zug. Im Liegewagen verboten, Regionalzüge je nach Region.','https://sncf-connect.com/de-de/hilfe/mit-dem-haustier-im-zug-reisen'],
 [/^db |deutsche bahn|db fernverkehr/i,'ja','Deutsche Bahn: Leine und Maulkorb, halber Fahrpreis.','https://www.bahn.de/angebot/zusatzticket/hund'],
 [/renfe/i,'frage','Renfe: große Hunde nur in ausgewählten AVE-Zügen, 24 Stunden vorher buchen.','https://www.evz.de/reisen-verkehr/reiserecht/bahnreisen/bahnfahrt-mit-hund.html'],
 [/pkp intercity/i,'ja','PKP Intercity: Leine und Maulkorb, 15,20 PLN.','https://www.evz.de/reisen-verkehr/reiserecht/bahnreisen/bahnfahrt-mit-hund.html'],
 [/české dráhy|ceske drahy/i,'ja','Tschechische Bahn: Leine und Maulkorb, nur 2. Klasse.','https://www.evz.de/reisen-verkehr/reiserecht/bahnreisen/bahnfahrt-mit-hund.html']];
const DBI=['nein?','Mit DB-Ticket sind große Hunde nach Italien ausgeschlossen. Kauf das Ticket ab der Grenze bei ÖBB oder Trenitalia und frag vorher nach.','https://www.bahn.de/angebot/zusatzticket/hund'];
const inItalien=p=>p.y<46.95&&p.y>36&&/Rome/.test(p.tz||'');
function hundVon(legs){const G=[],S=new Set(),offen=new Set();for(const l of legs){if(l.mode==='WALK'||l.mode==='CAR')continue;const n=(l.agencyName||'').trim(),h=HUND.find(h=>h[0].test(n)||h[0].test(l.routeShortName||''));
  if(h&&/^db |deutsche bahn|db fernverkehr/i.test(n)&&(inItalien(l.to)||inItalien(l.from))){if(!S.has('dbi')){S.add('dbi');G.push(DBI)}}
  else if(h){if(!S.has(h[2])){S.add(h[2]);G.push(h.slice(1))}}else offen.add(n||mod(l)[0])}
 return{G,offen:[...offen],nein:G.some(g=>g[0]==='nein')}}

/* ---------- Flüge ---------- */
let FL=null;const flug=()=>FL??=hol('data/fluege.json').catch(e=>{FL=null;throw e});
const flughaefen=(F,p,max)=>F.a.map((a,i)=>({i,k:a[0],n:a[1],v:a[2],y:a[3],x:a[4],l:a[5],d:D(p,{y:a[3],x:a[4]}),g:F.r[i].length})).filter(a=>a.d<max).sort((a,b)=>a.d-Math.min(a.g,60)-(b.d-Math.min(b.g,60))).slice(0,6);
const ziele=(F,i)=>new Map(F.r[i].map(r=>Array.isArray(r)?r:[r,null])),flugMin=km=>30+km/13;// Steigen, Rollen und rund 780 km/h
async function flugIdeen(a,b){const F=await flug(),A=flughaefen(F,a,200),B=flughaefen(F,b,230),weg=d=>d*1.35/75*60,O=[];
 for(const p of A){const Z=ziele(F,p.i);for(const q of B){if(p.i===q.i)continue;const d=D(p,q);if(d<200)continue;
  if(Z.has(q.i))O.push({p,q,f:Z.get(q.i),min:flugMin(d),via:null,ges:weg(p.d)+120+flugMin(d)+40+weg(q.d)});
  else{let v=null;for(const[h]of Z){if(!ziele(F,h).has(q.i))continue;const H=F.a[h],c={y:H[3],x:H[4]},m=flugMin(D(p,c))+flugMin(D(c,q))+100;if(!v||m<v.m)v={m,k:H[0],n:H[1]}}
   if(v)O.push({p,q,f:null,min:v.m,via:v,ges:weg(p.d)+120+v.m+40+weg(q.d)})}}}
 O.sort((u,v)=>u.ges-v.ges);const N=[],S=new Set();for(const o of O){if(S.has(o.p.k)&&S.has(o.q.k))continue;S.add(o.p.k);S.add(o.q.k);N.push(o);if(N.length>1)break}return{L:N,F}}

/* ---------- Suche ---------- */
const haupt=i=>i.legs.filter(l=>l.mode!=='WALK'),schl=i=>{const H=haupt(i),G=H.filter(l=>l.duration>=2400&&l.mode!=='CAR');return(G.length?G:H).map(l=>l.tripId||l.mode+l.startTime).join('|')+(H.some(l=>l.mode==='CAR')?'T':'')};
// Knappster Umstieg zwischen zwei Fahrten
const knapp=i=>{let b=null,v=null;for(const l of i.legs){if(l.mode==='WALK')continue;if(v&&l.mode!=='CAR'&&v.mode!=='CAR'&&!l.interlineWithPreviousLeg&&!weiter(v,l)){const m=Math.round((Date.parse(l.startTime)-Date.parse(v.endTime))/MIN);if(!b||m<b.m)b={m,n:ortN(v.to.name)}}v=l}return b&&b.m<8?b:null};
const ortN=n=>/[a-zäöü]/.test(n)?n:n.toLowerCase().replace(/(^|[\s(.\/-])(\p{L})/gu,(_,a,b)=>a+b.toUpperCase()).replace(/\bHb\b/,'HB')
// Eine Verbindung fällt weg, wenn eine andere später losfährt, früher ankommt und nicht öfter umsteigt
const fahrten=i=>stuecke(i).filter(l=>l.mode!=='CAR').length;
// Derselbe Zug steht an der Grenze manchmal zweimal in den Daten, einmal je Bahn. Das ist kein Umstieg
const weiter=(a,b)=>!!a&&a.mode!=='CAR'&&kurzN(a)===kurzN(b)&&/\d/.test(kurzN(b))&&Date.parse(b.startTime)-Date.parse(a.endTime)<20*MIN&&D({y:a.to.lat,x:a.to.lon},{y:b.from.lat,x:b.from.lon})<.4;
const stuecke=i=>{const H=haupt(i);return H.filter((l,j)=>!weiter(H[j-1],l))};
function beste(L,an){const M=new Map();for(const i of L){i.s=Date.parse(i.startTime);i.e=Date.parse(i.endTime);i.um=Math.max(0,fahrten(i)-1);i.taxi=i.legs.some(l=>l.mode==='CAR');const k=schl(i),v=M.get(k);if(!v||i.um<v.um||i.um===v.um&&i.duration<v.duration)M.set(k,i)}let A=[...M.values()];
 // Taxi nur zeigen, wenn es mehr als eine halbe Stunde bringt
 A=A.filter(i=>!i.taxi||!A.some(j=>!j.taxi&&j.um<=i.um&&j.s>=i.s-30*MIN&&j.e<=i.e+30*MIN));
 return A.filter(i=>!A.some(j=>j!==i&&j.s>=i.s-(i.um-j.um>1?45*MIN:0)&&j.e<=i.e&&j.um<=i.um&&j.taxi<=i.taxi&&(j.s>i.s||j.e<i.e||j.um<i.um||j.taxi<i.taxi))).sort((a,b)=>an?b.e-a.e:a.e-b.e).slice(0,5)}
const quelle=e=>e?.name==='AbortError'||e instanceof TypeError||!navigator.onLine?'netz':'fehler';
/* Ergebnis: tag (angefragt), fahrTag (Tag, für den ein Fahrplan da war), bahn, bus, auto, zurueckAuto, flug */
async function suchen(s,melde,ab){const{von,nach,tag,uhr,an,hin}=s,R={von,nach,tag,uhr,an,hin,fahrTag:tag,d:D(von,nach)},tz=(an?nach.tz:von.tz)||Intl.DateTimeFormat().resolvedOptions().timeZone,taxi=hin?'post':'pre';
 const setz=(k,v)=>{if(ab.aborted)return;R[k]=v;melde(R)},eins=(a,b,o)=>{const o2=()=>({...o,zeit:welt(R.fahrTag,uhr,tz)});return plan(a,b,o2(),ab).catch(e=>{const f=fenster(e);if(!f)throw e;R.fahrTag=ersatz(tag,f);return plan(a,b,o2(),ab)})};
 const grund={an,fuss:hin?'post':'pre'};
 const bahn=(async()=>{try{let L=await eins(von,nach,grund),weit=false;if(!L.length){L=await eins(von,nach,{...grund,fenster:43200});weit=true}if(!L.length){L=await eins(von,nach,{...grund,taxi,fenster:43200})}
   else if(weit||Math.min(...L.map(i=>i.duration))>6*3600)try{L=[...L,...await eins(von,nach,{...grund,taxi})]}catch{}
   setz('bahn',{L:beste(L,an)})}catch(e){setz('bahn',{f:quelle(e)})}})();
 const auto=autoWeg(von,nach,ab).then(w=>setz('auto',w),e=>setz('auto',{f:quelle(e)}));
 await bahn;if(ab.aborted)return;
 const bus=(async()=>{if(R.d<120)return setz('bus',{L:[]});try{const L=(await eins(von,nach,{...grund,modes:NAHV+',COACH',fenster:43200})).filter(i=>i.legs.some(l=>l.mode==='COACH'));setz('bus',{L:beste(L,an).slice(0,3)})}catch(e){setz('bus',{f:quelle(e)})}})();
 // Strecke statt Runde: Wie kommt man vom Ziel der Tour zurück zum Auto?
 const heim=(async()=>{if(!s.start||!s.ziel||D(s.start,s.ziel)<1.5)return setz('zurueckAuto',null);try{const o={zeit:welt(R.fahrTag,'09:00',s.ziel.tz||tz),fuss:'beide',fenster:43200};let L=await plan(s.ziel,s.start,o,ab);if(!L.length)L=await plan(s.ziel,s.start,{...o,taxi:'pre'},ab);setz('zurueckAuto',{L:beste(L).slice(0,3)})}catch(e){setz('zurueckAuto',{f:quelle(e)})}})();
 const fliegen=(async()=>{if(R.d<NAH)return setz('flug',{L:[],nah:true});try{const{L,F}=await flugIdeen(von,nach);setz('flug',{L,stand:F.stand,wege:L.length>0});
   for(const o of L){const mittag=welt(R.fahrTag,'11:00',tz),w=async(a,b,p)=>{try{let L=await plan(a,b,p,ab);if(!L.length)L=await plan(a,b,{...p,taxi:p.an?'pre':'post'},ab);return beste(L,p.an)[0]||null}catch{return undefined}};
     const zuF=await w(von,{y:o.p.y,x:o.p.x},{zeit:mittag,an:true,fuss:hin?'post':'pre'}),abF=await w({y:o.q.y,x:o.q.x},nach,{zeit:mittag+(o.min+40)*MIN,fuss:hin?'post':'pre',fenster:21600});if(ab.aborted)return;
     const m=(i,d)=>i?i.duration/60:d*1.35/75*60;Object.assign(o,{zu:zuF,ab:abF,ges:m(zuF,o.p.d)+120+o.min+40+m(abF,o.q.d)})}
   L.sort((a,b)=>a.ges-b.ges);setz('flug',{L,stand:F.stand})}catch(e){setz('flug',{f:quelle(e)})}})();
 await Promise.all([auto,bus,heim,fliegen]);R.fertig=true;if(!ab.aborted)melde(R)}

/* ---------- Oberfläche ---------- */
let S=null,box=null,ab=null,erg=null,offenK='';
const sprit=()=>lies('reise.sprit',12),hundAn=()=>lies('reise.hund',true);
const textK=(t,fn)=>el('button',{type:'button',class:'rsT',textContent:t,onclick:fn}),schiene=(W,jetzt,fn,l)=>el('div',{class:'rsS',role:'group','aria-label':l},W.map(([k,t])=>el('button',{type:'button','aria-pressed':k===jetzt,textContent:t,onclick:()=>fn(k)})));
const link=(u,t)=>/^https?:\/\//.test(u||'')?el('a',{href:u,target:'_blank',rel:'noopener',textContent:t}):null;
/* t: {n, start:{y,x,n}, ziel:{y,x,n}, id (eigene Tour), zurueck()} */
function oeffne(t={}){const O=ORTE(),m=plusTage(new Date().toISOString().slice(0,10),7);S={t,hin:true,tag:lies('reise.tag',m)>=new Date().toISOString().slice(0,10)?lies('reise.tag',m):m,uhr:'07:00',an:false,heim:O.heim||null,start:t.start||null,ziel:t.ziel||t.start||null};erg=null;offenK='';
 box=el('div',{class:'rs'});zeig(box,()=>{ab?.abort();ab=null;box=null;erg=null;map.setz('reise',[])},'wechsel');mal();if(S.heim&&S.start)los()}
const vonNach=()=>S.hin?{von:S.heim,nach:S.start}:{von:S.ziel,nach:S.heim};
async function los(){ab?.abort();ab=null;erg=null;offenK='';map.setz('reise',[]);const v=vonNach();if(!v.von||!v.nach)return mal();if(!navigator.onLine){erg={f:'netz'};return mal()}
 const c=ab=new AbortController();erg={von:v.von,nach:v.nach,tag:S.tag,fahrTag:S.tag};mal();
 // Zeitzone des Abfahrtsorts, damit 7 Uhr dort 7 Uhr ist
 await suchen({...v,tag:S.tag,uhr:S.uhr,an:S.an,hin:S.hin,start:S.start,ziel:S.ziel},R=>{if(ab!==c||!box)return;erg=R;if(!offenK&&R.bahn?.L?.length&&!R.bahn.gez){R.bahn.gez=true;zeichneV(R.bahn.L[0])}mal()},c.signal)}
function feld(wer,titel,leer){const o=S[wer];const f=el('input',{type:'search',class:'rsF rsQ',value:o?.n||'',placeholder:leer,autocomplete:'off',enterKeyHint:'search','aria-label':titel}),tr=el('div');f.dataset.alt=f.value;let t,c;
 const nimm=q=>{f.blur();S[wer]={n:q.n,y:q.y,x:q.x,tz:q.tz};if(wer==='heim')merk('reise.orte',{heim:S.heim});if(wer==='start'&&!S.t.start)S.ziel=S.start;los()};
 const such=async()=>{const q=f.value.trim();c?.abort();if(q.length<3||q===o?.n)return tr.replaceChildren();c=new AbortController();try{const L=await ortSuche(q,c.signal);tr.replaceChildren(...(L.length?L.map(q=>el('button',{type:'button',class:'hit',onclick:()=>nimm(q)},el('b',{textContent:q.n}),el('small',{textContent:q.g}))):[el('p',{class:'hin',textContent:'Nichts gefunden. Probier eine andere Schreibweise.'})]))}catch(e){if(e.name!=='AbortError')tr.replaceChildren(el('p',{class:'hin',textContent:'Die Ortssuche ist gerade nicht erreichbar.'}))}};
 f.addEventListener('input',()=>{clearTimeout(t);t=setTimeout(such,500)});f.addEventListener('keydown',e=>{if(e.key!=='Enter')return;e.preventDefault();clearTimeout(t);const b=tr.querySelector('button');b?b.click():such()});f.addEventListener('focus',()=>f.select());
 return el('div',{class:'rsO'},el('span',{textContent:titel}),el('div',{},f,tr))}
const warte=t=>el('p',{class:'hin rsW',textContent:t}),FEHL={netz:'Keine Verbindung. Prüf dein Netz und such noch einmal.',fehler:'Der Server hat nicht geantwortet. Such in ein paar Minuten noch einmal.'};

const farbP=m=>{const i=el('i');i.style.setProperty('--c',`var(${FARB[m]})`);return i};
function balken(i){const G=i.legs.filter(l=>l.duration>=240&&l.mode!=='WALK'||l.mode==='WALK'&&l.duration>=900);return el('span',{class:'rsB','aria-hidden':'true'},G.map(l=>{const s=farbP(mod(l)[1]);s.style.flexGrow=l.duration;return s}))}
const kurzN=l=>l.mode==='WALK'?`${dauer(l.duration/60)} zu Fuß`:l.mode==='CAR'?`Taxi${l.distance?' '+km(l.distance/1000).replace(' ','\u00a0'):''}`:(x=>/^\d+$/.test(x)?mod(l)[0]+' '+x:x)((l.displayName||l.routeShortName||mod(l)[0]).replace(/\s*\(\d+\)$/,'').trim());
function zeileV(i,k){const a=i.legs[0].from,z=i.legs.at(-1).to,h=hundAn()?hundVon(i.legs):null,anders=tagT(i.s,a.tz)!==tagT(i.e,z.tz),auf=offenK===k;
 return el('div',{class:'rsV'},el('button',{type:'button',class:'rsZ','aria-expanded':auf,onclick:()=>{offenK=auf?'':k;auf?map.setz('reise',[]):zeichneV(i);mal()}},el('span',{class:'rsK'},el('b',{textContent:`${hm(i.s,a.tz)} bis ${hm(i.e,z.tz)}${anders?' ('+tagT(i.e,z.tz)+')':''}`}),el('em',{textContent:dauer(i.duration/60)})),balken(i),
   el('small',{textContent:[i.um?`${i.um} ${i.um===1?'Umstieg':'Umstiege'}`:'ohne Umstieg',stuecke(i).map(kurzN).slice(0,5).join(', ')].join(' · ')}),h?.nein?el('small',{class:'rsN',textContent:'Hund darf nicht mit'}):null,(b=>b?el('small',{textContent:`Knapper Umstieg: ${b.m} min in ${b.n}`}):null)(knapp(i))),auf?detail(i,k):null)}
function licht(i){if(!S.hin)return null;const z=i.legs.at(-1).to,t=new Date(i.e).toISOString().slice(0,10),u=sonne(S.tag.slice(0,10),erg.nach.y,erg.nach.x);if(!u)return null;const tagN=new Date(i.e).toLocaleDateString('sv',{timeZone:z.tz}),ank=welt(S.tag,hm(i.e,z.tz),z.tz||'UTC');const r=(u-ank)/MIN;return tagN!==erg.fahrTag?null:r<0?'Ankunft nach Sonnenuntergang, plane die erste Nacht am Ort.':`Nach der Ankunft bleiben ${dauer(r)} bis Sonnenuntergang (${hm(u,z.tz)}).`}
const nameH=(p,i)=>p.name==='START'?(i.von||erg.von.n):p.name==='END'?(i.nach||erg.nach.n):ortN(p.name);
function detail(i,k){const h=hundAn()?hundVon(i.legs):null,L=i.legs.filter(l=>l.mode!=='WALK'||l.duration>=180),AG=new Map();for(const l of i.legs)if(l.agencyUrl&&l.agencyName&&!AG.has(l.agencyName))AG.set(l.agencyName,l.agencyUrl);const li=licht(i);
 return el('div',{class:'rsD'},el('ol',{},L.map(l=>{const w=l.mode==='WALK'||l.mode==='CAR',e=el('li',{},farbP(mod(l)[1]),el('div',{},el('b',{textContent:w?`${mod(l)[0]}, ${dauer(l.duration/60)}${l.distance?', '+km(l.distance/1000):''}`:`${kurzN(l)}${l.headsign?' Richtung '+ortN(l.headsign):''}`}),
   w?el('small',{textContent:`${nameH(l.from,i)} bis ${nameH(l.to,i)}`}):[el('small',{textContent:`${hm(l.startTime,l.from.tz)} ${ortN(l.from.name)}${l.from.track?', Gleis '+l.from.track:''}`}),el('small',{textContent:`${hm(l.endTime,l.to.tz)} ${ortN(l.to.name)}${l.to.track?', Gleis '+l.to.track:''}`}),l.reservation==='COMPULSORY'?el('small',{textContent:'Reservierung nötig'}):null]));return e})),
  li?el('p',{class:'hin',textContent:li}):null,
  h?el('div',{class:'rsH'},h.G.map(g=>el('p',{class:g[0]==='ja'?'':'rsN'},g[1]+' ',link(g[2],'Quelle'))),h.offen.length?el('p',{textContent:'Hunderegeln noch offen, vorher fragen: '+h.offen.slice(0,6).join(', ')+'.'}):null):null,
  el('div',{class:'akt'},S.t.id?el('button',{type:'button',class:'rsM h',textContent:S.hin?'Als Hinreise merken':'Als Heimreise merken',onclick:()=>merke(i)}):null,el('button',{type:'button',class:'rsM',textContent:'Als Text',onclick:()=>teile(textV(i))})),
  AG.size?el('p',{class:'hin'},'Tickets: ',[...AG].slice(0,5).flatMap(([n,u],j)=>[j?', ':'',link(u,ortN(n))||n])):null)}
const P2=(l)=>l.map(p=>[p[1],p[0]]);
function zeichneV(i){const F=[];for(const l of i.legs){if(!l.legGeometry?.points)continue;const g=dec(l.legGeometry.points,10**(l.legGeometry.precision||6));if(g.length>1)F.push({type:'Feature',properties:{m:mod(l)[1],da:l.mode==='WALK'?1:0},geometry:{type:'LineString',coordinates:P2(g)}})}aufKarte(F)}
function aufKarte(F){map.setz('reise',F);if(F.length)map.fitBounds(umfang(F.flatMap(f=>f.geometry.coordinates.map(c=>[c[1],c[0]]))),rand())}
const zeichneA=w=>aufKarte([{type:'Feature',properties:{m:'auto',da:0},geometry:{type:'LineString',coordinates:P2(w.l)}}]);
function zeichneF(o){const F=[];for(const i of[o.zu,o.ab])if(i)for(const l of i.legs)if(l.legGeometry?.points){const g=dec(l.legGeometry.points,10**(l.legGeometry.precision||6));if(g.length>1)F.push({type:'Feature',properties:{m:mod(l)[1],da:l.mode==='WALK'?1:0},geometry:{type:'LineString',coordinates:P2(g)}})}
 F.push({type:'Feature',properties:{m:'flug',da:1},geometry:{type:'LineString',coordinates:[[o.p.x,o.p.y],[o.q.x,o.q.y]]}});aufKarte(F)}
/* Text zum Ausdrucken oder Abschreiben, unterwegs ohne Handy */
function textV(i){return[`${S.hin?'Hinreise':'Heimreise'}${S.t.n?' zu '+S.t.n:''}`,`${datumT(erg.fahrTag)}${erg.fahrTag!==erg.tag?' (Beispieltag, Fahrplan für '+datumT(erg.tag)+' fehlte noch)':''}`,'',...i.legs.filter(l=>l.mode!=='WALK'||l.duration>=180).map(l=>l.mode==='WALK'||l.mode==='CAR'?`${mod(l)[0]}, ${dauer(l.duration/60)}, bis ${nameH(l.to,i)}`:`${hm(l.startTime,l.from.tz)} ${ortN(l.from.name)}${l.from.track?' (Gleis '+l.from.track+')':''}\n${hm(l.endTime,l.to.tz)} ${ortN(l.to.name)}\n   ${kurzN(l)}${l.headsign?' Richtung '+ortN(l.headsign):''}`),'','Fahrpläne: transitous.org. Vor der Abfahrt noch einmal prüfen.'].join('\n')}
async function teile(t){if(/iPhone|iPad|Android/.test(navigator.userAgent)&&navigator.share)try{return await navigator.share({text:t})}catch(e){if(e.name==='AbortError')return}try{await navigator.clipboard.writeText(t);toast('Verbindung kopiert.')}catch{toast('Kopieren ging nicht.')}}
// In der eigenen Tour merken. Der Wohnort bleibt draußen, dort steht nur "Zuhause"
async function merke(i){const t=TOUREN.hol(S.t.id);if(!t)return toast('Speichere zuerst die Tour.');const r={tag:erg.tag,fahrTag:erg.fahrTag,min:Math.round(i.duration/60),um:i.um,s:i.legs.filter(l=>l.mode!=='WALK').map(l=>({w:kurzN(l),ab:hm(l.startTime,l.from.tz),von:l.from.name==='START'?(S.hin?'Zuhause':erg.von.n):ortN(l.from.name),an:hm(l.endTime,l.to.tz),nach:l.to.name==='END'?(S.hin?erg.nach.n:'Zuhause'):ortN(l.to.name)}))};
 try{await TOUREN.leg({...t,reise:{...t.reise,[S.hin?'hin':'heim']:r}});toast((S.hin?'Hinreise':'Heimreise')+' gemerkt.')}catch{toast('Das konnte nicht gespeichert werden.')}}
function gruppe(k,titel,kern,inhalt){return el('section',{class:'rsG'},el('h3',{},titel,kern?el('em',{textContent:kern}):null),inhalt)}
const kosten=w=>Math.round(w.km*sprit()/100);
function autoTeil(){const w=erg.auto;if(!w)return gruppe('auto','Auto','',warte('Rechnet die Strecke …'));if(w.f)return gruppe('auto','Auto','',el('p',{class:'hin',textContent:FEHL[w.f]}));
 const auf=offenK==='auto',st=S.start&&S.ziel&&D(S.start,S.ziel)>=1.5,z=erg.zurueckAuto,pause=Math.floor(w.min/150)*20;
 return gruppe('auto','Auto',dauer(w.min),el('div',{class:'rsV'},el('button',{type:'button',class:'rsZ','aria-expanded':auf,onclick:()=>{offenK=auf?'':'auto';auf?map.setz('reise',[]):zeichneA(w);mal()}},el('small',{textContent:`${km(w.km)}, rund ${zahl(kosten(w))} € Sprit${pause?`, mit Pausen etwa ${dauer(w.min+pause)}`:''}`}),st?el('small',{textContent:'Du kommst nicht am Auto an, die Tour ist keine Runde'}):null),
  auf?el('div',{class:'rsD'},el('label',{class:'rsE'},'Sprit je 100 km',el('input',{type:'number',min:0,max:60,step:.5,value:sprit(),onchange:e=>{merk('reise.sprit',Math.min(60,Math.max(0,+e.target.value||0)));mal()}}),'€'),el('p',{class:'hin',textContent:'Ohne Maut, Vignette, Fähre und Stau.'}),
   w.rest>300?el('p',{class:'hin',textContent:`Die Straße endet ${km(w.rest/1000)} vor dem Ziel.`}):null,
   st?el('div',{},el('h4',{textContent:'Nach der Tour zurück zum Auto'}),!z?warte('Sucht …'):z.f?el('p',{class:'hin',textContent:FEHL[z.f]}):z.L.length?z.L.map((i,j)=>{i.von=S.ziel.n;i.nach=S.start.n;return el('p',{},el('b',{textContent:`${dauer(i.duration/60)}, ${i.um?i.um+(i.um===1?' Umstieg':' Umstiege'):'ohne Umstieg'}`}),el('small',{class:'rsL',textContent:`Zum Beispiel ${hm(i.s,i.legs[0].from.tz)} bis ${hm(i.e,i.legs.at(-1).to.tz)} mit ${stuecke(i).map(kurzN).join(', ')}`}))}):el('p',{class:'hin',textContent:'Keine Verbindung mit Bus oder Bahn gefunden. Stell das Auto am Ziel ab oder plan ein Taxi ein.'})):null):null))}
const OHNEHUND=/ryanair|easyjet|wizz|eurowings|pegasus/i;
function flugTeil(){const f=erg.flug;if(!f)return gruppe('flug','Flug','',warte('Sucht Flughäfen …'));if(f.nah)return null;if(f.f)return gruppe('flug','Flug','',el('p',{class:'hin',textContent:FEHL[f.f]}));
 const g=(a,b)=>'https://www.google.com/travel/flights?hl=de&q='+encodeURIComponent(`Flüge von ${a} nach ${b} am ${erg.tag}`);
 if(!f.L.length)return gruppe('flug','Flug','',el('p',{class:'hin',textContent:'In der Nähe von Start und Ziel ist keine passende Flugstrecke bekannt.'}));
 return gruppe('flug','Flug','ab '+dauer(Math.min(...f.L.map(o=>o.ges))),[...f.L.map((o,j)=>{const k='flug'+j,auf=offenK===k,wd=(new Date(erg.tag+'T12:00Z').getUTCDay()||7)+'',am=(o.f||[]).filter(q=>q[3].includes(wd)),weg=(i,a,b)=>i?`${a} bis ${b}: ${dauer(i.duration/60)} mit ${stuecke(i).map(kurzN).join(', ')}`:`${a} bis ${b}: ${i===undefined&&f.wege?'wird gesucht':'keine Verbindung gefunden, Zeit geschätzt'}`;
  return el('div',{class:'rsV'},el('button',{type:'button',class:'rsZ','aria-expanded':auf,onclick:()=>{offenK=auf?'':k;auf?map.setz('reise',[]):zeichneF(o);mal()}},el('span',{class:'rsK'},el('b',{textContent:`${o.p.n} (${o.p.k}) nach ${o.q.n} (${o.q.k})`}),el('em',{textContent:'etwa '+dauer(Math.round(o.ges/10)*10)})),el('small',{textContent:(o.via?`Umstieg, zum Beispiel in ${o.via.n}`:'Direktflug')+', Tür zu Tür geschätzt'})),
   auf?el('div',{class:'rsD'},el('p',{textContent:weg(o.zu,erg.von.n,'Flughafen')}),el('p',{textContent:`Flug etwa ${dauer(Math.round(o.min/5)*5)}, dazu 2 h vorher am Flughafen und 40 min für Gepäck`}),am.length?el('p',{textContent:'Üblich an diesem Wochentag: '+am.slice(0,6).map(q=>`${q[2]} ${q[1]} ${q[0]}`).join(', ')}):null,el('p',{textContent:weg(o.ab,'Flughafen',erg.nach.n)}),
    hundAn()?el('p',{class:'rsN'},am.length&&am.every(q=>OHNEHUND.test(q[1]))?'Diese Airlines nehmen keinen großen Hund mit. ':'Ein großer Hund fliegt nur im Frachtraum, vorher anmelden. Ryanair, easyJet, Wizz Air und Eurowings nehmen keine großen Hunde mit. ',link('https://www.comparis.ch/mobilitaet/reisen/hunde-im-flugzeug','Quelle')):null,
    el('div',{class:'akt'},el('a',{class:'rsM',href:g(o.p.k,o.q.k),target:'_blank',rel:'noopener',textContent:'Preise bei Google Flüge'}))):null)}),el('p',{class:'hin',textContent:'Flugstrecken aus beobachteten Flügen, nicht vollständig. Ob sie am Reisetag fliegen, siehst du bei den Preisen.'})])}
function verbTeil(k,titel){const b=erg[k];if(!b)return gruppe(k,titel,'',warte('Sucht Verbindungen …'));if(b.f)return gruppe(k,titel,'',[el('p',{class:'hin',textContent:FEHL[b.f]}),textK('Noch einmal suchen',los)]);
 if(!b.L.length)return k==='bus'?null:gruppe(k,titel,'',[el('p',{class:'hin',textContent:'An diesem Tag keine Verbindung gefunden. Viele Bergbusse fahren nur im Sommer, manche fehlen in den freien Daten.'}),google()]);
 const L=k==='bus'&&hundAn()?b.L.filter(i=>!hundVon(i.legs).nein):b.L;if(!L.length)return gruppe(k,titel,'',el('p',{class:'hin',textContent:'Gefunden wurden nur Fahrten mit FlixBus, und der nimmt keine Hunde mit.'}));
 return gruppe(k,titel,'ab '+dauer(Math.min(...L.map(i=>i.duration))/60),L.map((i,j)=>zeileV(i,k+j)))}
const google=()=>el('a',{class:'rsT',href:`https://www.google.com/maps/dir/?api=1&origin=${pkt(erg.von)}&destination=${pkt(erg.nach)}&travelmode=transit`,target:'_blank',rel:'noopener',textContent:'In Google Maps nachsehen'});
function mal(){if(!box)return;const akt=document.activeElement;if(akt&&box.contains(akt)&&akt.classList.contains('rsQ')&&akt.value!==akt.dataset.alt)return void(mal.spaeter??=setTimeout(()=>{mal.spaeter=null;mal()},800));
 const wo=akt&&box.contains(akt)?(k=>({k,i:[...box.querySelectorAll('button,input,a')].filter(e=>merkm(e)===k).indexOf(akt)}))(merkm(akt)):null,oben=$('#sb').scrollTop,t=S.t,st=S.start&&S.ziel&&D(S.start,S.ziel)>=.3;
 const ds=el('input',{type:'date',class:'rsF',value:S.tag,min:new Date().toISOString().slice(0,10),'aria-label':'Tag',onchange:e=>{if(!(e.target.value>=e.target.min))return;S.tag=e.target.value;merk('reise.tag',S.tag);los()}}),ut=el('input',{type:'time',class:'rsF',value:S.uhr,'aria-label':'Uhrzeit',onchange:e=>{if(!e.target.value)return;S.uhr=e.target.value;los()}});
 const heimF=()=>feld('heim',S.hin?'Von':'Nach','Dein Startort, z. B. Freiburg'),tourF=()=>t.start?el('div',{class:'rsO'},el('span',{textContent:S.hin?'Nach':'Von'}),el('b',{textContent:(S.hin?S.start:S.ziel).n})):feld(S.hin?'start':'ziel',S.hin?'Nach':'Von','Ort, Haltestelle oder Hütte');
 const alt=erg&&erg.fahrTag!==erg.tag;
 box.replaceChildren(t.zurueck?el('button',{class:'zr',type:'button',textContent:'Zurück zu '+(t.n||'Tour'),onclick:t.zurueck}):'',el('h2',{textContent:'Anreise'+(t.n&&!t.zurueck?' zu '+t.n:'')}),
  schiene([['hin','Hinreise'],['heim','Heimreise']],S.hin?'hin':'heim',k=>{S.hin=k==='hin';if(!S.t.start&&!S.ziel)S.ziel=S.start;los()},'Richtung'),
  S.hin?heimF():tourF(),S.hin?tourF():heimF(),
  el('div',{class:'rsU'},ds,schiene([['ab','Ab'],['an','An']],S.an?'an':'ab',k=>{S.an=k==='an';S.uhr=S.an?'14:00':'07:00';los()},'Abfahrt oder Ankunft'),ut),
  el('label',{class:'rsE'},el('input',{type:'checkbox',checked:hundAn(),onchange:e=>{merk('reise.hund',e.target.checked);mal()}}),'Großer Hund fährt mit'),
  erg?.f?el('p',{class:'hin',textContent:FEHL[erg.f]}):'',!S.heim?el('p',{class:'hin',textContent:'Gib deinen Startort ein. Er bleibt in diesem Browser und geht nur für die Suche an den Fahrplandienst.'}):!S.start?el('p',{class:'hin',textContent:'Gib dein Ziel ein.'}):'',
  alt?el('p',{class:'warn',textContent:`Für den ${datumK(erg.tag)} gibt es noch keinen Fahrplan. Beispiel: ${datumK(erg.fahrTag)}. Bergbusse fahren im Sommer oft anders.`}):'',schnell(),
  ...(erg&&!erg.f?[verbTeil('bahn','Bahn und Bus'),verbTeil('bus','Mit Fernbus'),autoTeil(),flugTeil()].filter(Boolean):[]),
  el('p',{class:'hin'},'Fahrpläne: ',link('https://transitous.org/sources/','Transitous'),', Auto: ',link('https://routing.openstreetmap.de/about.html','FOSSGIS'),' mit Daten von ',link('https://www.openstreetmap.org/copyright','OpenStreetMap'),', Flugstrecken: ',link('https://www.adsb.lol/docs/open-data/historical','ADSB.lol'),' (ODbL). ',link('https://github.com/siroweno/wanderkarte','Quellcode und Kontakt')));$('#sb').scrollTop=oben;
 // Fokus nach dem Neuzeichnen behalten, damit Tastatur und Datumsfeld weiter funktionieren
 if(wo){const n=[...box.querySelectorAll('button,input,a')].filter(e=>merkm(e)===wo.k)[wo.i];n?.focus({preventScroll:true})}}
const merkm=e=>e.tagName+(e.getAttribute('aria-label')||e.type+(e.type==='checkbox'?'':e.textContent));
// Vergleich in einem Satz, das Schnellste zuerst
function schnell(){if(!erg||erg.f)return'';const Z=[],b=erg.bahn?.L,f=erg.flug?.L;if(b?.length)Z.push([Math.min(...b.map(i=>i.duration))/60,'Bahn und Bus ']);if(erg.auto?.min)Z.push([erg.auto.min,'Auto ']);if(f?.length)Z.push([Math.round(Math.min(...f.map(o=>o.ges))/10)*10,'Flug etwa ']);if(Z.length<2)return'';Z.sort((u,v)=>u[0]-v[0]);return el('p',{class:'rsX',textContent:Z.map(z=>z[1]+dauer(z[0]).replace(/ /g,'\u00a0')).join(', ')+(erg.fertig?'.':' …')})}
// Kurzfassung der gemerkten Reise für den Planer
function gemerkt(t){const Z=[['hin','Hinreise'],['heim','Heimreise']].filter(([k])=>t.reise?.[k]);return Z.length?el('div',{class:'rs'},Z.map(([k,n])=>{const r=t.reise[k];return el('details',{class:'rsR'},el('summary',{},el('b',{textContent:n}),` ${r.s[0]?.ab||''} bis ${r.s.at(-1)?.an||''}, ${dauer(r.min)}`),r.fahrTag!==r.tag?el('p',{class:'hin',textContent:`Beispielfahrplan vom ${datumT(r.fahrTag)}, vor der Reise neu suchen.`}):null,el('ol',{},r.s.map(s=>el('li',{},el('b',{textContent:s.w}),el('small',{textContent:`${s.ab} ${s.von}`}),el('small',{textContent:`${s.an} ${s.nach}`})))))})):null}
const ende=(p,n)=>({y:p[0]??p.y,x:p[1]??p.x,n});
return{oeffne,gemerkt,ende,_:{ersatz,fenster,welt,sonne,beste,hundVon,flugIdeen,suchen}}})();
window.REISE=REISE;
