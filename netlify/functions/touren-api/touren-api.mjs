// Online-Speicher für die eigenen Touren. Ein Eintrag je Tour, Schlüssel = SHA-256 der Tour-id.
// Zugang: Der persönliche Schlüssel kommt einmal per POST /api/zugang und liegt danach als HttpOnly-Cookie im Browser.
// Auf dem Server steht nur sein SHA-256 in der Umgebungsvariable TOUREN_ZUGANG_SHA256, nie im Code.
// blobs.mjs ist @netlify/blobs in einer Datei, damit der Upload ohne npm auskommt
import {getStore} from './blobs.mjs';
import {createHash,timingSafeEqual} from 'node:crypto';

const MAX_TOUR=4e6,MAX_ZAHL=2000,JAHR=34560000;
const antwort=(status,daten,kopf={})=>{
  const h=new Headers({'cache-control':'private, no-store','x-content-type-options':'nosniff','x-robots-tag':'noindex',...(daten==null?{}:{'content-type':'application/json; charset=utf-8'})});
  for(const c of kopf.cookies||[])h.append('set-cookie',c);
  if(kopf.etag)h.set('x-stand',glatt(kopf.etag));
  return new Response(daten==null?null:JSON.stringify(daten),{status,headers:h});
};
const cookies=(wert,alter)=>[`__Host-wk=${wert}; Path=/; Max-Age=${alter}; Secure; HttpOnly; SameSite=Strict`,`wkz=${alter?1:''}; Path=/; Max-Age=${alter}; Secure; SameSite=Strict`];
function gilt(schluessel){
  const soll=process.env.TOUREN_ZUGANG_SHA256||'';
  if(!/^[0-9a-f]{64}$/.test(soll)||typeof schluessel!=='string'||schluessel.length<32||schluessel.length>200)return false;
  return timingSafeEqual(createHash('sha256').update(schluessel).digest(),Buffer.from(soll,'hex'));
}
// Verdichtete Antworten tragen den Stand als W/"…", zum Schreiben zählt nur der Teil danach
const glatt=e=>(e||'').replace(/^W\//,'');
const ausCookie=req=>(req.headers.get('cookie')||'').match(/(?:^|;\s*)__Host-wk=([^;]+)/)?.[1];

export default async req=>{
  const pfad=new URL(req.url).pathname.replace(/\/$/,''),m=req.method;
  // Eigener Kopf: fremde Seiten können ihn nicht ohne CORS-Freigabe mitschicken
  if(req.headers.get('x-wk')!=='1')return antwort(403,{fehler:'kopf'});
  if(pfad==='/api/zugang'){
    if(m==='DELETE')return antwort(204,null,{cookies:cookies('',0)});
    if(m!=='POST')return antwort(405,{fehler:'methode'});
    const {schluessel}=await req.json().catch(()=>({}))||{};
    return gilt(schluessel)?antwort(200,{ok:true},{cookies:cookies(schluessel,JAHR)}):antwort(401,{fehler:'zugang'});
  }
  const schluessel=ausCookie(req);
  if(!gilt(schluessel))return antwort(401,{fehler:'zugang'});
  const store=getStore({name:'touren',consistency:'strong'});
  if(pfad==='/api/touren'){
    if(m!=='GET')return antwort(405,{fehler:'methode'});
    const {blobs}=await store.list();
    // Cookie bei jedem Abgleich verlängern
    return antwort(200,{touren:blobs.map(b=>[b.key,glatt(b.etag)])},{cookies:cookies(schluessel,JAHR)});
  }
  const k=pfad.match(/^\/api\/touren\/([0-9a-f]{64})$/)?.[1];
  if(!k)return antwort(404,{fehler:'pfad'});
  if(m==='GET'){
    const e=await store.getWithMetadata(k,{type:'json'});
    return e?antwort(200,e.data,{etag:e.etag}):antwort(404,{fehler:'leer'});
  }
  if(m!=='PUT')return antwort(405,{fehler:'methode'});
  // Nur schreiben, wenn der Absender den aktuellen Stand kennt. So geht keine Änderung vom anderen Gerät verloren
  const stand=req.headers.get('x-stand'),text=await req.text();
  if(!stand)return antwort(428,{fehler:'stand'});
  if(text.length>MAX_TOUR)return antwort(413,{fehler:'groesse'});
  let d;try{d=JSON.parse(text)}catch{return antwort(400,{fehler:'json'})}
  const t=d?.tour,ok=d?.weg===true||typeof t?.id==='string'&&typeof t.n==='string'&&Array.isArray(t.p)&&Array.isArray(t.a)&&createHash('sha256').update(t.id).digest('hex')===k;
  if(!ok)return antwort(400,{fehler:'tour'});
  if(stand==='neu'&&(await store.list()).blobs.length>=MAX_ZAHL)return antwort(507,{fehler:'voll'});
  const r=await store.setJSON(k,d.weg?{weg:true}:{tour:t},stand==='neu'?{onlyIfNew:true}:{onlyIfMatch:stand});
  return r.modified?antwort(200,{ok:true},{etag:r.etag}):antwort(409,{fehler:'stand'});
};
export const config={path:['/api/zugang','/api/touren','/api/touren/:k']};
