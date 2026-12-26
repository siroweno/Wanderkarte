/* Kartenwerk: zeichnet die Karte mit MapLibre und legt Orte, Routen und den gewählten Weg darüber.
   Zoomstufen zählt die App wie Leaflet, das ist eine mehr als bei MapLibre. */
import*as M from'./lib/maplibre-gl.js';import{relief,papier}from'./relief.js';import{wege,gebiete}from'./wege.js';import{gestein,GESTEIN}from'./gestein.js';import{stil,TAG,NACHT,PAPIER,zeichen,hatI}from'./stil.js';
const basis=new URL('.',document.baseURI).href,H=relief(M,13),WEG=wege(M,basis),GEB=gebiete(M,basis),PAP=papier(M),GES=gestein(M,basis),OSM='© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>-Mitwirkende';
export const BILDER={
 neu:{n:'Wanderkarte',d:'Relief, Höhenlinien und alle markierten Wege'},
 relief:{n:'Reliefkarte',d:'Wie ein altes Plakat: Papier, lange Schatten, Farben nach Gestein'},
 nacht:{n:'Nachtkarte',d:'Dieselbe Karte in dunkel, blendet abends nicht'},
 wander:{n:'OpenHikingMap',d:'Klassische Wanderkarte als Bild',t:'https://tile.openmaps.fr/openhikingmap/{z}/{x}/{y}.png',a:OSM+', <a href="https://wiki.openstreetmap.org/wiki/OpenHikingMap">OpenHikingMap</a>, <a href="https://openmaps.fr/donate">Spenden</a>'},
 topo:{n:'OpenTopoMap',d:'Klassische Topokarte als Bild',t:'https://tile.opentopomap.org/{z}/{x}/{y}.png',a:OSM+', SRTM, Darstellung <a href="https://opentopomap.org">OpenTopoMap</a> (CC-BY-SA)'}};
const DAT={orte:[],gegangen:[],routen:[],aktiv:[],mess:[],plan:[],reise:[]},samml=f=>({type:'FeatureCollection',features:f});
let art='neu',mitWegen=true,mitGeb=true,gebI=-1,drei=false,ZEI=[];
const li=(...a)=>['interpolate',['linear'],['zoom'],...a],hat=(k,v)=>['==',['get',k],v],alle=(...a)=>['all',...a],LINIE=['==',['geometry-type'],'LineString'],MLIN=['any',LINIE,['==',['geometry-type'],'MultiLineString']],PUNKT=['==',['geometry-type'],'Point'];
const farbe=n=>getComputedStyle(document.documentElement).getPropertyValue(n).trim();
function auflagen(p){const R=p.route,c=p.wegH,rund={'line-cap':'round','line-join':'round'},bl=(a,b)=>['case',hat('bl',1),b,a];
 const gb=art==='nacht'?['#ffd05c','#10181b']:['#ffc928','#2a1d05'],gm=['match',['get','m'],'zug',art==='nacht'?'#ff7cc4':'#b0126f','auto',art==='nacht'?'#ffb04d':'#c96a00','boot',art==='nacht'?'#5cc3ff':'#0876b8',gb[1]],gw=li(4,1.7,9,2.8,15,4.4);return{unten:[
  {id:'ggH',type:'line',source:'gegangen',filter:MLIN,layout:rund,paint:{'line-color':gb[0],'line-width':li(4,5.5,9,9,15,14),'line-opacity':['case',hat('da',1),.6,.95]}},
  {id:'gg',type:'line',source:'gegangen',filter:alle(MLIN,hat('da',0)),layout:rund,paint:{'line-color':gm,'line-width':gw}},
  {id:'ggD',type:'line',source:'gegangen',filter:alle(MLIN,hat('da',1)),layout:rund,paint:{'line-color':gm,'line-width':gw,'line-dasharray':[.3,2]}},
  {id:'rtH',type:'line',source:'routen',minzoom:7.5,filter:MLIN,layout:rund,paint:{'line-color':c,'line-width':li(4,3,9,6.5,15,10),'line-opacity':['interpolate',['linear'],['zoom'],7.5,0,8.3,bl(.85,.3)]}},
  {id:'rt',type:'line',source:'routen',minzoom:7.5,filter:alle(MLIN,hat('da',0)),layout:rund,paint:{'line-color':R,'line-width':li(4,1.4,9,3.2,15,5),'line-opacity':['interpolate',['linear'],['zoom'],7.5,0,8.3,bl(.95,.4)]}},
  {id:'rtD',type:'line',source:'routen',minzoom:7.5,filter:alle(MLIN,hat('da',1)),layout:rund,paint:{'line-color':R,'line-width':li(4,1.3,9,3,15,4.6),'line-opacity':['interpolate',['linear'],['zoom'],7.5,0,8.3,bl(.95,.4)],'line-dasharray':[.3,2]}},
  {id:'plH',type:'line',source:'plan',filter:['!',['has','sch']],layout:rund,paint:{'line-color':c,'line-width':li(5,6,10,9,15,13),'line-opacity':['case',hat('b',1),.6,1]}},
  {id:'pl',type:'line',source:'plan',filter:hat('da',0),layout:rund,paint:{'line-color':['match',['get','m'],'zug',p.zug||'#b0126f','auto',p.autoP||'#c96a00','boot',p.boot||'#0876b8','luft',p.textL,p.route],'line-width':li(5,3,10,5,15,7),'line-opacity':['case',hat('b',1),.55,1]}},
  {id:'plD',type:'line',source:'plan',filter:hat('da',1),layout:rund,paint:{'line-color':['match',['get','m'],'zug',p.zug||'#b0126f','auto',p.autoP||'#c96a00','boot',p.boot||'#0876b8','luft',p.textL,p.route],'line-width':li(5,2.6,10,4.4,15,6),'line-dasharray':[.3,2]}},
  {id:'plS',type:'line',source:'plan',filter:hat('sch',1),layout:{'line-cap':'butt','line-join':'round'},paint:{'line-color':'#ffd21f','line-width':li(5,1.6,10,3,15,4.4),'line-dasharray':[1.2,1]}},
  {id:'reH',type:'line',source:'reise',layout:rund,paint:{'line-color':c,'line-width':li(5,6,10,8,15,11)}},
  {id:'re',type:'line',source:'reise',filter:hat('da',0),layout:rund,paint:{'line-color':['match',['get','m'],'zug',p.zug||'#b0126f','auto',p.autoP||'#c96a00','boot',p.boot||'#0876b8','bus',art==='nacht'?'#b9d95a':'#4f6b00','flug',art==='nacht'?'#c3b5ff':'#5b4a9c',p.route],'line-width':li(5,3,10,4.4,15,6)}},
  {id:'reD',type:'line',source:'reise',filter:hat('da',1),layout:rund,paint:{'line-color':['match',['get','m'],'zug',p.zug||'#b0126f','auto',p.autoP||'#c96a00','boot',p.boot||'#0876b8','bus',art==='nacht'?'#b9d95a':'#4f6b00','flug',art==='nacht'?'#c3b5ff':'#5b4a9c',p.route],'line-width':li(5,2.4,10,4,15,5),'line-dasharray':[.3,2]}},
  {id:'akH',type:'line',source:'aktiv',filter:MLIN,layout:rund,paint:{'line-color':c,'line-width':li(5,5,10,9,15,13)}},
  {id:'ak',type:'line',source:'aktiv',filter:alle(MLIN,hat('da',0)),layout:rund,paint:{'line-color':R,'line-width':li(5,2.6,10,5,15,7)}},
  {id:'akD',type:'line',source:'aktiv',filter:alle(MLIN,hat('da',1)),layout:rund,paint:{'line-color':R,'line-width':li(5,2.4,10,4.6,15,6),'line-dasharray':[.3,2]}}],
 oben:[
  {id:'rtP',type:'circle',source:'routen',filter:alle(PUNKT,hat('bl',0)),paint:{'circle-radius':li(4,3,9,5.5,14,7),'circle-color':c,'circle-stroke-color':R,'circle-stroke-width':li(4,2,9,3.5)}},
  {id:'rtT',type:'symbol',source:'routen',minzoom:5.5,maxzoom:11.5,filter:alle(PUNKT,hat('bl',0)),layout:{'text-field':['get','n'],'text-font':['Bold'],'text-size':li(6,11.5,10,14),'text-anchor':'bottom','text-offset':[0,-.75],'text-max-width':11,'text-padding':4},paint:{'text-color':R,'text-halo-color':p.halo,'text-halo-width':2}},
  {id:'ortI',type:'symbol',source:'orte',layout:{'icon-image':['get','b'],'icon-size':['get','s'],'icon-overlap':['step',['zoom'],'never',12,'always'],'icon-padding':li(9.5,9,12,2),'symbol-sort-key':['step',['zoom'],['-',0,['get','o']],12,['get','o']],'text-field':['step',['zoom'],'',11,['case',['>=',['get','o'],3],['get','n'],''],13,['case',['>=',['get','o'],2],['get','n'],'']],'text-font':['SemiBold'],'text-size':li(11,11.5,16,14),'text-anchor':'top','text-offset':[0,1.25],'text-max-width':9,'text-optional':true,'text-padding':3},paint:{'text-color':p.text,'text-halo-color':p.halo,'text-halo-width':1.8}},
  {id:'akP',type:'circle',source:'aktiv',filter:PUNKT,paint:{'circle-radius':['match',['get','t'],'km',7,8],'circle-color':['match',['get','t'],'start','#ffffff','km',p.text,R],'circle-stroke-color':['match',['get','t'],'start',R,'#ffffff'],'circle-stroke-width':['match',['get','t'],'start',4,3]}},
  {id:'meL',type:'line',source:'mess',filter:LINIE,layout:rund,paint:{'line-color':p.text,'line-width':4}},{id:'meP',type:'circle',source:'mess',filter:PUNKT,paint:{'circle-radius':6,'circle-color':p.karte,'circle-stroke-color':p.text,'circle-stroke-width':3}}]}}
const palette=()=>({nacht:NACHT,relief:PAPIER})[art]||TAG;
function ganz(){const p=palette(),s=stil(p,{basis,...H,papier:PAP,gestein:GES,demMax:13,wege:WEG,gebiete:GEB}),b=BILDER[art],a=auflagen(p);
 if(b.t){s.sources={gebiete:s.sources.gebiete,wege:s.sources.wege,dem:s.sources.dem,bild:{type:'raster',tiles:[b.t],tileSize:256,maxzoom:17,attribution:b.a}};s.layers=s.layers.filter(l=>/^(grund|weg.*|gebF|gebAL?)$/.test(l.id));s.layers.splice(1,0,{id:'bild',type:'raster',source:'bild'})}
 s.sources.gel={...s.sources.dem};for(const k in DAT)s.sources[k]={type:'geojson',data:samml(DAT[k])};
 for(const l of s.layers)if(/^weg/.test(l.id))l.layout={...l.layout,visibility:mitWegen?'visible':'none'};
 for(const l of s.layers){if(/^geb/.test(l.id))l.layout={...l.layout,visibility:mitGeb?'visible':'none'};if(/^gebA/.test(l.id))l.filter=hatI(gebI)}
 let i=s.layers.findIndex(l=>l.type==='symbol');if(i<0)i=s.layers.length;s.layers.splice(i,0,...a.unten);s.layers.push(...a.oben);return s}
if(!document.createElement('canvas').getContext('webgl2')){const t=document.querySelector('#toast');t.textContent='Dieser Browser kann die neue Karte nicht zeichnen. Aktualisiere ihn oder nimm einen anderen.';t.classList.add('an');throw Error('kein WebGL2')}
const HAND=matchMedia('(pointer:coarse)').matches;
const gl=new M.Map({container:'map',style:ganz(),center:[10.5,47],zoom:4,minZoom:2,maxZoom:17,maxPitch:72,attributionControl:false,dragRotate:false,touchPitch:false,pitchWithRotate:true,fadeDuration:180,maxTileCacheSize:HAND?60:160,
 locale:{'AttributionControl.ToggleAttribution':'Quellen zeigen','Map.Title':'Wanderkarte','ScaleControl.Meters':'m','ScaleControl.Kilometers':'km'}});
gl.touchZoomRotate.disableRotation();gl.addControl(new M.ScaleControl({maxWidth:110}),'bottom-left');gl.addControl(new M.AttributionControl({customAttribution:'Höhen <a href="https://mapterhorn.com/attribution">Mapterhorn</a>, Wege auch © swisstopo, Kartverket, Tirol, Lombardei, BVV, Lipas, Spatial Hub Scotland, MAPA'}),'bottom-left');
gl.on('style.load',()=>{zeichen(gl,palette());for(const[n,b]of ZEI)if(!gl.hasImage(n))gl.addImage(n,b,{pixelRatio:3});for(const k in DAT)gl.getSource(k)?.setData(samml(DAT[k]));if(drei)gl.setTerrain({source:'gel',exaggeration:1.2})});
const paar=c=>Array.isArray(c)?c:[c.lat,c.lng],ruhig=ms=>new Promise(r=>{const t=setTimeout(r,ms);gl.once('idle',()=>{clearTimeout(t);r()})});
export const kasten=(s,w,n,o)=>({s,w,n,o,getSouth:()=>s,getWest:()=>w,getNorth:()=>n,getEast:()=>o,pad:f=>kasten(s-(n-s)*f,w-(o-w)*f,n+(n-s)*f,o+(o-w)*f),contains:c=>{const[y,x]=paar(c);return y>=s&&y<=n&&x>=w&&x<=o},intersects:b=>b.n>=s&&b.s<=n&&b.o>=w&&b.w<=o});
export const umfang=P=>{let s=90,w=180,n=-90,o=-180;for(const p of P){const[y,x]=paar(p);if(y<s)s=y;if(y>n)n=y;if(x<w)w=x;if(x>o)o=x}return kasten(s,w,n,o)};
let da=false;const fahr=(o,an)=>{const wie=da&&an!==false;if(!wie)gl.jumpTo(o);else if(o.weit)gl.flyTo({...o,duration:900});else gl.easeTo({...o,duration:420});da=true};
export const map={gl,
 getZoom:()=>Math.round((gl.getZoom()+1)*100)/100,getCenter:()=>gl.getCenter().wrap(),getSize:()=>({x:gl.getContainer().clientWidth,y:gl.getContainer().clientHeight}),
 distance(a,b){const[y,x]=paar(a),[v,u]=paar(b),r=Math.PI/180,q=Math.sin((v-y)*r/2)**2+Math.cos(y*r)*Math.cos(v*r)*Math.sin((u-x)*r/2)**2;return 12742000*Math.asin(Math.sqrt(q))},
 // gekippt reicht der Blick bis zum Horizont, dann nur die nähere Umgebung nehmen
 getBounds(){const b=gl.getBounds();if(gl.getPitch()<30)return kasten(b.getSouth(),b.getWest(),b.getNorth(),b.getEast());const c=gl.getCenter(),s=map.getSize(),g=360/2**gl.getZoom()/512*Math.max(s.x,s.y)*1.1,k=Math.cos(c.lat*Math.PI/180);return kasten(c.lat-g*k,c.lng-g,c.lat+g*k,c.lng+g)},
 setView(c,z,o){const[y,x]=paar(c),n=(z??map.getZoom())-1,p=da&&map.latLngToContainerPoint(c),s=map.getSize();fahr({center:[x,y],zoom:n,weit:p&&(Math.abs(n-gl.getZoom())>2.5||p.x<-s.x||p.y<-s.y||p.x>2*s.x||p.y>2*s.y)},o?.animate)},
 setZoom:z=>gl.easeTo({zoom:z-1,duration:300}),zoomIn:()=>gl.zoomIn({duration:250}),zoomOut:()=>gl.zoomOut({duration:250}),
 zeige(y,x,z,m){const s=map.getSize();gl.easeTo({center:[x,y],zoom:z-1,offset:[m.x-s.x/2,m.y-s.y/2],duration:420})},
 fitBounds(b,o={}){if(Array.isArray(b))b=umfang(b);const s=map.getSize(),[l,t]=o.paddingTopLeft||[20,20],[r,u]=o.paddingBottomRight||[20,20],f=Math.min(1,.8*s.x/(l+r)),h=Math.min(1,.8*s.y/(t+u));
  const k=gl.cameraForBounds([[b.w,b.s],[b.o,b.n]],{padding:{left:l*f,right:r*f,top:t*h,bottom:u*h},maxZoom:(o.maxZoom??17)-1,bearing:gl.getBearing(),pitch:gl.getPitch()});if(k)fahr({...k,padding:undefined,weit:Math.abs(k.zoom-gl.getZoom())>2.5},true)},
 latLngToContainerPoint(c){const[y,x]=paar(c);return gl.project([x,y])},
 on(e,f){gl.on(e,e==='click'?v=>f({latlng:{lat:v.lngLat.lat,lng:v.lngLat.lng},point:v.point}):f);return map},
 // Was liegt unter dem Finger: zuerst Orte, dann Routen
 treffer(p){const r=HAND?17:9,S=['ortI','rtP','rtT','rt','rtD','ggH','gebT','gebS'].filter(l=>gl.getLayer(l)),F=gl.queryRenderedFeatures([[p.x-r,p.y-r],[p.x+r,p.y+r]],{layers:S});let b=null;
  for(const f of F){const g=f.geometry,i=S.indexOf(f.layer.id),d=g.type==='Point'?(q=>Math.hypot(q.x-p.x,q.y-p.y))(gl.project(g.coordinates)):0,w=(f.layer.id.startsWith('ort')?0:f.layer.id==='rtP'||f.layer.id==='rtT'?1e4:f.layer.id[0]==='g'?3e4:2e4)+d;if(!b||w<b.w)b={w,l:f.layer.id.slice(0,2),id:f.properties.id??f.properties.i}}return b},
 // Schutzgebiete unter einem Punkt, wichtige zuerst, dann kleine vor großen
 gebieteBei(p){if(!gl.getLayer('gebF')||!mitGeb)return[];const m=new Map();for(const f of gl.queryRenderedFeatures([p.x,p.y],{layers:['gebF']}))m.set(f.properties.i,f.properties);const r=a=>'nbp'.includes(a)?a==='n'?0:1:2;return[...m.values()].sort((a,b)=>r(a.a)-r(b.a)||a.f-b.f)},
 gebiet(i){gebI=i;for(const l of['gebA','gebAL'])if(gl.getLayer(l))gl.setFilter(l,hatI(i))},
 gebieteAn(an){if(an===mitGeb)return;mitGeb=an;for(const l of gl.getStyle().layers)if(/^geb/.test(l.id))gl.setLayoutProperty(l.id,'visibility',an?'visible':'none')},
 setz(k,f){DAT[k]=f;gl.getSource(k)?.setData(samml(f))},
 ziehbar:(e,y,x)=>new M.Marker({element:e,draggable:true}).setLngLat([x,y]).addTo(gl),
 marke:(e,y,x)=>new M.Marker({element:e}).setLngLat([x,y]).addTo(gl),
 bild(a){if(!BILDER[a])a='neu';if(a===art)return;art=a;document.body.classList.toggle('nacht',a==='nacht');gl.setStyle(ganz(),{diff:false})},
 wegeAn(an){if(an===mitWegen)return;mitWegen=an;for(const l of gl.getStyle().layers.map(l=>l.id).filter(l=>/^weg/.test(l)))gl.setLayoutProperty(l,'visibility',an?'visible':'none')},
 istDrei:()=>drei,
 drei(an){drei=an;const g=[gl.dragRotate,gl.touchPitch];if(an){gl.setTerrain({source:'gel',exaggeration:1.2});g.forEach(h=>h.enable());gl.touchZoomRotate.enableRotation();gl.easeTo({pitch:62,zoom:Math.max(gl.getZoom(),11.5),duration:1100})}
  else{g.forEach(h=>h.disable());gl.touchZoomRotate.disableRotation();gl.easeTo({pitch:0,bearing:0,duration:700});gl.once('moveend',()=>{if(!drei)gl.setTerrain(null)})}},
 // Bild des Ausschnitts in Druckauflösung, 19 mal 27 cm
 async druckbild(){const c=gl.getContainer(),k=gl.getCenter(),v={center:k,zoom:gl.getZoom(),pitch:gl.getPitch(),bearing:gl.getBearing()},q=gl.getPixelRatio();c.style.cssText='inset:auto;left:0;top:0;width:718px;height:1016px';gl.setPixelRatio(2.6);gl.resize();gl.jumpTo(v);
  try{await ruhig(15000);return{bild:await new Promise(r=>{gl.once('render',()=>r(gl.getCanvas().toDataURL('image/jpeg',.93)));gl.triggerRepaint()}),mpp:156543.03*Math.cos(k.lat*Math.PI/180)/2**(v.zoom+1),quelle:c.querySelector('.maplibregl-ctrl-attrib-inner')?.textContent||''}}
  finally{c.style.cssText='';gl.setPixelRatio(q);gl.resize();gl.jumpTo(v)}},
 // Zeichen für die Orte: runde Marken, Wasser als Tropfen, je auch gewählt und gemerkt
 async zeichen(ART){const J=[];for(const a in ART){const f=farbe(ART[a].c),w=a==='q'||a==='t';for(const v of['','-an','-st','-an-st']){const an=v.startsWith('-an'),st=v.endsWith('st');
   const s=w?`<path d="M20 8c5.4 6.6 8 10.6 8 14.6a8 8 0 0 1-16 0c0-4 2.6-8 8-14.6z" fill="${a==='t'?f:'#fff'}" stroke="${a==='t'?'#fff':f}" stroke-width="${a==='t'?2.4:3}"/>${an?`<circle cx="20" cy="21" r="16" fill="none" stroke="#13211f" stroke-width="3"/>`:''}`
    :`<circle cx="20" cy="21" r="15.6" fill="#0a1919" opacity=".22"/>${an?'<circle cx="20" cy="20" r="18.6" fill="#13211f"/>':''}<circle cx="20" cy="20" r="15.4" fill="#fffdf7"/><circle cx="20" cy="20" r="13.2" fill="${f}"/><g transform="translate(11.6 11.4) scale(.7)" fill="#fff" stroke="#fff" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round">${ART[a].i}</g>`;
   J.push((async()=>{const m=new Image(120,120);m.src='data:image/svg+xml,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 40 40">${s}${st?'<circle cx="32" cy="8" r="6" fill="#ffc93d" stroke="#13211f" stroke-width="2"/>':''}</svg>`);await m.decode();const c=document.createElement('canvas');c.width=c.height=120;const x=c.getContext('2d');x.drawImage(m,0,0,120,120);return['o-'+a+v,x.getImageData(0,0,120,120)]})())}}
  ZEI=await Promise.all(J);for(const[n,b]of ZEI)if(gl.style&&!gl.hasImage(n))gl.addImage(n,b,{pixelRatio:3})}};
if(matchMedia('(hover:hover)').matches){let t=0;gl.on('mousemove',e=>{if(t)return;t=setTimeout(()=>{t=0},70);if(!gl.isMoving()&&gl.isStyleLoaded())gl.getCanvas().style.cursor=map.treffer(e.point)?'pointer':''})}
gl.on('error',e=>{const s=e.error?.status;if(s!==404&&e.error?.name!=='AbortError')window.dispatchEvent(new CustomEvent('kartenfehler',{detail:String(e.error?.message||e.error).slice(0,200)}))});
Object.assign(window,{map,BILDER,GESTEIN,umfang,kasten});
const s=document.createElement('script');s.src='app.js';s.onload=()=>{const u=document.createElement('script');u.src='touren.js';u.async=false;document.body.append(u);const n=document.createElement('script');n.src='planer.js';n.async=false;document.body.append(n);const v=document.createElement('script');v.src='reise.js';v.async=false;document.body.append(v);const g=document.createElement('script');g.src='gebiete.js';document.body.append(g)};document.body.append(s);
