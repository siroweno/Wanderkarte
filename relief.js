/* Höhen für Schattierung, Höhenlinien und 3D */
import C from'./lib/contour.js';import{kachel}from'./hoehen.js';
export function relief(M,maxzoom){const dem=new C.DemSource({url:'h/{z}/{x}/{y}',encoding:'terrarium',maxzoom,sparse:true,worker:false,cacheSize:60,timeoutMs:25000});
 dem.manager.getTile=async(url,ac)=>{const[,z,x,y]=url.split('/').map(Number),b=await kachel(z,x,y,ac.signal);if(!b)throw Object.assign(new Error('keine Höhen '+url),{status:404});return{data:b}};
 dem.setupMaplibre(M);
 return{dem:dem.sharedDemProtocolUrl,hoehen:dem.contourProtocolUrl({thresholds:{11:[200,1000],12:[100,500],13:[50,200],14:[20,100],15:[10,50]},elevationKey:'ele',levelKey:'level',contourLayer:'h'})}}

/* Papierrelief: Licht und Schlagschatten rechnet papier-werk.js im Hintergrund, je Kachel ein durchscheinendes Bild */
export function papier(M){let w,n=0;const J=new Map();
 const werk=()=>{if(w)return w;w=new Worker(new URL('papier-werk.js',import.meta.url),{type:'module'});
  w.onmessage=({data:d})=>{const j=J.get(d.id);J.delete(d.id);if(!j)return d.bild?.close();d.bild?j.ja({data:d.bild}):j.nein(Object.assign(new Error(d.fehler),{status:d.status}))};
  w.onerror=e=>{const f=new Error('Relief '+(e.message||'nicht geladen'));for(const j of J.values())j.nein(f);J.clear();w=null};return w};
 M.addProtocol('papier',(q,ac)=>new Promise((ja,nein)=>{const[z,x,y]=q.url.split('//')[1].split('/').map(Number),id=++n;J.set(id,{ja,nein});werk().postMessage({id,z,x,y});
  ac.signal.addEventListener('abort',()=>{if(!J.delete(id))return;w?.postMessage({id,ab:1});nein(new DOMException('abgebrochen','AbortError'))})}));
 return'papier://{z}/{x}/{y}'}
