import * as T from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import {SIZE, trailWidth, clearing, wet, rockiness, clamp, smooth, mix, rng} from './world.js';
import {pathDistance,routes,WIDTH,DEPTH} from './land-v07.js';
import {renderedHeight,waterProfile,bankZone} from './hydro-v08.js';
import {bridgeAt} from './bridge-v08.js';
export {renderedHeight};
import {habitatFields} from './habitat-v07.js';

// The fields describe local surface conditions, not additional biomes.
// They remain continuous across chunk boundaries and are reproducible.
export function surfaceFields(x,z){
 const f=habitatFields(x,z),patch=f.patch;
 let damp=f.moisture,open=f.light,stone=f.stone;
 let moss=clamp((f.hollow*.74+f.moisture*.32+.15*patch-.15*f.grass-.16)*1.18,0,1);
 let grass=clamp(f.grass*1.10+(patch-.5)*.16,0,1);
 let mineral=clamp((stone*.82+.14*patch-.19)*1.26,0,1);
 const q=waterProfile(x,z);let bank=0;
 if(q){bank=1-smooth(.05,2.1,q.sd);const riparian=1-smooth(1,6,q.sd);damp=mix(damp,.93,riparian);moss=mix(moss,.10,bank);grass=mix(grass,.025,bank);mineral=mix(mineral,.91,bank);stone=mix(stone,.68,bank);}
 return {bank,damp,open,stone,moss,grass,mineral,forest:f.forest,hollow:f.hollow,meadow:f.meadow,density:f.density,prairie:f.prairie,patch:f.patch};
}
const cv=n=>{let c=document.createElement('canvas');c.width=c.height=n;return c};
const rgb=(r,g,b)=>'rgb('+[r,g,b].map(v=>clamp(Math.round(v),0,255)).join(',')+')';
function texture(c,repeat=true){const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;if(repeat){t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;}t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;return t;}
function base(n,seed,col,variation){
 const c=cv(n),g=c.getContext('2d'),r=rng(seed),im=g.createImageData(n,n);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const u=x/n*Math.PI*2,v=y/n*Math.PI*2;
  const h=.36*Math.sin(5*u+3*v)+.23*Math.cos(11*u-7*v)+.16*Math.sin(19*u+13*v)+.14*Math.sin(41*u-29*v)+.7*(r()-.5);
  const i=(y*n+x)*4;for(let k=0;k<3;k++)im.data[i+k]=col[k]+h*variation;im.data[i+3]=255;
 }
 g.putImageData(im,0,0);return {c,g,r,n};
}
// Wrap marks crossing the texture boundary so the pattern tiles exactly.
function wrapped(a,x,y,radius,fn){
 const xs=[0],ys=[0];if(x<radius)xs.push(a.n);if(x>a.n-radius)xs.push(-a.n);if(y<radius)ys.push(a.n);if(y>a.n-radius)ys.push(-a.n);
 for(const dx of xs)for(const dy of ys){a.g.save();a.g.translate(x+dx,y+dy);fn(a.g);a.g.restore();}
}
function chips(a,count,range,colors){
 const {r,n}=a;for(let i=0;i<count;i++){const x=r()*n,y=r()*n,s=range[0]+r()**2*(range[1]-range[0]),q=colors[Math.floor(r()*colors.length)],angle=r()*6.28,shape=.45+r()*.5;
 wrapped(a,x,y,s*2,g=>{g.rotate(angle);g.fillStyle='rgba(25,19,12,.28)';g.beginPath();g.ellipse(.7,1.1,s*1.09,s*shape*1.08,0,0,6.29);g.fill();const grad=g.createLinearGradient(-s,-s,s,s);grad.addColorStop(0,rgb(q[0]+26,q[1]+24,q[2]+20));grad.addColorStop(.45,rgb(...q));grad.addColorStop(1,rgb(q[0]-22,q[1]-20,q[2]-18));g.fillStyle=grad;g.beginPath();g.moveTo(-s,-s*.12);g.lineTo(-s*.52,-s*shape);g.lineTo(s*.28,-s*shape*.9);g.lineTo(s,s*.05);g.lineTo(s*.4,s*shape);g.lineTo(-s*.55,s*shape*.65);g.closePath();g.fill();});
 }
}
function leafShape(g,l,w,lobed){
 g.beginPath();g.moveTo(-l,0);
 if(lobed){g.quadraticCurveTo(-l*.65,-w*.22,-l*.55,-w*.72);g.quadraticCurveTo(-l*.32,-w*.45,-l*.15,-w);g.quadraticCurveTo(.02*l,-w*.58,l*.29,-w*.87);g.quadraticCurveTo(l*.58,-w*.22,l,0);g.quadraticCurveTo(l*.45,w*.21,l*.25,w*.8);g.quadraticCurveTo(0,w*.53,-l*.18,w);g.quadraticCurveTo(-l*.35,w*.45,-l*.55,w*.68);g.quadraticCurveTo(-l*.72,w*.19,-l,0);}
 else{g.bezierCurveTo(-l*.62,-w*1.35,l*.38,-w*1.1,l,0);g.bezierCurveTo(l*.25,w*1.05,-l*.65,w*1.2,-l,0);}
 g.closePath();
}
function litterMap(){
 const a=base(1024,8201,[91,76,55],32),{r,n}=a;
 chips(a,12500,[.6,3.5],[[102,87,66],[76,65,49],[122,103,76],[138,119,91]]);
 const palette=[[112,77,44],[153,111,64],[125,93,58],[89,67,42],[163,129,85],[119,102,69],[183,145,97]];
 for(let i=0;i<1160;i++){
 const x=r()*n,y=r()*n,l=6+r()*17,w=l*(.27+r()*.29),ang=r()*6.28,q=palette[Math.floor(r()*palette.length)],lobed=r()<.42;
 wrapped(a,x,y,l+5,g=>{g.rotate(ang);g.save();g.translate(1.4,2.1);g.fillStyle='rgba(23,14,7,.27)';leafShape(g,l,w,lobed);g.fill();g.restore();
 const grad=g.createLinearGradient(0,-w,0,w);grad.addColorStop(0,rgb(q[0]+16,q[1]+12,q[2]+8));grad.addColorStop(.47,rgb(...q));grad.addColorStop(.57,rgb(q[0]-17,q[1]-14,q[2]-10));grad.addColorStop(1,rgb(q[0]-3,q[1]-3,q[2]-3));g.fillStyle=grad;leafShape(g,l,w,lobed);g.fill();
 g.strokeStyle=rgb(q[0]-27,q[1]-24,q[2]-16);g.lineWidth=.65;g.stroke();
 g.strokeStyle='rgba(218,181,119,.37)';g.lineWidth=.85;g.beginPath();g.moveTo(-l-3,0);g.quadraticCurveTo(0,w*.09,l*.9,0);g.stroke();
 g.lineWidth=.48;for(let j=0;j<5;j++){let px=-l*.66+j*l*.28;g.beginPath();g.moveTo(px,0);g.lineTo(px+l*.23,-w*.63*(1-j*.09));g.moveTo(px,0);g.lineTo(px+l*.23,w*.65*(1-j*.09));g.stroke();}
 });
 }
 return texture(a.c);
}
function soilMap(){
 const a=base(512,9202,[132,111,83],30),{r,n}=a;
 chips(a,5200,[.4,2.2],[[112,96,73],[154,136,106],[102,88,68],[178,161,133]]);
 chips(a,460,[1.3,5.8],[[128,119,103],[151,139,118],[104,99,85],[173,159,137]]);
 for(let i=0;i<150;i++){const x=r()*n,y=r()*n,s=2+r()*9,ang=r()*6.28;wrapped(a,x,y,s+2,g=>{g.rotate(ang);g.strokeStyle='#68553f45';g.lineWidth=.6;g.beginPath();g.moveTo(-s,0);g.lineTo(0,1);g.lineTo(s,0);g.stroke();});}
 return texture(a.c);
}
function gravelMap(){
 const a=base(512,9203,[116,108,95],34);
 chips(a,7000,[.5,5.2],[[111,110,101],[147,142,130],[98,95,85],[164,154,137],[123,116,103],[84,82,75]]);
 return texture(a.c);
}
function mossMap(){
 const a=base(512,9204,[79,92,45],41),{r,n}=a;
 const cols=[[83,105,44],[98,118,54],[120,134,65],[64,80,35],[137,145,77],[50,65,29]];
 for(let i=0;i<21000;i++){const x=r()*n,y=r()*n,s=.55+r()**2*2.4,q=cols[Math.floor(r()*cols.length)],ang=r()*6.28;wrapped(a,x,y,s*2,g=>{g.rotate(ang);g.fillStyle=rgb(...q);g.beginPath();g.ellipse(0,0,s,s*.59,0,0,6.29);g.fill();if(s>1.3){g.fillStyle=rgb(q[0]+25,q[1]+22,q[2]+11);g.fillRect(-s*.6,-s*.35,s*.7,.55);}});}
 return texture(a.c);
}
function grassMap(){
 const a=base(512,9205,[98,118,58],36),{r,n}=a;
 chips(a,1800,[.7,2.8],[[93,78,52],[121,102,70],[82,82,45]]);
 for(let i=0;i<8400;i++){const x=r()*n,y=r()*n,l=2+r()*8,ang=r()*6.28,q=65+r()*67;wrapped(a,x,y,l+2,g=>{g.rotate(ang);g.strokeStyle=rgb(q*.83,q+18,q*.49);g.lineWidth=.5+r()*.5;g.beginPath();g.moveTo(-l*.5,0);g.quadraticCurveTo(0,-1,l*.5,0);g.stroke();});}
 return texture(a.c);
}
function pathMask(){
 const c=cv(2048);c.height=1024;const g=c.getContext('2d'),scale=c.width/WIDTH;
 g.fillStyle='#000';g.fillRect(0,0,c.width,c.height);g.lineCap='round';g.lineJoin='round';
 // A low-strength outer shoulder, intermediate mixed margin, and compacted core.
 for(const [extra,light] of [[1.05,48],[.66,98],[.27,155],[0,222],[-.24,255]])for(const route of routes){const points=route.getSpacedPoints(Math.ceil(route.getLength()*2.5));for(let i=1;i<points.length;i++){
 const a=points[i-1],b=points[i];if(bridgeAt((a.x+b.x)*.5,(a.z+b.z)*.5)||bankZone((a.x+b.x)*.5,(a.z+b.z)*.5,.08))continue;const w=trailWidth(a.x,a.z)*2+extra+.11*Math.sin(a.x*2.2+a.z*1.9);
 g.strokeStyle=rgb(light,light,light);g.lineWidth=Math.max(.1,w)*scale;g.beginPath();g.moveTo(a.x*scale,(DEPTH-a.z)*scale);g.lineTo(b.x*scale,(DEPTH-b.z)*scale);g.stroke();
 }
 }const t=new T.CanvasTexture(c);t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;return t;
}
export function createGroundMaterials(){
 const litter=litterMap(),soil=soilMap(),gravel=gravelMap(),moss=mossMap(),grass=grassMap(),mask=pathMask();
 function make(light){
 const mat=new T.MeshStandardMaterial({map:litter,vertexColors:true,roughness:1});
 mat.onBeforeCompile=s=>{
 Object.assign(s.uniforms,{trailMask:{value:mask},soilMap:{value:soil},gravelMap:{value:gravel},mossMap:{value:moss},grassMap:{value:grass},woodlandLight:{value:light.texture},lightBounds:{value:light.origin}});
 s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 groundFields; varying vec2 vGroundPosition; varying vec3 vGroundFields;')
 .replace('#include <begin_vertex>','#include <begin_vertex>\nvGroundPosition=position.xz; vGroundFields=groundFields;');
 s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D trailMask,soilMap,gravelMap,mossMap,grassMap,woodlandLight; uniform vec3 lightBounds; varying vec2 vGroundPosition; varying vec3 vGroundFields;')
 .replace('#include <map_fragment>',`
 #ifdef USE_MAP
 {
 vec2 p=vGroundPosition;
 vec3 litter=texture2D(map,p/2.7).rgb;
 vec3 soil=texture2D(soilMap,p/2.2).rgb;
 vec3 gravel=texture2D(gravelMap,p/1.8).rgb;
 vec3 moss=texture2D(mossMap,p/1.25).rgb;
 vec3 grass=texture2D(grassMap,p/1.6).rgb;
 // Broad continuous fields plus small variations break up the material boundaries.
 float microVariation=0.55*sin(p.x*2.8+sin(p.y*3.3))+0.45*cos(p.y*2.1-p.x*2.6);
 float speck=clamp((litter.r-soil.r)*1.8,-0.28,0.28);
 float mineral=smoothstep(0.12,0.87,vGroundFields.z+microVariation*.20+speck*.26);
 float mossWeight=smoothstep(0.07,0.58,vGroundFields.x+microVariation*.18+speck*.24);
 float grassWeight=smoothstep(0.13,0.88,vGroundFields.y+microVariation*.16);
 vec3 forest=mix(litter, mix(soil,gravel,.58),mineral*.89);
 forest=mix(forest,moss,mossWeight*.92);
 forest=mix(forest,grass,grassWeight*.94);
 float mask=texture2D(trailMask,clamp(p/vec2(512.0,256.0),0.0,1.0)).r;
 float edge=smoothstep(0.13,0.81,mask+microVariation*.13+speck*.38);
 float core=smoothstep(0.71,0.97,mask);
 float grit=smoothstep(0.19,0.77,vGroundFields.z+microVariation*.20);
 vec3 tread=mix(soil,gravel,0.16+0.58*grit);
 vec3 groundColor=mix(forest,tread,max(edge,core));
 vec3 bakedLight=texture2D(woodlandLight,(p-lightBounds.xy)/lightBounds.z).rgb;
 diffuseColor.rgb*=groundColor*bakedLight;
 }
 #endif`);
 };
 return mat;
 }
 return {make,litter};
}

// Tiny meshes are distinct from the terrain and use the rendered triangle surface,
// not the analytical height, so they don't hover on the existing 1m terrain mesh.
function coloredMerge(parts){
 const positions=[],normals=[],colors=[];for(const [geometry,color] of parts){let g=geometry.index?geometry.toNonIndexed():geometry,p=g.attributes.position,n=g.attributes.normal;for(let i=0;i<p.count;i++){positions.push(p.getX(i),p.getY(i),p.getZ(i));normals.push(n.getX(i),n.getY(i),n.getZ(i));colors.push(color.r,color.g,color.b);}if(g!==geometry)g.dispose();geometry.dispose();}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeBoundingSphere();return g;
}
function leafCluster(){
 const r=rng(1901),parts=[];
 for(let i=0;i<6;i++){
 const l=.035+r()*.031,w=l*(.35+r()*.25),h=.009+r()*.008;
 const g=new T.BufferGeometry(),pos=[-l,0,0,-l*.35,0,w,l*.42,0,w*.70,l,0,0,l*.42,0,-w*.7,-l*.35,0,-w,0,h,0];
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex([0,6,1,1,6,2,2,6,3,3,6,4,4,6,5,5,6,0]);g.computeVertexNormals();
 g.rotateY(r()*6.28);g.translate((r()-.5)*.20,.005+i*.002,(r()-.5)*.20);
 parts.push([g,new T.Color([0x936738,0x765034,0xb18a54,0x82613d,0x9b7547,0x664b32][i])]);
 }return coloredMerge(parts);
}
function pebbles(){
 const r=rng(1902),parts=[];for(let i=0;i<5;i++){const s=.012+r()*.037,g=new T.IcosahedronGeometry(s,0);g.scale(1,.52+r()*.28,1+r()*.25);g.rotateY(r()*6.28);g.translate((r()-.5)*.24,s*.34,(r()-.5)*.21);parts.push([g,new T.Color([0x989184,0x746d61,0xa9a292,0x888478,0x777268][i])]);}return coloredMerge(parts);
}
function twigCluster(){
 const parts=[],r=rng(1903);for(let i=0;i<3;i++){const l=.1+r()*.15,s=.004+r()*.005,g=new T.CylinderGeometry(s*.52,s,l,5,1);g.rotateZ(1.53);g.rotateY(i*.72+(r()-.5)*.5);g.translate((r()-.5)*.12,.012,(r()-.5)*.13);parts.push([g,new T.Color([0x6f5439,0x8c7354,0x8b684a][i])]);}return coloredMerge(parts);
}
const CELL=4;
export function detailCandidates(cx,cz){
 const r=rng(485911+Math.imul(cx,73419)+Math.imul(cz,193939)),lists=[[],[],[],[]];
 for(let i=0;i<38;i++){
  let x=(cx+r())*CELL,z=(cz+r())*CELL;const f=surfaceFields(x,z),d=pathDistance(x,z),edge=d-trailWidth(x,z);
  const chance=r(),scale=.6+r()*.65,rot=r()*6.283;
  let kind=-1;
  if(edge<-.15){if(chance<.055+f.mineral*.19)kind=1;else if(chance>.95)kind=0;}
  else if(edge<.6){if(chance<.31)kind=0;else if(chance<.45+f.stone*.14)kind=1;else if(chance>.83)kind=3;}
  else {
   const litter=.36*(1-f.grass)*(.85+.15*f.forest);
   const gravel=.08+.19*f.mineral;
   const twig=.035+.05*f.forest;
   if(chance<litter)kind=0;
   else if(chance<litter+gravel)kind=1;
   else if(chance<litter+gravel+twig)kind=2;
   else if(chance>.94-f.grass*.42-f.hollow*.08)kind=3;
  }
  if(kind!==-1){if(kind===3&&edge<.17)continue;lists[kind].push({x,z,s:scale*(kind===3?.52:1),rot});}
 }
 return lists;
}
export function createGroundDetail(scene,assets,light,obstructs=()=>false){
 const max=2100,mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
 const geometries=[leafCluster(),pebbles(),twigCluster(),assets.grass],materials=[mat,mat,mat,assets.grassMat];
 const meshes=geometries.map((g,i)=>{let m=new T.InstancedMesh(g,materials[i],max);m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.count=0;m.frustumCulled=false;m.receiveShadow=true;scene.add(m);return m;});
 let key='',tint=new T.Color(),white=new T.Color(1,1,1),transform=new T.Object3D(),normal=new T.Vector3(),up=new T.Vector3(0,1,0),q=new T.Quaternion(),spin=new T.Quaternion();
 return {update(x,z,quality,force=false){
   const radius=quality==='low'?9:quality==='high'?17:13,cx=Math.floor(x/CELL),cz=Math.floor(z/CELL),next=[cx,cz,quality].join('/');
   if(next===key&&!force)return;key=next;
   const counts=[0,0,0,0],range=Math.ceil(radius/CELL)+1,cells=[];
   const centerX=(cx+.5)*CELL,centerZ=(cz+.5)*CELL;
   for(let a=cx-range;a<=cx+range;a++)for(let b=cz-range;b<=cz+range;b++){let dx=(a-cx)*CELL,dz=(b-cz)*CELL;if(Math.hypot(dx,dz)<=radius+CELL*.75)cells.push([a,b,Math.hypot(dx,dz)]);}
   cells.sort((a,b)=>a[2]-b[2]);
   for(const [a,b] of cells){const lists=detailCandidates(a,b);for(let i=0;i<4;i++)for(const item of lists[i]){
    if(bankZone(item.x,item.z,.06)||bridgeAt(item.x,item.z,.10)||obstructs(item.x,item.z)||counts[i]>=max||Math.hypot(item.x-centerX,item.z-centerZ)>radius+1.6)continue;
    if(i===3&&quality==='low'&&counts[i]>210)continue;
    const y=renderedHeight(item.x,item.z);
    normal.set(renderedHeight(item.x-.12,item.z)-renderedHeight(item.x+.12,item.z),.24,renderedHeight(item.x,item.z-.12)-renderedHeight(item.x,item.z+.12)).normalize();
    q.setFromUnitVectors(up,normal);spin.setFromAxisAngle(up,item.rot);transform.quaternion.copy(q.multiply(spin));
    transform.position.set(item.x,y+.006,item.z);transform.scale.setScalar(item.s);transform.updateMatrix();meshes[i].setMatrixAt(counts[i],transform.matrix);
    light.sample(item.x,item.z,tint);tint.lerp(white,.17);meshes[i].setColorAt(counts[i]++,tint);
   }}
   for(let i=0;i<4;i++){meshes[i].count=counts[i];meshes[i].instanceMatrix.needsUpdate=true;if(meshes[i].instanceColor)meshes[i].instanceColor.needsUpdate=true;}
 }};
}
