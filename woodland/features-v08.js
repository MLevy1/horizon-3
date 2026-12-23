import * as T from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import {CHUNK,SIZE,trailWidth,rockiness,wet,clearing,rng,smooth,clamp} from './world.js';
import {pathDistance,routes} from './land-v07.js';
import {renderedHeight,terrainHeight,bankZone} from './hydro-v08.js';
import {bridgeAt} from './bridge-v08.js';
import {habitatFields} from './habitat-v07.js';
const TAU=2*Math.PI,V=(x,y,z)=>new T.Vector3(x,y,z);
export function pointSegment(x,z,a,b){
 const dx=b.x-a.x,dz=b.z-a.z,t=clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1),0,1);
 return Math.hypot(x-a.x-dx*t,z-a.z-dz*t);
}
const pos=(x,z)=>({x,z});
function samples(a,b,fn){const n=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/.45);for(let i=0;i<=n;i++){let t=i/Math.max(n,1);if(!fn(a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t))return false;}return true;}
export function makeFeatures(ch,near){
 const r=rng(516571+Math.imul(ch.x,7283)+Math.imul(ch.z,19937)),logs=[],rocks=[],roots=[],tread=[];
 const x0=ch.x*CHUNK,z0=ch.z*CHUNK,trees=near.flatMap(c=>c.data.trees);
 // Older and wetter stands accumulate more coarse woody debris. Keep the whole trunk off the tread.
 for(let i=0;i<26&&logs.length<3;i++){
  let x=x0+5+r()*22,z=z0+5+r()*22,theta=r()*TAU,len=2.7+r()*5.9,rad=.10+r()**1.35*.29;
  const f=habitatFields(x,z);
  if(r()>(.08+.32*f.maturity+.29*f.hollow)*(1-.95*f.meadow)*(1-.62*f.open)*(1-.55*f.prairie))continue;
  const a=pos(x-Math.cos(theta)*len*.5,z-Math.sin(theta)*len*.5),b=pos(x+Math.cos(theta)*len*.5,z+Math.sin(theta)*len*.5);
  if(!samples(a,b,(u,v)=>pathDistance(u,v)>trailWidth(u,v)+rad+.58&&!bankZone(u,v,rad+.65)&&!bridgeAt(u,v,rad+.30)))continue;
  if(trees.some(t=>pointSegment(t.x,t.z,a,b)<t.radius+rad+.13))continue;
  if(near.some(c=>c.data.rocks.some(t=>t.s>.55&&pointSegment(t.x,t.z,a,b)<t.radius+rad)))continue;
  if(logs.some(t=>pointSegment(x,z,t.a,t.b)<3||pointSegment(t.a.x,t.a.z,a,b)<1||pointSegment(t.b.x,t.b.z,a,b)<1))continue;
  logs.push({a,b,x,z,rad,len,theta,seed:Math.floor(r()*1e8),decay:clamp(r()*.65+.35*f.moisture,0,1),physical:rad>.16});
 }
 // Bedrock is clustered on the existing rocky rise and on occasional steep slopes.
 for(let i=0;i<22&&rocks.length<3;i++){
  const x=x0+3+r()*26,z=z0+3+r()*26,slope=Math.hypot(terrainHeight(x+.5,z)-terrainHeight(x-.5,z),terrainHeight(x,z+.5)-terrainHeight(x,z-.5));
  const f=habitatFields(x,z),chance=(.014+.63*smooth(.16,.88,f.stone)+.14*smooth(.20,.48,slope))*(1-.86*f.meadow)*(1-.55*f.hollow);
  const sx=.65+r()**1.5*1.5,sz=sx*(.48+r()*.43),h=.25+r()*.75,rad=Math.max(sx,sz);
  if(r()>chance||bankZone(x,z,rad+.45)||bridgeAt(x,z,rad+.2)||f.meadow>.72||pathDistance(x,z)<trailWidth(x,z)+rad+.65||trees.some(t=>Math.hypot(t.x-x,t.z-z)<rad+t.radius+.15)||logs.some(t=>pointSegment(x,z,t.a,t.b)<rad+t.rad)||rocks.some(t=>Math.hypot(x-t.x,z-t.z)<rad+t.rad))continue;
  rocks.push({x,z,y:renderedHeight(x,z),sx,sz,h,rad,theta:r()*TAU,seed:Math.floor(r()*1e8),physical:true});
 }
 // Exposed roots are connected to real mature trees; favor downhill and near-trail specimens.
 for(const t of ch.data.trees){
  if(t.kind===4||t.radius<.24||r()>.15+.28*habitatFields(t.x,t.z).stone+.29*(1-smooth(2,8,pathDistance(t.x,t.z))))continue;
  let count=2+Math.floor(r()*3),phase=r()*TAU;
  for(let j=0;j<count;j++){
   const theta=phase+j*TAU/count+(r()-.5)*.7,len=t.radius*(3.2+r()*3.5),a=pos(t.x,t.z),b=pos(t.x+Math.cos(theta)*len,t.z+Math.sin(theta)*len);
   roots.push({a,b,rad:t.radius*(.23+r()*.15),seed:Math.floor(r()*1e8),len});
  }
 }
 return {logs,rocks,roots,tread:(trailDetails.get(ch.x+','+ch.z)||tread).filter(a=>{const x=a.root?(a.a.x+a.b.x)/2:a.x,z=a.root?(a.a.z+a.b.z)/2:a.z;return !bankZone(x,z,.25)&&!bridgeAt(x,z,.30);})};
}
const trailDetails=new Map();
for(let j=0;j<routes.length;j++){
 const route=routes[j],points=route.getSpacedPoints(Math.round(route.getLength()/6.5)),r=rng(953383+j*9317);
 for(let i=1;i<points.length-1;i++){
  if(r()>.48)continue;
  const p=points[i],d=points[i+1].clone().sub(points[i-1]).normalize(),theta=Math.atan2(d.z,d.x)+Math.PI/2+(r()-.5)*.8;
  const a=pos(p.x-Math.cos(theta)*.83,p.z-Math.sin(theta)*.83),b=pos(p.x+Math.cos(theta)*.83,p.z+Math.sin(theta)*.83);
  const key=Math.floor(p.x/CHUNK)+','+Math.floor(p.z/CHUNK);if(!trailDetails.has(key))trailDetails.set(key,[]);
  if(r()<.57&&j===0)trailDetails.get(key).push({a,b,len:1.66,rad:.043+r()*.029,seed:Math.floor(r()*1e8),root:true});
  else trailDetails.get(key).push({x:p.x+(r()-.5)*.4,z:p.z+(r()-.5)*.4,sx:.18+r()*.24,sz:.13+r()*.13,h:.07+r()*.05,theta:r()*TAU,seed:Math.floor(r()*1e8),root:false});
 }
}
export function featureCollision(x,z,f){
 for(const a of f.logs)if(a.physical&&pointSegment(x,z,a.a,a.b)<a.rad+.24)return true;
 for(const a of f.rocks){const c=Math.cos(a.theta),s=Math.sin(a.theta),dx=x-a.x,dz=z-a.z,u=c*dx-s*dz,v=s*dx+c*dz;if((u/(a.sx+.23))**2+(v/(a.sz+.23))**2<.82)return true;}
 return false;
}
export function featureObstructs(x,z,f){
 return f.logs.some(a=>pointSegment(x,z,a.a,a.b)<a.rad+.07)||f.rocks.some(a=>{let c=Math.cos(a.theta),s=Math.sin(a.theta),dx=x-a.x,dz=z-a.z;return ((c*dx-s*dz)/a.sx)**2+((s*dx+c*dz)/a.sz)**2<.85;});
}
function makeTexture(kind){
 const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d'),r=rng(82015+kind*19),im=g.createImageData(256,256);
 for(let y=0;y<256;y++)for(let x=0;x<256;x++){
  let u=x/256*TAU,v=y/256*TAU,q;
  if(kind===0)q=104+20*Math.sin(17*u+Math.sin(v*2)) + 12*Math.cos(u*31+v*2)+14*Math.sin(v*5+u*3)+(r()-.5)*35;
  else if(kind===1){let a=(x-127.5)/128,b=(y-127.5)/128,d=Math.hypot(a,b)+.016*Math.sin(Math.atan2(b,a)*7);q=157+18*Math.sin(d*67)+10*Math.sin(d*125)+(r()-.5)*23;}
  else q=128+15*Math.sin(u*5+v*13)+12*Math.cos(v*31+Math.sin(u*7))+(r()-.5)*48;
  const i=(y*256+x)*4;im.data[i]=q;im.data[i+1]=q*(kind===0?.78:kind===1?.83:.97);im.data[i+2]=q*(kind===0?.57:kind===1?.60:.87);im.data[i+3]=255;
 }
 g.putImageData(im,0,0);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;return t;
}
export function featureMaterials(){
 return [0,1,2].map(k=>new T.MeshStandardMaterial({map:makeTexture(k),vertexColors:true,roughness:1,side:T.DoubleSide}));
}
function pipe(points,radii,sides,seed,cap=false){
 const r=rng(seed),pos=[],uv=[],indices=[],capPos=[],capUV=[],noise=Array.from({length:sides},()=>.86+r()*.29);
 for(let i=0;i<points.length;i++){
  const p=points[i],t=points[Math.min(i+1,points.length-1)].clone().sub(points[Math.max(i-1,0)]).normalize(),u=t.clone().cross(V(0,1,0)).normalize(),v=u.clone().cross(t).normalize();
  for(let j=0;j<=sides;j++){let a=j/sides*TAU,rad=radii[i]*noise[j%sides],q=p.clone().addScaledVector(u,Math.cos(a)*rad).addScaledVector(v,Math.sin(a)*rad);if(cap&&(i===0||i===points.length-1))q.addScaledVector(t,(noise[j%sides]-1)*rad*.85);pos.push(q.x,q.y,q.z);uv.push(j/sides,i*.58);}
 }
 for(let i=0;i<points.length-1;i++)for(let j=0;j<sides;j++){let a=i*(sides+1)+j,b=a+sides+1;indices.push(a,b,a+1,a+1,b,b+1);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();
 if(!cap)return [g];
 for(const i of [0,points.length-1])for(let j=0;j<sides;j++){
  const p=points[i],a=(i*(sides+1)+j)*3,b=a+3;
  capPos.push(p.x,p.y,p.z,...pos.slice(a,a+3),...pos.slice(b,b+3));capUV.push(.5,.5,.5+.47*Math.cos(j/sides*TAU),.5+.47*Math.sin(j/sides*TAU),.5+.47*Math.cos((j+1)/sides*TAU),.5+.47*Math.sin((j+1)/sides*TAU));
 }
 const cg=new T.BufferGeometry();cg.setAttribute('position',new T.Float32BufferAttribute(capPos,3));cg.setAttribute('uv',new T.Float32BufferAttribute(capUV,2));cg.computeVertexNormals();return [g,cg];
}
function woodPoints(a,b,rad,seed,isRoot=false,tread=false){
 const r=rng(seed),n=Math.max(3,Math.ceil(Math.hypot(a.x-b.x,a.z-b.z)/.72)),points=[],radii=[],dx=b.x-a.x,dz=b.z-a.z;
 for(let i=0;i<=n;i++){let t=i/n,w=Math.sin(t*Math.PI)*(r()-.5)*(isRoot?.14:.18),x=a.x+dx*t-dz*w/n,z=a.z+dz*t+dx*w/n,rr=rad*(isRoot?1-.94*t:1-.33*t);
  if(tread)rr=rad*(.45+.55*Math.sin(t*Math.PI));
  let y=renderedHeight(x,z)+rr*(tread?-.06:isRoot?-.10:.68);
  if(!isRoot){const line=renderedHeight(a.x,a.z)*(1-t)+renderedHeight(b.x,b.z)*t+rr*.68;y=Math.max(line,y-rr*.48);}
  points.push(V(x,y,z));radii.push(rr);
 }return {points,radii};
}
function slab(a,offset=0){
 const r=rng(a.seed+offset),g=new T.IcosahedronGeometry(1,1),p=g.attributes.position;
 for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),f=1+.12*Math.sin(x*9+y*8+z*12+a.seed%7);
  const xx=x*a.sx*f,zz=z*a.sz*f,h=(y<0?y*.65:y*.72+.12*Math.sin(x*6+z*5))*a.h;
  p.setXYZ(i,xx,h,zz);
 }
 g.rotateY(a.theta);g.translate(a.x,renderedHeight(a.x,a.z)+a.h*.06,a.z);g.computeVertexNormals();return g;
}
function merged(items,light){
 if(!items.length)return null;
 const p=[],n=[],u=[],c=[],col=new T.Color(),white=new T.Color(1,1,1);
 for(const [raw,tint] of items){const g=raw.index?raw.toNonIndexed():raw,ps=g.attributes.position,ns=g.attributes.normal,uv=g.attributes.uv;
  for(let i=0;i<ps.count;i++){const x=ps.getX(i),y=ps.getY(i),z=ps.getZ(i);p.push(x,y,z);n.push(ns.getX(i),ns.getY(i),ns.getZ(i));u.push(uv.getX(i),uv.getY(i));light.sample(x,z,col);col.lerp(white,.38).multiply(tint);c.push(col.r,col.g,col.b);}
  if(g!==raw)g.dispose();raw.dispose();
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.setAttribute('uv',new T.Float32BufferAttribute(u,2));g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.computeBoundingSphere();return g;
}
export function featureMeshes(f,materials,light,near){
 const parts=[[],[],[]],add=(k,g,c)=>parts[k].push([g,new T.Color(c)]),group=new T.Group();
 for(const a of f.logs){
  const {points,radii}=woodPoints(a.a,a.b,a.rad,a.seed),[g,cap]=pipe(points,radii,near?9:6,a.seed,true);
  add(0,g,a.decay>.65?0x9e9d77:0xd2c5b1);add(1,cap,a.decay>.65?0x9d875e:0xc4b291);
  if(near){const r=rng(a.seed);for(let j=0;j<2;j++){
   const p=points[Math.floor((.24+j*.39)*points.length)],theta=a.theta+(j%2?1:-1)*(1+r()*.6),len=.22+r()*.73,t=p.clone().add(V(Math.cos(theta)*len,.11+r()*.36,Math.sin(theta)*len));
   const [b,c]=pipe([p,t],[a.rad*.39,a.rad*.10],5,a.seed+j+17,true);add(0,b,0xb8aa91);add(1,c,0xb7a079);
  }}
 }
 for(const a of f.rocks){
  add(2,slab(a),0xa7aa9b);
  if(near&&a.h>.48){const b={...a,x:a.x+Math.cos(a.theta)*a.sx*.46,z:a.z-Math.sin(a.theta)*a.sx*.46,sx:a.sx*.72,sz:a.sz*.77,h:a.h*.56,theta:a.theta+.16,seed:a.seed+71};add(2,slab(b),0xb7b7a6);}
 }
 if(near){
  for(const a of f.roots){const {points,radii}=woodPoints(a.a,a.b,a.rad,a.seed,true);add(0,pipe(points,radii,6,a.seed)[0],0xb1a086);}
  for(const a of f.tread){if(a.root){const {points,radii}=woodPoints(a.a,a.b,a.rad,a.seed,true,true);add(0,pipe(points,radii,6,a.seed)[0],0xb6a487);}else add(2,slab(a),0xc8bdab);}
 }
 for(let k=0;k<3;k++){let g=merged(parts[k],light);if(g){const m=new T.Mesh(g,materials[k]);group.add(m);}}
 return group;
}
