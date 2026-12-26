/* Markierte Wanderwege Europas aus OpenStreetMap und amtlichen Quellen, als eigene Vektorkacheln in kleinen Paketen */
const satz=(M,basis,name,ord)=>{const PAK=new Map();let DA;
const da=async(b,z,x,y)=>{DA??=fetch(b+ord+'/da.json').then(r=>r.ok?r.json():Promise.reject(Error('Wege '+r.status))).catch(e=>{DA=null;throw e});const l=(await DA)[z]?.[x];if(!l)return false;for(let i=0;i<l.length;i+=2)if(y>=l[i]&&y<=l[i+1])return true;return false};
const paket=(b,z,x,y)=>{const k=z+'/'+x+'_'+y;let p=PAK.get(k);if(p){PAK.delete(k);PAK.set(k,p);return p}
 p=fetch(b+ord+'/'+k+'.bin').then(r=>r.ok?r.arrayBuffer():Promise.reject(Error('Wege '+r.status))).then(a=>{const v=new DataView(a),n=v.getUint16(0,true),s=2+n*13,m=new Map();for(let i=0,o=2;i<n;i++,o+=13)m.set(v.getUint8(o)+'/'+v.getUint16(o+1,true)+'/'+v.getUint16(o+3,true),new Uint8Array(a,s+v.getUint32(o+5,true),v.getUint32(o+9,true)));return m});
 p.catch(()=>PAK.delete(k));PAK.set(k,p);if(PAK.size>40)PAK.delete(PAK.keys().next().value);return p};
M.addProtocol(name,async q=>{const[z,x,y]=q.url.split('//')[1].split('/').map(Number),s=z>9?z-9:0,Z=z-s,X=x>>s,Y=y>>s;if(!await da(basis,Z,X,Y))return{data:new ArrayBuffer(0)};
  const t=(await paket(basis,Z,X,Y)).get(z+'/'+x+'/'+y);if(!t)return{data:new ArrayBuffer(0)};return{data:await new Response(new Blob([t]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()}});return name+'://{z}/{x}/{y}'};
export const wege=(M,b)=>satz(M,b,'wege','t'),gebiete=(M,b)=>satz(M,b,'gebiete','p');
