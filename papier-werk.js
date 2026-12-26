/* Rechnet das Papierrelief: überhöhtes Gelände, Licht aus Nordwest, lange weiche Schlagschatten, dunklere Täler.
   Ergebnis je Kachel: dunkle oder helle Pixel mit Deckkraft, ebene Flächen bleiben durchsichtig.
   Der Rand für Schatten von nebenan kommt aus der gröberen Stufe, die ist beim Hineinzoomen meist schon da. */
import{kachel}from'./hoehen.js';
const UE=.48,MAS=1.3,T=512,R=128,N=T+2*R,NN=N*N,H=new Map(),weg=new Set(),OFF=3000;
const h=new Float32Array(NN),S=new Float32Array(NN),D=new Float32Array(NN),X=new Float32Array(NN),Y=new Float32Array(NN),LS=new Float32Array(NN),tmp=new Float32Array(NN);
const cv=new OffscreenCanvas(T,T),kx=cv.getContext('2d',{willReadFrequently:true});
// Höhen als Uint16 in Schritten von 0,2 m
const lade=(z,x,y)=>{const k=z+'/'+x+'/'+y;let p=H.get(k);if(p){H.delete(k);H.set(k,p);return p}
 p=kachel(z,x,y).then(async b=>{if(!b)return null;const m=await createImageBitmap(b,{colorSpaceConversion:'none',premultiplyAlpha:'none'});kx.globalCompositeOperation='copy';kx.drawImage(m,0,0,T,T);m.close();
  const d=kx.getImageData(0,0,T,T).data,a=new Uint16Array(T*T);for(let i=0,j=0;i<a.length;i++,j+=4)a[i]=Math.max(0,Math.min(65535,(d[j]*256+d[j+1]+d[j+2]/256-32768+OFF)*5));return a});
 p.catch(()=>H.delete(k));H.set(k,p);if(H.size>48)H.delete(H.keys().next().value);return p};
// Kastenfilter, zweimal angewandt annähernd weich
const kasten=(q,z,r)=>{const f=1/(2*r+1);for(let y=0;y<N;y++){const o=y*N;let s=q[o]*(r+1);for(let i=1;i<=r;i++)s+=q[o+i];for(let x=0;x<N;x++){tmp[o+x]=s*f;s+=q[o+Math.min(N-1,x+r+1)]-q[o+Math.max(0,x-r)]}}
 const c=new Float32Array(N);for(let i=-r;i<=r;i++){const o=Math.max(0,i)*N;for(let x=0;x<N;x++)c[x]+=tmp[o+x]}
 for(let y=0;y<N;y++){const o=y*N,a=Math.min(N-1,y+r+1)*N,b=Math.max(0,y-r)*N;for(let x=0;x<N;x++){z[o+x]=c[x]*f;c[x]+=tmp[a+x]-tmp[b+x]}}};
// Sonnen: Versatz nach Westen je Zeile und Höhe über dem Horizont; mehrere zusammen machen den Schattenrand weich
const SO=[[.98,.62],[.84,.74],[.7,.56],[.56,.68],[.77,.86],[.63,1]];
function schatten(){LS.fill(0);for(const[dx,t]of SO){const w=Math.hypot(1,dx),fall=t*w;S.set(h.subarray(0,N));D.fill(0,0,N);
  for(let y=1;y<N;y++){const o=y*N,v=o-N;for(let x=0;x<N;x++){const a=x?v+x-1:v+x,b=v+x,s0=S[b]+(S[a]-S[b])*dx,d0=D[b]+(D[a]-D[b])*dx,s=s0-fall*(1+d0/70),g=h[o+x];
   if(s>g){S[o+x]=s;D[o+x]=d0+w;const u=(s-g)/(1.2+d0*.06);LS[o+x]+=u>1?1:u}else{S[o+x]=g;D[o+x]=0}}}}
 const f=1/SO.length;for(let i=0;i<NN;i++)LS[i]*=f;kasten(LS,LS,2)}
async function rechne(id,z,x,y){const n=2**z,wx=v=>((v%n)+n)%n;const jobs=[lade(z,x,y)];
 // vier Kacheln der gröberen Stufe rund um diese
 const pz=z-1,ph=2**Math.max(0,pz),x0=(x*T-R)/2,y0=(y*T-R)/2,px=Math.floor(x0/T),py=Math.floor(y0/T);
 for(const[i,j]of[[0,0],[1,0],[0,1],[1,1]])jobs.push(z<1||py+j<0||py+j>=ph?null:lade(pz,((px+i)%ph+ph)%ph,py+j).catch(()=>null));
 const[m,...G]=await Promise.all(jobs);if(!m)throw Object.assign(new Error('keine Höhen'),{status:404});if(weg.delete(id))return null;
 const lat=Math.atan(Math.sinh(Math.PI*(1-2*(y+.5)/n))),mpp=40075017*Math.cos(lat)/T/n,ue=Math.max(1,1.15*2**((12-z)*UE)),k=ue/mpp/5,see=OFF*5;
 const e=(gx,gy)=>{const i=gx>=T?1:0,j=gy>=T?1:0,g=G[i+2*j];return g?g[(gy-j*T)*T+gx-i*T]:-1};
 const hoch=v=>(v<see?see:v)-see;
 for(let r=0;r<N;r++){const iy=r-R,innen=iy>=0&&iy<T,gy=y0+r/2-.25-py*T,ya=Math.max(0,Math.floor(gy)),fy=Math.max(0,gy-ya),yb=Math.min(2*T-1,ya+1);
  for(let c=0;c<N;c++){const ix=c-R;let v;if(innen&&ix>=0&&ix<T)v=m[iy*T+ix];
   else{const gx=x0+c/2-.25-px*T,xa=Math.max(0,Math.floor(gx)),fx=Math.max(0,gx-xa),xb=Math.min(2*T-1,xa+1),a=e(xa,ya),b=e(xb,ya),q=e(xa,yb),s=e(xb,yb);
    if(a<0||b<0||q<0||s<0)v=m[Math.min(T-1,Math.max(0,iy))*T+Math.min(T-1,Math.max(0,ix))];else v=(a*(1-fx)+b*fx)*(1-fy)+(q*(1-fx)+s*fx)*fy}
   h[r*N+c]=hoch(v)*k}}
 // Von Weitem ganze Gebirge anheben, damit sie wie auf einem Reliefmodell als Block stehen und ins Flachland Schatten werfen
 const mas=Math.max(0,Math.min(1,(11-z)/4))*MAS;if(mas){kasten(h,Y,14);kasten(Y,Y,14);for(let i=0;i<NN;i++)h[i]+=Y[i]*mas}
 schatten();kasten(h,X,7);kasten(X,X,7);kasten(h,Y,30);kasten(Y,Y,30);
 const tief=z<9?1:z<10?.88:z<11?.78:.72; // von Nahem hellere Schatten, damit Wege darin lesbar bleiben
 const im=new ImageData(T,T),o=im.data,LX=-.52,LY=-.6,LZ=.608;
 for(let r=0;r<T;r++)for(let c=0;c<T;c++){const i=(r+R)*N+c+R,gx=(h[i+1]-h[i-1])*.5,gy=(h[i+N]-h[i-N])*.5,l=1/Math.sqrt(1+gx*gx+gy*gy),
   li=Math.max(0,(-gx*LX-gy*LY+LZ)*l)/LZ,ao=Math.max(-1,Math.min(1,(h[i]-X[i])/9))*.16+Math.max(-1,Math.min(1,(h[i]-Y[i])/26))*.2,sh=LS[i],
   v=.36*(.55+.45*l)+.64*li*(1-sh)+ao*(1-.4*sh),j=(r*T+c)*4;
  if(v<1){const a=Math.min(.86,(1-v)*.98)*tief;o[j]=34;o[j+1]=24;o[j+2]=38;o[j+3]=a*255}else{o[j]=255;o[j+1]=250;o[j+2]=236;o[j+3]=Math.min(.6,(v-1)*.75)*255}}
 return createImageBitmap(im)}
onmessage=({data:{id,z,x,y,ab}})=>{if(ab){weg.add(id);return}
 rechne(id,z,x,y).then(b=>b&&postMessage({id,bild:b},[b]),f=>{weg.delete(id);postMessage({id,fehler:String(f.message||f),status:f.status||(/\b404\b/.test(f.message)?404:undefined)})})};
