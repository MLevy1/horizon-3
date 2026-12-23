// Reusable temperate forest species library and deterministic, continuous stand model.
import * as T from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import {CHUNK,chunkData,pathDistance,trailWidth,clearing,wet,rockiness,clamp,smooth,rng} from './world.js';
import {renderedHeight} from './ground-v021.js';

const TAU=Math.PI*2, V=(x,y,z)=>new T.Vector3(x,y,z);
export const species=[
 {name:'Oak',height:12.2,radius:.30,crown:4.1,start:.36,arch:.44,limbs:11,leaf:0,bark:[108,95,78],color:0xb7c58f,lean:.72,spread:1.12},
 {name:'Maple',height:12.8,radius:.25,crown:3.45,start:.40,arch:.54,limbs:11,leaf:1,bark:[111,102,89],color:0xc3d298,lean:.48,spread:1.36},
 {name:'Beech',height:14.8,radius:.235,crown:3.0,start:.47,arch:.60,limbs:10,leaf:2,bark:[142,138,125],color:0xb8cd99,lean:.30,spread:1.18},
 {name:'Hickory',height:15.8,radius:.245,crown:2.8,start:.52,arch:.66,limbs:10,leaf:3,bark:[99,96,86],color:0xadc58c,lean:.54,spread:1.0},
 {name:'Sapling',height:4.2,radius:.065,crown:1.04,start:.28,arch:.50,limbs:7,leaf:1,bark:[121,111,98],color:0xc6dba0,lean:.22,spread:1.0}
];
const fract=x=>x-Math.floor(x);
function h(ix,iz,salt=0){let u=Math.imul(ix|0,374761393)^Math.imul(iz|0,668265263)^Math.imul(salt|0,1274126177);u=Math.imul(u^(u>>>13),1274126177);return ((u^(u>>>16))>>>0)/4294967296;}
function noise(x,z,scale,salt){let u=x/scale,v=z/scale,a=Math.floor(u),b=Math.floor(v),tx=u-a,tz=v-b;tx=tx*tx*(3-2*tx);tz=tz*tz*(3-2*tz);let p=h(a,b,salt),q=h(a+1,b,salt),r=h(a,b+1,salt),s=h(a+1,b+1,salt);return (p+(q-p)*tx)*(1-tz)+(r+(s-r)*tx)*tz;}
export function standFields(x,z){
 const groves=noise(x,z,27,23),gap=noise(x,z,13,31),age=noise(x,z,22,45);
 const c=clearing(x,z),moist=wet(x,z),rock=rockiness(x,z);
 const density=clamp(.26+.65*groves+.20*gap-.86*c-.13*rock, .045,.94);
 return {density,age,moist,rock,c,groves,gap};
}
const GRID=3.7;
function candidate(ix,iz){
 const x=(ix+.06+.88*h(ix,iz,1))*GRID,z=(iz+.06+.88*h(ix,iz,2))*GRID;
 const f=standFields(x,z),chance=h(ix,iz,3);
 if(chance>f.density||pathDistance(x,z)<trailWidth(x,z)+1.35)return null;
 const k=h(ix,iz,4),beech=.17+.18*f.moist,oak=.30+.13*f.rock,maple=.29+.10*f.moist;
 const kind=k<oak?0:k<oak+maple?1:k<oak+maple+beech?2:3;
 const p=species[kind],u=h(ix,iz,5),v=h(ix,iz,6);
 // Age is spatially correlated, but every individual has independent height and diameter.
 const age=clamp(.31+.51*f.age+.36*(u-.5),.12,1), rare=h(ix,iz,7);
 let sy=.68+.55*age+.24*(v-.5), width=.55+.79*age+.27*(h(ix,iz,8)-.5);
 if(rare<.11){sy*=1.27;width*=1.46;}else if(rare>.83){sy*=.70;width*=.63;}
 const sx=width*(.86+.23*h(ix,iz,9)),sz=width*(.88+.25*h(ix,iz,10));
 return {x,z,y:renderedHeight(x,z)-.04,s:width,sx,sy,sz,rot:TAU*h(ix,iz,11),kind,radius:p.radius*Math.max(sx,sz)*1.25,shade:clamp(width*.97,.5,1.6),tint:.76+.24*h(ix,iz,12),priority:h(ix,iz,13)};
}
function adultsFor(cx,cz){
 const x0=cx*CHUNK,z0=cz*CHUNK,trees=[];
 for(let ix=Math.floor(x0/GRID)-1;ix<=Math.ceil((x0+CHUNK)/GRID);ix++)for(let iz=Math.floor(z0/GRID)-1;iz<=Math.ceil((z0+CHUNK)/GRID);iz++){
  const a=candidate(ix,iz);if(!a||a.x<x0||a.x>=x0+CHUNK||a.z<z0||a.z>=z0+CHUNK)continue;
  let keep=true;
  for(let dx=-1;dx<=1&&keep;dx++)for(let dz=-1;dz<=1;dz++)if(dx||dz){
   const b=candidate(ix+dx,iz+dz);if(b&&b.priority>a.priority&&Math.hypot(a.x-b.x,a.z-b.z)<Math.max(1.65,a.radius+b.radius+.45)){keep=false;break;}
  }
  if(keep)trees.push(a);
 }return trees;
}
export function forestChunkData(cx,cz){
 // Existing rocks, grass and ferns are deliberately retained.
 const base=chunkData(cx,cz),trees=adultsFor(cx,cz),saplings=[],r=rng(28573+Math.imul(cx,32821)+Math.imul(cz,64171)),x0=cx*CHUNK,z0=cz*CHUNK;
 // Regrowth clusters in woodland gaps and along natural clearing margins.
 for(let i=0;i<36;i++){
  const x=x0+r()*CHUNK,z=z0+r()*CHUNK, f=standFields(x,z),d=pathDistance(x,z);
  if(d<trailWidth(x,z)+.8||f.c>.8||r()>.18+(1-f.density)*.32+f.moist*.14||trees.some(t=>Math.hypot(t.x-x,t.z-z)<1.5)||saplings.some(t=>Math.hypot(t.x-x,t.z-z)<.9))continue;
  const s=.52+r()*.62;
  saplings.push({x,z,y:renderedHeight(x,z)-.025,s,sx:s*(.83+r()*.3),sy:s*(.83+r()*.3),sz:s*(.83+r()*.3),rot:r()*TAU,kind:4,radius:.07*s,shade:.15,tint:.81+r()*.19});
 }
 return {...base,trees:trees.concat(saplings)};
}
function canvas(w,h=w){const c=document.createElement('canvas');c.width=w;c.height=h;return c;}
const rgb=(r,g,b)=>'rgb('+[r,g,b].map(x=>Math.max(0,Math.min(255,Math.round(x)))).join(',')+')';
function toTexture(c,repeat){const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;if(repeat){t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;}return t;}
function barkMap(k){
 const p=species[k],c=canvas(256,512),g=c.getContext('2d'),r=rng(17833+k*157),[br,bg,bb]=p.bark,im=g.createImageData(256,512);
 for(let y=0;y<512;y++)for(let x=0;x<256;x++){
  const a=x/256*TAU,b=y/512*TAU;
  const n=12*Math.sin(a*17+Math.sin(b*3)*.7)+7*Math.cos(a*37-b*2)+8*Math.sin(b*7+a*4)+(r()-.5)*22;
  const q=k===2?n*.40:n,idx=(y*256+x)*4;im.data[idx]=br+q;im.data[idx+1]=bg+q;im.data[idx+2]=bb+q;im.data[idx+3]=255;
 }g.putImageData(im,0,0);
 if(k===2||k===4){
  // Smooth gray bark, scattered lichen and shallow scars rather than vertical stripes.
  for(let i=0;i<210;i++){let x=r()*256,y=r()*512,s=1+r()*5;g.fillStyle=i%3===0?'#d2cbb54d':'#4d514438';g.beginPath();g.ellipse(x,y,s*1.3,s*.68,r()*TAU,0,TAU);g.fill();}
  for(let i=0;i<36;i++){g.strokeStyle='#4f4d4290';g.lineWidth=.6+r();let x=r()*256,y=r()*512;g.beginPath();g.moveTo(x,y);g.lineTo(x+2+r()*11,y-1+r()*3);g.stroke();}
 }else{
  for(let i=0;i<530;i++){const x=r()*256,y=r()*512,len=12+r()*92,w=.6+r()*3.7,dx=(r()-.5)*8;g.lineWidth=w;g.strokeStyle=rgb(br-31-r()*19,bg-28,bb-20);g.beginPath();g.moveTo(x,y);g.lineTo(x+dx*.4,y+len*.44);g.lineTo(x+dx,y+len);g.stroke();g.lineWidth=w*.42;g.strokeStyle=rgb(br+20,bg+16,bb+12);g.beginPath();g.moveTo(x+w,y);g.lineTo(x+dx*.4+w,y+len*.44);g.lineTo(x+dx+w,y+len);g.stroke();}
 }
 return toTexture(c,true);
}
function leafPath(g,l,w,kind){
 g.beginPath();g.moveTo(-l,0);
 if(kind===0){for(let j=1;j<=7;j++){let t=j/8,x=-l+t*2*l,y=-Math.sin(t*Math.PI)*w*(j%2?.95:.58);g.lineTo(x,y);}g.lineTo(l,0);for(let j=7;j>0;j--){let t=j/8;g.lineTo(-l+t*l*2,Math.sin(t*Math.PI)*w*(j%2?.95:.58));}}
 else if(kind===1){g.lineTo(-l*.55,-w*.67);g.lineTo(-l*.13,-w*.32);g.lineTo(l*.09,-w);g.lineTo(l*.32,-w*.40);g.lineTo(l,0);g.lineTo(l*.32,w*.4);g.lineTo(l*.09,w);g.lineTo(-l*.13,w*.32);g.lineTo(-l*.55,w*.67);}
 else{g.bezierCurveTo(-l*.62,-w*1.15,l*.35,-w,l,0);g.bezierCurveTo(l*.35,w,-l*.62,w*1.15,-l,0);}
 g.closePath();
}
function leafMap(kind){
 const c=canvas(256),g=c.getContext('2d'),r=rng(18037+kind*73);
 // A cluster of small leaves with broken, lobed margins and small internal gaps.
 const centers=[[-.38,-.30,.58],[.27,-.37,.52],[-.30,.32,.48],[.40,.24,.48],[.02,.04,.61]];
 for(let i=0;i<490;i++){const [cx,cy,s]=centers[i%centers.length],a=r()*TAU,rad=Math.sqrt(r())*s,x=128+(cx+Math.cos(a)*rad)*104,y=128+(cy+Math.sin(a)*rad)*104,l=3.2+r()*5.3,w=l*(kind===1?.73:kind===3?.31:.48),q=70+r()*62;
 g.save();g.translate(x,y);g.rotate(r()*TAU);g.fillStyle=rgb(q*.79+5,q+22,q*.51);leafPath(g,l,w,kind);g.fill();g.strokeStyle='#d6d79736';g.lineWidth=.45;g.beginPath();g.moveTo(-l*.75,0);g.lineTo(l*.74,0);g.stroke();g.restore();}
 return toTexture(c,false);
}
function merge(parts){
 const pos=[],uv=[],normal=[];for(const geometry of parts){const g=geometry.index?geometry.toNonIndexed():geometry,p=g.attributes.position,n=g.attributes.normal,u=g.attributes.uv;for(let i=0;i<p.count;i++){pos.push(p.getX(i),p.getY(i),p.getZ(i));normal.push(n.getX(i),n.getY(i),n.getZ(i));uv.push(u.getX(i),u.getY(i));}if(g!==geometry)g.dispose();geometry.dispose();}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(normal,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeBoundingSphere();return g;
}
// Tapered continuous tubes, sharing ring vertices for smooth bark normals. The exaggerated tripod roots of v0.02 are replaced by a low, buried root flare.
function tube(points,radii,sides,seed,flare=0){
 const positions=[],uv=[],idx=[];let length=0;
 for(let i=0;i<points.length;i++){
  const p=points[i];if(i)length+=p.distanceTo(points[i-1]);
  const tang=points[Math.min(points.length-1,i+1)].clone().sub(points[Math.max(0,i-1)]).normalize();
  const ref=Math.abs(tang.y)>.9?V(1,0,0):V(0,1,0),u=ref.clone().cross(tang).normalize(),v=tang.clone().cross(u).normalize();
  for(let j=0;j<=sides;j++){const th=(j%sides)/sides*TAU,irreg=1+.075*Math.sin(th*3+seed)+.035*Math.sin(th*5+seed*2)+(i<=2?flare*(1-i/2)*(.48+.52*Math.cos(th*4+seed)):0),rad=radii[i]*irreg;
   const q=p.clone().addScaledVector(u,Math.cos(th)*rad).addScaledVector(v,Math.sin(th)*rad);positions.push(q.x,q.y,q.z);uv.push(j/sides,length/2.5);}
 }
 for(let i=0;i<points.length-1;i++)for(let j=0;j<sides;j++){let a=i*(sides+1)+j,b=a+sides+1;idx.push(a,a+1,b,b,a+1,b+1);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return g;
}
function cardAt(center,s,aspect,rx,ry,rz,fold=true){
 // Slightly folded leaf cluster instead of a perfectly flat square.
 const g=new T.PlaneGeometry(s,s*aspect,fold?2:1,1),attr=g.attributes.position;
 for(let i=0;i<attr.count;i++)if(fold&&Math.abs(attr.getX(i))<.0001)attr.setZ(i,s*.095);
 g.computeVertexNormals();g.rotateX(rx);g.rotateY(ry);g.rotateZ(rz);g.translate(center.x,center.y,center.z);return g;
}
function makeTree(k,foliageMap){
 const p=species[k],r=rng(7919+k*511),H=p.height,R=p.radius,sap=k===4,wood=[],lowWood=[],leaves=[],lowLeaves=[];
 const az=r()*TAU,leanX=Math.cos(az)*p.lean,leanZ=Math.sin(az)*p.lean;
 const trunkAt=t=>V(leanX*t*t+.19*Math.sin(t*5.6+k)*t, H*t,leanZ*t*t+.12*Math.sin(t*8.1)*t);
 const points=[V(0,-.58,0),V(0,-.13,0),trunkAt(.027),trunkAt(.08),trunkAt(.18),trunkAt(.32),trunkAt(.5),trunkAt(.68),trunkAt(.85),trunkAt(1)];
 const radii=[R*1.75,R*1.50,R*1.12,R*.96,R*.87,R*.75,R*.58,R*.42,R*.24,R*.055];
 if(sap){points[0].y=-.17;points[1].y=-.055;}
 wood.push(tube(points,radii,sap?6:9,k,.24));
 lowWood.push(tube([points[0],points[2],points[5],points[8],points[9]],[R*1.45,R*1.1,R*.75,R*.24,R*.055],5,k,.12));
 const crownStart=p.start,phase=r()*TAU;
 for(let j=0;j<p.limbs;j++){
  const frac=j/Math.max(1,p.limbs-1),t=clamp(crownStart+frac*(.90-crownStart)+(r()-.5)*.053,crownStart,.93),angle=phase+j*2.399+(r()-.5)*.62;
  const a=trunkAt(t),env=Math.sin(Math.PI*(.15+.85*frac))**.58,extent=p.crown*(.43+.57*env)*(.74+r()*.37);
  const dx=Math.cos(angle),dz=Math.sin(angle),rise=(sap?.6:1.3)+extent*p.arch*(.58+r()*.65);
  const b=a.clone().add(V(dx*extent*.42,rise*.24,dz*extent*.42)),c=a.clone().add(V(dx*extent*.78,rise*.72,dz*extent*.78)),d=a.clone().add(V(dx*extent,rise,dz*extent));
  const thick=R*(.30+.25*(1-frac)),br=[thick,thick*.65,thick*.36,Math.max(.008,thick*.09)];
  wood.push(tube([a,b,c,d],br,6,j+k*11));
  // Main limbs remain at distance, rather than switching to a branchless pole.
  if(j%3===0)lowWood.push(tube([a,d],[thick,thick*.08],4,j));
  const endpoints=[d];
  if(j<p.limbs-1){const side=angle+(j%2?.95:-.95),e=c.clone().add(V(Math.cos(side)*extent*.48,rise*.39,Math.sin(side)*extent*.48));wood.push(tube([b,c.clone().lerp(e,.36),e],[thick*.49,thick*.24,Math.max(.004,thick*.045)],5,j+2));endpoints.push(e);}
  for(const e of endpoints){
   const size=(sap?.86:1.95)*(0.78+r()*.38)*p.spread;
   const center=e.clone().add(V((r()-.5)*size*.55,size*.18,(r()-.5)*size*.55));
   for(let m=0;m<3;m++){
    const cc=center.clone().add(V((r()-.5)*size*.58,(r()-.5)*size*.56,(r()-.5)*size*.58)),s=size*(.90+r()*.35);
    leaves.push(cardAt(cc,s,.76+r()*.20,(r()-.5)*2.0,r()*TAU,(r()-.5)*.6));
   }
   // Low-LOD clusters cover the same crown and retain broken silhouettes.
   lowLeaves.push(cardAt(center,size*1.52,.84,.15,r()*TAU,.07,false));if(j%2===0)lowLeaves.push(cardAt(center,size*1.40,.86,1.05,r()*TAU,-.10,false));
  }
 }
 const tip=trunkAt(1),ts=sap?.90:2.05;
 for(let j=0;j<4;j++)leaves.push(cardAt(tip.clone().add(V((r()-.5)*ts, r()*ts*.48,(r()-.5)*ts)),ts,.87,(r()-.5)*2,r()*TAU,0));
 lowLeaves.push(cardAt(tip,ts*1.45,.85,.4,r()*TAU,0,false),cardAt(tip,ts*1.38,.84,1.0,r()*TAU,0,false));
 const bark=new T.MeshStandardMaterial({map:barkMap(k),color:0xd8d4c9,roughness:1});
 const foliage=new T.MeshLambertMaterial({map:foliageMap,alphaTest:.46,side:T.DoubleSide,color:p.color,depthWrite:true});
 return {trunk:merge(wood),lowTrunk:merge(lowWood),leaves:merge(leaves),lowLeaves:merge(lowLeaves),bark,foliage};
}
export function buildTreeLibrary(){const maps=[0,1,2,3].map(leafMap);return species.map((p,k)=>makeTree(k,maps[p.leaf]));}
