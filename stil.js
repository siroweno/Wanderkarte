/* Eigener Kartenstil. Daten: OpenStreetMap über OpenFreeMap (Schema OpenMapTiles), Höhen aus Terrarium-Kacheln */
import{GESTEIN}from'./gestein.js';
export const TAG={land:'#f3efe4',acker:'#f0ead6',wiese:'#e4ecc9',wald:'#c2d8a8',waldO:.95,busch:'#d5e2b8',fels:'#e2ddd3',geroell:'#e9e4da',eis:'#e8f3f7',sumpf:'#d5e2d3',sand:'#f2e6c6',ort:'#e6dfd3',park:'#5f8040',parkT:'#3f6a2c',
 wasser:'#9cc6d3',wasserL:'#7fb2c4',wasserT:'#2f6f86',haus:'#cfc4b3',hausR:'#bdb09c',
 schatten:'rgba(44,58,92,.56)',licht:'rgba(255,250,232,.62)',kante:'rgba(66,72,100,.22)',hoehe:'#9b7648',
 str:'#ffffff',strR:'#cdc3b2',haupt:'#fbe3a4',hauptR:'#d9b56b',auto:'#f3bf72',autoR:'#c98d3f',forst:'#a48a6a',pfad:'#7a5638',bahn:'#8b8578',grenze:'#9a7f94',
 weg:'#c23b1e',wegH:'#fffaf0',text:'#2d2a26',textL:'#6b6358',halo:'rgba(250,247,238,.92)',gipfel:'#4a3524',route:'#43379c',zug:'#b0126f',autoP:'#c96a00',boot:'#0876b8',karte:'#fffdf7',himmel:'#a9cbe0',horizont:'#f4ead6',nebel:'#efe7d8'};
export const NACHT={land:'#1b2226',acker:'#1d2526',wiese:'#1f2a27',wald:'#1a2f29',waldO:.95,busch:'#1f2c28',fels:'#2a2e33',geroell:'#282c30',eis:'#3a4d59',sumpf:'#1d2f2f',sand:'#2f2c25',ort:'#2a2c2e',park:'#6f9460',parkT:'#a5cc8f',
 wasser:'#173e4c',wasserL:'#2a6074',wasserT:'#8cc3d6',haus:'#3a3b3b',hausR:'#4a4a48',
 schatten:'rgba(0,4,12,.75)',licht:'rgba(170,196,214,.22)',kante:'rgba(0,0,0,.3)',hoehe:'#a88a62',
 str:'#4a4d4e',strR:'#14191c',haupt:'#7a6a43',hauptR:'#14191c',auto:'#96703a',autoR:'#14191c',forst:'#8a7759',pfad:'#b8977a',bahn:'#6f7274',grenze:'#8d7690',
 weg:'#ff7a4d',wegH:'#141a1d',text:'#eee7da',textL:'#b9b1a3',halo:'rgba(18,24,28,.9)',gipfel:'#f0dcbf',route:'#b3a8ff',zug:'#ff7cc4',autoP:'#ffb04d',boot:'#5cc3ff',karte:'#222b30',himmel:'#0d1b2a',horizont:'#2b3a4a',nebel:'#1f2a33'};
// Reliefkarte wie ein gedrucktes Plakat: cremefarbenes Papier, kräftige Farben, lange Schatten (Schattierung aus papier-werk.js)
export const PAPIER={...TAG,papier:true,land:'#ece5d6',acker:'#ece4cd',wiese:'#dfe0bd',wald:'#b9c596',waldO:.75,busch:'#d3d3a9',fels:'#dccfc0',geroell:'#e3d8ca',eis:'#fbfbf8',sumpf:'#d3dccb',sand:'#efdfb8',ort:'#ddd3c2',park:'#6f7f4c',
 wasser:'#e4e1d6',wasserNah:'#a3c3ca',wasserL:'#8fa9ad',wasserT:'#5d777c',haus:'#c7b9a5',hausR:'#a89a86',hoehe:'#7a5a3c',
 str:'#fbf7ec',strR:'#b9ac98',haupt:'#f1dcae',hauptR:'#b99a66',auto:'#e3b780',autoR:'#a57c48',weg:'#b3200f',wegH:'#fff8ea',text:'#2b2320',textL:'#5e5349',halo:'rgba(241,235,221,.92)',gipfel:'#3b2a22',grenze:'#6d5a63',himmel:'#cfc8b8',horizont:'#ece5d6',nebel:'#ece5d6'};
const z=(...a)=>['interpolate',['exponential',1.5],['zoom'],...a],li=(...a)=>['interpolate',['linear'],['zoom'],...a],ist=(k,...v)=>['match',['get',k],v,true,false];
const N=['coalesce',['get','name:latin'],['get','name_int'],['get','name']],alle=(...a)=>['all',...a];
export const hatI=i=>['==',['get','i'],i];
export function stil(p,o){const Q='osm',L=[],add=(id,type,sl,x)=>L.push({id,type,...(sl?{source:Q,'source-layer':sl}:{}),...x});
 const flaeche=(id,sl,f,c,op=1,x={})=>add(id,'fill',sl,{filter:f,paint:{'fill-color':c,'fill-opacity':op,'fill-antialias':false},...x});
 const linie=(id,sl,f,c,w,x={},pa={},la={})=>add(id,'line',sl,{filter:f,layout:{'line-cap':'round','line-join':'round',...la},paint:{'line-color':c,'line-width':w,...pa},...x});
 const text=(id,sl,f,la,pa,x={})=>add(id,'symbol',sl,{filter:f,layout:{'text-font':['Regular'],'text-field':N,'text-max-width':8,...la},paint:{'text-color':p.text,'text-halo-color':p.halo,'text-halo-width':1.6,'text-halo-blur':.4,...pa},...x});
 add('grund','background',null,{paint:{'background-color':p.land}});
 // Gesteinsfarben: aus der Ferne kräftig, von Nahem zart, weil die Vorlage nur im Maßstab 1:5 Mio. stimmt
 const geo=()=>L.push({id:'gestein',type:'fill',source:'gestein','source-layer':'g',paint:{'fill-color':['match',['get','g'],...GESTEIN.flatMap(([k,c])=>[k,c]),p.land],'fill-opacity':li(8.5,.92,10,.62,11,.36,13,.2),'fill-antialias':false}});
 if(p.papier)geo();
 flaeche('acker','landcover',ist('class','farmland'),p.acker,p.papier?li(9,0,12,.5):1);
 flaeche('wiese','landcover',ist('class','grass'),['match',['get','subclass'],['scrub','heath','shrubbery'],p.busch,p.wiese],p.papier?li(9.5,0,11.5,.7):1);
 flaeche('ort','landuse',ist('class','residential','commercial','industrial','retail','suburb','quarter','neighbourhood'),p.ort,li(8,.5,12,.9));
 flaeche('wald','landcover',ist('class','wood'),p.wald,p.papier?li(9.5,0,11,.5,12.5,.85):li(6,p.waldO*.6,10,p.waldO));
 flaeche('sumpf','landcover',ist('class','wetland'),p.sumpf);flaeche('sand','landcover',ist('class','sand'),p.sand);
 flaeche('fels','landcover',ist('class','rock'),['match',['get','subclass'],['scree','shingle'],p.geroell,p.fels],p.papier?li(9.5,0,12,.4):1);
 flaeche('eis','landcover',ist('class','ice'),p.eis);
 const see=()=>flaeche('wasser','water',['!=',['get','brunnel'],'tunnel'],p.wasserNah?['interpolate',['linear'],['zoom'],8,p.wasser,10.5,p.wasserNah]:p.wasser,1);
 // Auf Papier fällt der Schatten der Küsten aufs Meer, sonst liegt das Wasser über der Schattierung
 if(p.papier){see();L.push({id:'relief',type:'raster',source:'papier',paint:{'raster-resampling':'linear','raster-fade-duration':250}})}
 else{L.push({id:'relief',type:'hillshade',source:'dem',layout:{},paint:{'hillshade-method':'igor','hillshade-exaggeration':li(5,.34,9,.5,12,.62,15,.5),'hillshade-shadow-color':p.schatten,'hillshade-highlight-color':p.licht,'hillshade-accent-color':p.kante,'hillshade-illumination-direction':320}});see()}
 linie('bach','waterway',alle(['!=',['get','class'],'river'],['!=',['get','brunnel'],'tunnel']),p.wasserL,z(12,.6,14,1.1,18,5),{minzoom:11},{'line-opacity':['case',['==',['get','intermittent'],1],.55,1]});
 linie('fluss','waterway',alle(ist('class','river'),['!=',['get','brunnel'],'tunnel']),p.wasserL,z(7,.6,10,1.2,14,3.2,18,12));
 if(o.hoehen){const ix=['==',['%',['get','ele'],['step',['zoom'],1000,11.5,500,12.5,200,13.5,100]],0];
  L.push({id:'hoehe',type:'line',source:'hoehen','source-layer':'h',minzoom:11.5,filter:['==',['get','level'],0],paint:{'line-color':p.hoehe,'line-width':li(12,.4,15,.8),'line-opacity':li(11.5,0,12.2,.3,15,.42)}},
   {id:'hoeheI',type:'line',source:'hoehen','source-layer':'h',minzoom:11.5,filter:['>',['get','level'],0],paint:{'line-color':p.hoehe,'line-width':li(12,.8,15,1.4),'line-opacity':li(11.5,0,12.2,.45,15,.6)}})}
 // Schutzgebiete: Fläche fast unsichtbar, dient auch zum Antippen
 if(o.gebiete){const G={source:'gebiete','source-layer':'gb'};L.push({id:'gebF',type:'fill',...G,minzoom:5,filter:ist('a','n','b','p','s','w','l','e'),paint:{'fill-color':p.park,'fill-antialias':false,'fill-opacity':['match',['get','a'],'n',.1,['b','p'],.035,0]}},
  {id:'gebL',type:'line',...G,minzoom:6,filter:ist('a','n','b','p','s'),layout:{'line-join':'round'},paint:{'line-color':p.park,'line-width':li(6,.8,12,2.2),'line-offset':li(6,.4,12,1.1),'line-opacity':['interpolate',['linear'],['zoom'],6,['match',['get','a'],'n',.5,0],8,['match',['get','a'],'n',.55,['b','p'],.35,0],10.5,['match',['get','a'],'n',.55,['b','p'],.35,0],11.5,['match',['get','a'],'n',.55,['b','p'],.35,.32]]}},
  {id:'gebA',type:'fill',...G,filter:hatI(-1),paint:{'fill-color':p.park,'fill-opacity':.2}},{id:'gebAL',type:'line',...G,filter:hatI(-1),layout:{'line-join':'round'},paint:{'line-color':p.parkT,'line-width':li(5,1.6,12,3.4)}})}
 add('haus','fill','building',{minzoom:13.5,paint:{'fill-color':p.haus,'fill-outline-color':p.hausR,'fill-opacity':li(13.5,0,14.5,1)}});
 // Straßen: ruhig, erst Rand, dann Füllung
 const T='transportation',offen=['!=',['get','brunnel'],'tunnel'],S=[['neben',ist('class','service'),14,z(14,.8,18,9),p.str,p.strR],['klein',ist('class','minor'),12,z(12,.7,14,2.4,18,15),p.str,p.strR],['mittel',ist('class','tertiary','secondary'),9,z(9,.7,12,2,14,4,18,19),p.str,p.strR],['haupt',ist('class','primary','trunk'),7,z(7,.8,10,1.8,14,5.5,18,22),p.haupt,p.hauptR],['auto',ist('class','motorway'),5,z(5,.8,8,1.8,12,4,14,6.5,18,26),p.auto,p.autoR]];
 linie('tunnel',T,alle(['==',['get','brunnel'],'tunnel'],ist('class','minor','tertiary','secondary','primary','trunk','motorway')),p.strR,z(9,.6,14,2.4,18,10),{minzoom:10},{'line-dasharray':[2,1.5],'line-opacity':.7},{'line-cap':'butt'});
 const RB={neben:z(14,1.8,18,11),klein:z(12,1.1,14,3.6,18,17),mittel:z(9,1.1,12,3.2,14,5.4,18,21.5),haupt:z(7,1.2,10,2.8,14,7.2,18,25),auto:z(5,1.2,8,2.8,12,5.6,14,8.4,18,29)};
 for(const[i,f,mz,w,c,r]of S)linie(i+'R',T,alle(f,offen),r,RB[i],{minzoom:mz});
 for(const[i,f,mz,w,c]of S)linie(i,T,alle(f,offen),c,w,{minzoom:mz});
 linie('bahnG',T,alle(ist('class','rail'),offen),p.bahn,z(9,.6,14,1.6,18,4),{minzoom:9});linie('bahnS',T,alle(ist('class','rail'),offen),p.land,z(13,.7,18,2.4),{minzoom:13},{'line-dasharray':[4,4]},{'line-cap':'butt'});
 linie('seil',T,ist('class','aerialway'),p.text,z(11,.7,16,1.6),{minzoom:11},{'line-opacity':.6});
 linie('forst',T,alle(ist('class','track'),offen),p.forst,z(12,.5,14,1.3,18,5),{minzoom:12},{'line-dasharray':[5,1.6],'line-opacity':.85},{'line-cap':'butt'});
 linie('pfad',T,alle(ist('class','path'),['!',ist('subclass','cycleway','pedestrian')],['!=',['get','indoor'],1]),p.pfad,z(13,.7,14,1.2,18,3.4),{minzoom:13},{'line-dasharray':[2.4,1.7]},{'line-cap':'butt'});
 linie('grenze','boundary',alle(['==',['get','admin_level'],2],['!=',['get','maritime'],1]),p.grenze,li(3,.8,10,2),{},{'line-dasharray':[5,2,1,2],'line-opacity':.75},{'line-cap':'butt'});
 // markierte Wanderwege, Nebenwege in sehr dichten Gegenden (d=1) erst von Nahem
 const ENG=['==',['get','d'],1];
 if(o.wege!==false){const W={source:'wege','source-layer':'w'},b=['match',['get','k'],1,1.35,2,1.2,3,1,.85];
  L.push({id:'wegH',type:'line',...W,minzoom:10,layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':p.wegH,'line-width':['interpolate',['linear'],['zoom'],9,['*',b,1.6],12,['*',b,3.6],15,['*',b,6.4],18,['*',b,10]],'line-opacity':li(10,0,11.2,['case',ENG,0,.75],11.7,['case',ENG,0,.75],12.5,.75)}},
   {id:'weg',type:'line',...W,minzoom:8.5,layout:{'line-cap':'round','line-join':'round','line-sort-key':['-',0,['get','k']]},paint:{'line-color':p.weg,'line-width':['interpolate',['linear'],['zoom'],5,['*',b,.45],9,['*',b,.8],12,['*',b,1.7],15,['*',b,3],18,['*',b,5]],'line-opacity':['interpolate',['linear'],['zoom'],8.5,0,9.3,['match',['get','k'],1,.85,2,.85,0],10,['match',['get','k'],1,.92,2,.92,3,.8,0],11,['match',['get','k'],1,1,2,1,3,.95,['case',ENG,0,.85]],11.7,['match',['get','k'],1,1,2,1,3,.95,['case',ENG,0,.85]],12.5,['match',['get','k'],1,1,2,1,3,.95,.85]]}})
  // schwere Wege über die roten Linien: alpin gestrichelt, Klettersteig dunkel mit Sprossen
  const ST={source:'wege','source-layer':'s',minzoom:10.3},auf=li(10.3,0,11,1);
  L.push({id:'wegS0',type:'line',...ST,layout:{'line-cap':'butt','line-join':'round'},paint:{'line-color':p.wegH,'line-width':li(9.5,1.6,12,4.2,15,7.4,18,12),'line-opacity':auf}},
   {id:'wegS1',type:'line',...ST,filter:['==',['get','a'],1],layout:{'line-cap':'butt','line-join':'round'},paint:{'line-color':p.weg,'line-width':li(9.5,1,12,2,15,3.4,18,5.4),'line-dasharray':[2,1.3],'line-opacity':auf}},
   {id:'wegS2',type:'line',...ST,filter:['==',['get','a'],2],layout:{'line-cap':'butt','line-join':'round'},paint:{'line-color':p.text,'line-width':li(9.5,.7,12,1.2,15,1.8,18,2.6),'line-opacity':auf}},
   {id:'wegS3',type:'line',...ST,filter:['==',['get','a'],2],minzoom:10.5,layout:{'line-cap':'butt','line-join':'round'},paint:{'line-color':p.text,'line-width':li(10.5,3.4,12,5.4,15,9,18,14),'line-dasharray':[.22,.7],'line-opacity':auf}})}
 if(o.hoehen)L.push({id:'hoeheT',type:'symbol',source:'hoehen','source-layer':'h',minzoom:13,filter:['>',['get','level'],0],layout:{'symbol-placement':'line','text-field':['to-string',['get','ele']],'text-font':['Regular'],'text-size':10,'text-padding':30,'symbol-spacing':420},paint:{'text-color':p.hoehe,'text-halo-color':p.halo,'text-halo-width':1.2}});
 // Schrift
 text('bachT','waterway',['has','name'],{'symbol-placement':'line','text-font':['Italic'],'text-size':li(12,10.5,16,13),'text-letter-spacing':.06,'symbol-spacing':420},{'text-color':p.wasserT,'text-halo-width':1.1},{minzoom:12});
 if(o.wege!==false)L.push({id:'wegT',type:'symbol',source:'wege','source-layer':'w',minzoom:11.5,filter:alle(['!=',['get','n'],''],['<=',['get','k'],['step',['zoom'],2,12.5,3,13.5,4]]),layout:{'symbol-placement':'line','text-field':['get','n'],'text-font':['SemiBold'],'text-size':li(12,10,16,12.5),'text-offset':[0,-.95],'symbol-spacing':480,'text-padding':12,'text-max-angle':30},paint:{'text-color':p.weg,'text-halo-color':p.halo,'text-halo-width':1.7}});
 if(o.wege!==false)L.push({id:'wegST',type:'symbol',source:'wege','source-layer':'s',minzoom:12.5,filter:['==',['get','a'],2],layout:{'symbol-placement':'line-center','text-field':'Klettersteig','text-font':['SemiBold'],'text-size':li(12,10.5,16,12.5),'text-offset':[0,-1.15],'text-padding':30,'text-max-angle':40},paint:{'text-color':p.text,'text-halo-color':p.halo,'text-halo-width':1.8}});
 text('strT','transportation_name',ist('class','minor','tertiary','secondary','primary'),{'symbol-placement':'line','text-size':li(14,10,17,12.5)},{'text-color':p.textL},{minzoom:14.5});
 text('seeT','water_name',true,{'text-font':['Italic'],'text-size':li(5,11,10,13,14,15),'text-letter-spacing':.08,'text-max-width':7},{'text-color':p.wasserT,'text-halo-width':1.1});
 const Z=['step',['zoom'],5,6,6,7,7,8,8,9,9,10,10,11,11,12,12,13,13],gt=(id,arten,mz,x,s)=>L.push({id,type:'symbol',source:'gebiete','source-layer':'gt',minzoom:mz,filter:alle(ist('a',...arten),['<=',['get','z'],Z]),layout:{'text-field':['get','n'],'text-font':['SemiBoldItalic'],'text-size':s,'text-max-width':8.5,'text-padding':8,'symbol-sort-key':['-',0,['get','f']],...x},paint:{'text-color':p.parkT,'text-halo-color':p.halo,'text-halo-width':1.7}});
  if(o.gebiete)gt('gebS',['s','w','l','e'],9,{'icon-image':'baum','icon-size':.72,'text-anchor':'top','text-offset':[0,.62],'text-optional':true,'icon-padding':10},li(10,10.5,14,12.5));
 const g=(id,f,mz,s)=>text(id,'mountain_peak',f,{'icon-image':['match',['get','class'],'saddle','sattel','gipfel'],'icon-size':s,'icon-allow-overlap':false,'text-font':['SemiBold'],'text-field':['format',N,{},['case',['has','ele'],['concat','\n',['to-string',['round',['get','ele']]]],''],{'font-scale':.88,'text-font':['literal',['Regular']]}],'text-size':li(9,10.5,14,12.5,17,14),'text-anchor':'top','text-offset':[0,.55],'text-optional':true,'symbol-sort-key':['-',0,['coalesce',['get','ele'],0]],'text-padding':4,'text-line-height':1.05},{'text-color':p.gipfel},{minzoom:mz});
 g('gipfel1',alle(ist('class','peak','volcano'),['has','name'],['<=',['coalesce',['get','rank'],9],['step',['zoom'],1,10,2,11,4,12,9]]),9,.8);g('gipfel2',alle(ist('class','peak','volcano','saddle'),['has','name']),13,.9);
 text('bahnT','poi',alle(ist('class','railway'),ist('subclass','station','halt')),{'icon-image':'bahn','icon-size':.9,'text-anchor':'top','text-offset':[0,.8],'text-size':11,'text-optional':true},{'text-color':p.textL},{minzoom:12.5});
 text('busT','poi',alle(ist('class','bus'),ist('subclass','bus_stop','bus_station')),{'icon-image':'bus','icon-size':.75,'text-field':''},{},{minzoom:15});
 text('parkpl','poi',ist('subclass','parking'),{'icon-image':'parken','icon-size':.85,'text-anchor':'top','text-offset':[0,.8],'text-size':10.5,'text-optional':true},{'text-color':p.textL},{minzoom:13.5});
 text('blick','poi',ist('subclass','viewpoint'),{'icon-image':'blick','icon-size':.85,'text-font':['Italic'],'text-anchor':'top','text-offset':[0,.8],'text-size':10.5,'text-optional':true},{'text-color':p.textL},{minzoom:13.5});
 const ort=(id,f,mz,mx,s,fo,x={},pa={})=>text(id,'place',f,{'text-font':[fo],'text-size':s,'symbol-sort-key':['coalesce',['get','rank'],20],'text-padding':6,...x},pa,{minzoom:mz,...(mx?{maxzoom:mx}:{})});
 ort('flur',ist('class','locality','isolated_dwelling','hamlet','suburb','neighbourhood','quarter','island','islet'),13,null,li(13,10.5,16,13),'Regular',{},{'text-color':p.textL});
 ort('dorf',ist('class','village'),10.5,null,li(10,10.5,14,14),'Regular');
 if(o.gebiete)gt('gebT',['n','b','p'],5.5,{'icon-image':'baum','text-variable-anchor-offset':['top',[0,.8],'bottom',[0,-.8],'left',[.95,0],'right',[-.95,0]],'text-justify':'auto','icon-padding':2},li(6,11.5,11,14))
 ort('kstadt',ist('class','town'),7.5,null,li(7,10.5,10,13,14,17),'SemiBold');ort('stadt',ist('class','city'),5,14,li(5,11.5,8,14,12,20),'SemiBold');
 ort('land',ist('class','country'),2,7,li(2,10,6,14),'SemiBold',{'text-transform':'uppercase','text-letter-spacing':.14},{'text-color':p.textL});
 return{version:8,glyphs:o.basis+'g/{fontstack}/{range}.pbf',
  sources:{osm:{type:'vector',url:'https://tiles.openfreemap.org/planet'},dem:{type:'raster-dem',tiles:[o.dem],tileSize:512,maxzoom:o.demMax||12,encoding:'terrarium'},...(p.papier?{papier:{type:'raster',tiles:[o.papier],tileSize:512,maxzoom:o.demMax||12},gestein:{type:'vector',tiles:[o.gestein],maxzoom:6,attribution:'Gestein © <a href="https://www.bgr.bund.de/igme5000">BGR</a> IGME5000, verändert'}}:{}),...(o.hoehen?{hoehen:{type:'vector',tiles:[o.hoehen],maxzoom:15}}:{}),...(o.wege!==false?{wege:{type:'vector',tiles:[o.wege],minzoom:8,maxzoom:11}}:{}),...(o.gebiete?{gebiete:{type:'vector',tiles:[o.gebiete],minzoom:5,maxzoom:10}}:{})},
  sky:{'sky-color':p.himmel,'horizon-color':p.horizont,'fog-color':p.nebel,'fog-ground-blend':.7,'horizon-fog-blend':.6,'sky-horizon-blend':.7,'atmosphere-blend':0},light:{anchor:'map',intensity:.3},layers:L}}
// Kleine Zeichen auf der Karte
export function zeichen(map,p){const m=(n,f,g=22)=>{const r=2,c=document.createElement('canvas');c.width=c.height=g*r;const k=c.getContext('2d');k.scale(r,r);f(k,g);if(map.hasImage(n))map.removeImage(n);map.addImage(n,k.getImageData(0,0,g*r,g*r),{pixelRatio:r})};
 m('gipfel',k=>{k.beginPath();k.moveTo(7,1.8);k.lineTo(12.6,12);k.lineTo(1.4,12);k.closePath();k.lineJoin='round';k.lineWidth=2.4;k.strokeStyle=p.halo;k.stroke();k.fillStyle=p.gipfel;k.fill()},14);
 m('baum',k=>{k.beginPath();k.arc(11,11,10,0,7);k.fillStyle=p.halo;k.fill();k.beginPath();k.arc(11,11,8.6,0,7);k.fillStyle=p.parkT;k.fill();k.fillStyle=p.land;k.beginPath();k.moveTo(11,4.6);k.lineTo(15,10);k.lineTo(13.3,10);k.lineTo(16,14);k.lineTo(6,14);k.lineTo(8.7,10);k.lineTo(7,10);k.closePath();k.fill();k.fillRect(10.2,14,1.6,2.6)});
 m('sattel',k=>{k.lineCap='round';const l=(w,s)=>{k.lineWidth=w;k.strokeStyle=s;k.beginPath();k.moveTo(2.5,3);k.quadraticCurveTo(5,8,2.5,11);k.moveTo(11.5,3);k.quadraticCurveTo(9,8,11.5,11);k.stroke()};l(4,p.halo);l(1.8,p.gipfel)},14);
 const s=(n,f)=>m(n,k=>{k.beginPath();k.roundRect(2,2,18,18,5);k.fillStyle=p.halo;k.fill();k.beginPath();k.roundRect(3.2,3.2,15.6,15.6,4);k.fillStyle=p.textL;k.fill();k.fillStyle=k.strokeStyle=p.land;k.lineWidth=1.7;k.lineCap=k.lineJoin='round';f(k)});
 s('parken',k=>{k.beginPath();k.moveTo(9,15);k.lineTo(9,7);k.lineTo(11.6,7);k.arc(11.6,9.4,2.4,-Math.PI/2,Math.PI/2);k.lineTo(9,11.8);k.stroke()});
 s('bus',k=>{k.beginPath();k.roundRect(6.5,6,9,8,1.6);k.stroke();k.beginPath();k.moveTo(6.5,10.4);k.lineTo(15.5,10.4);k.moveTo(8.4,14.4);k.lineTo(8.4,15.6);k.moveTo(13.6,14.4);k.lineTo(13.6,15.6);k.stroke()});
 s('bahn',k=>{k.beginPath();k.roundRect(7,5.6,8,8,2.4);k.stroke();k.beginPath();k.moveTo(7,10);k.lineTo(15,10);k.moveTo(9,13.8);k.lineTo(7.4,16);k.moveTo(13,13.8);k.lineTo(14.6,16);k.stroke()});
 s('blick',k=>{k.beginPath();k.moveTo(5.4,11);k.quadraticCurveTo(11,5.6,16.6,11);k.quadraticCurveTo(11,16.4,5.4,11);k.stroke();k.beginPath();k.arc(11,11,1.6,0,7);k.fill()})}
