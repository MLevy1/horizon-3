// New inexpensive habitat-specific plant silhouettes. Alpha-tested cards,
// reused in instanced meshes; no per-plant update or new external assets.
import * as T from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import {rng} from './world.js';
const TAU=2*Math.PI;
function combine(cards){
 const positions=[],normals=[],uvs=[];
 for(const raw of cards){const g=raw.toNonIndexed();positions.push(...g.attributes.position.array);normals.push(...g.attributes.normal.array);uvs.push(...g.attributes.uv.array);g.dispose();raw.dispose();}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));g.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));g.computeBoundingSphere();return g;
}
function card(w,h,x,y,z,yaw,pitch=0){const g=new T.PlaneGeometry(w,h);g.rotateX(pitch);g.rotateY(yaw);g.translate(x,y,z);return g;}
function tuftCards(near){return combine(Array.from({length:near?3:2},(_,i)=>card(.84,1.06,0,.52,0,i*Math.PI/(near?3:2))));}
function shrubCards(near){
 const r=rng(5851),cards=[],n=near?9:4;
 for(let i=0;i<n;i++){const a=i*2.399,rad=i===0?0:.20+r()*.26,y=i===0?.88:.36+r()*.34,s=.56+r()*.35;cards.push(card(s,s*.80,Math.cos(a)*rad,y,Math.sin(a)*rad,a,(r()-.5)*.85));}
 return combine(cards);
}
function meadowTexture(flowers){
 const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d'),r=rng(flowers?471:472);
 for(let i=0;i<34;i++){
 const x=104+r()*48,y=254,ex=18+r()*220,ey=62+r()*151,w=1.5+r()*4.4,q=75+r()*66;
 g.fillStyle='rgb('+Math.round(q*.94)+','+Math.round(q*1.12)+','+Math.round(q*.53)+')';
 g.beginPath();g.moveTo(x-w,y);g.bezierCurveTo(x+(ex-x)*.17,ey+72,ex+(x-ex)*.21,ey+21,ex,ey);g.bezierCurveTo(ex+(x-ex)*.21,ey+22,x+(ex-x)*.24,ey+72,x+w,y);g.fill();
 }
 // Seed-heads and a restrained mix of small pale flowers.
 for(let i=0;i<(flowers?10:8);i++){
 const x=116+r()*25,ex=44+r()*168,y=22+r()*83;
 g.strokeStyle=flowers?'#899a4e':'#a1a064';g.lineWidth=2.2;g.beginPath();g.moveTo(x,254);g.quadraticCurveTo(x+(ex-x)*.30,y+75,ex,y);g.stroke();
 if(flowers){const q=2.1+r()*2.0;for(let j=0;j<5;j++){let a=j*TAU/5;g.fillStyle=i%4===0?'#e8d799':'#eae8d5';g.beginPath();g.ellipse(ex+Math.cos(a)*q,y+Math.sin(a)*q,q*.75,q*.48,a,0,TAU);g.fill();}g.fillStyle='#ad9752';g.beginPath();g.arc(ex,y,1.8,0,TAU);g.fill();}
 else{g.fillStyle='#b5a878';for(let j=0;j<6;j++){let a=j%2?1:-1;g.beginPath();g.ellipse(ex+a*2,y+j*3,2.1,4,a*.45,0,TAU);g.fill();}}
 }
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=2;return tex;
}
export function buildUnderstory(assets){
 const mat=map=>new T.MeshLambertMaterial({map,alphaTest:.38,side:T.DoubleSide,depthWrite:true,color:0xe1dfc2});
 return {shrub:shrubCards(true),lowShrub:shrubCards(false),shrubMat:new T.MeshLambertMaterial({map:assets.trees[1].foliage.map,alphaTest:.46,side:T.DoubleSide,color:0xaec397,depthWrite:true}),
 meadow:tuftCards(true),lowMeadow:tuftCards(false),meadowMats:[mat(meadowTexture(false)),mat(meadowTexture(true))]};
}
