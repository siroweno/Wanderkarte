/* Höhenkacheln von Mapterhorn (offene Geländemodelle, https://mapterhorn.com/attribution), direkt aus dem offenen Speicher gelesen.
   Bis Stufe 12 gibt es ganz Europa, Stufe 13 nur, wo feine Daten vorliegen. Fehlt sie, nimmt die Karte die gröbere Stufe. */
import{PMTiles}from'./lib/pmtiles.js';
const B='https://s3.us-west-2.amazonaws.com/us-west-2.opendata.source.coop/mapterhorn/mapterhorn/',P={},MAX=700;
const datei=n=>P[n]??=new PMTiles(B+n+'.pmtiles');let n=0;
const lager=async()=>{try{return await caches.open('relief')}catch{return null}};
const auf=async c=>{const k=await c.keys();for(const r of k.slice(0,Math.max(0,k.length-MAX)))await c.delete(r)};
export async function kachel(z,x,y,signal){const c=await lager(),k=location.origin+`/_relief/${z}/${x}/${y}`,h=await c?.match(k);if(h)return h.blob();
 const r=await datei(z<=12?'planet':`6-${x>>(z-6)}-${y>>(z-6)}`).getZxy(z,x,y,signal);if(!r?.data)return null;const b=new Blob([r.data],{type:'image/webp'});
 if(c){c.put(k,new Response(b)).catch(()=>{});if(++n%60===0)auf(c).catch(()=>{})}return b}
