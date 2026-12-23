// Authored eastward extension. The woodland remains in its original coordinates.
import * as T from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import {trail,trailWidth,pathDistance as oldDistance,smooth,mix,clamp,CHUNK} from './world.js';
import {terrainHeight as oldHeight} from './land-v05.js';
export {trail,trailWidth,CHUNK};
export const WIDTH=512,DEPTH=256;
export const branch=new T.CatmullRomCurve3([[210,106],[236,109],[262,122],[294,112],[329,89],[374,82],[421,104],[462,138],[459,173],[421,206],[377,193],[343,159],[306,169],[270,156],[234,144],[193,139]].map(([x,z])=>new T.Vector3(x,0,z)),false,'centripetal');
export const routes=[trail,branch],branchLength=branch.getLength();
export const edgeStart=branch.getPointAt(.012),edgeHeading=branch.getTangentAt(.012);
const bucketSize=8,segments=new Map(),pts=branch.getSpacedPoints(Math.ceil(branchLength*2)),indexKey=(x,z)=>x+','+z;
for(let i=1;i<pts.length;i++){
 const a=pts[i-1],b=pts[i],seg={a,b,dx:b.x-a.x,dz:b.z-a.z};
 for(let z=Math.floor((Math.min(a.z,b.z)-6)/bucketSize);z<=Math.floor((Math.max(a.z,b.z)+6)/bucketSize);z++)for(let x=Math.floor((Math.min(a.x,b.x)-6)/bucketSize);x<=Math.floor((Math.max(a.x,b.x)+6)/bucketSize);x++){
  const key=indexKey(x,z);if(!segments.has(key))segments.set(key,[]);segments.get(key).push(seg);
 }
}
function nearestBranch(x,z){
 const list=segments.get(indexKey(Math.floor(x/bucketSize),Math.floor(z/bucketSize)));let best=36,bx=x,bz=z;
 if(list)for(const {a,dx,dz} of list){const t=clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1),0,1),u=a.x+dx*t,v=a.z+dz*t,d=(x-u)**2+(z-v)**2;if(d<best){best=d;bx=u;bz=v;}}
 return {distance:best===36?999:Math.sqrt(best),x:bx,z:bz};
}
export function pathDistance(x,z){return Math.min(oldDistance(x,z),nearestBranch(x,z).distance);}
const mound=(x,z,cx,cz,rx,rz,h)=>h*Math.exp(-(((x-cx)/rx)**2+((z-cz)/rz)**2));
function eastHeight(x,z){
 return 12+3.1*Math.sin(x*.027+z*.018)+2.7*Math.cos(z*.035-x*.012)+1.3*Math.sin(x*.058-z*.039)
 +mound(x,z,355,96,49,44,12)+mound(x,z,457,180,43,46,14)-mound(x,z,401,138,36,31,5)
 +mound(x,z,571,45,82,83,23)+mound(x,z,569,255,75,66,22)
 +mound(x,z,412,-105,90,65,18)+mound(x,z,364,357,100,70,17)
 +.23*Math.sin(x*.71+z*.32)*Math.cos(z*.47-x*.29);
}
function base(x,z){const t=smooth(254,330,x);return t===0?oldHeight(x,z):t===1?eastHeight(x,z):mix(oldHeight(x,z),eastHeight(x,z),t);}
function height(x,z){const h=base(x,z),q=nearestBranch(x,z);if(q.distance>=3.0)return h;
 // At both junctions protect the current woodland trail's grading.
 const strength=(1-smooth(.75,3,q.distance))*smooth(.3,1.7,oldDistance(x,z));
 return mix(h,base(q.x,q.z),strength);
}
// Bounded, shared integer height samples; all terrain grids use the same values.
const heights=new Map(),MAX=90000;
export function terrainHeight(x,z){
 if(!Number.isInteger(x)||!Number.isInteger(z))return height(x,z);
 const k=indexKey(x,z);let h=heights.get(k);if(h!==undefined)return h;
 h=height(x,z);heights.set(k,h);if(heights.size>MAX)heights.delete(heights.keys().next().value);return h;
}
export function renderedHeight(x,z){
 const ix=Math.floor(x),iz=Math.floor(z),u=x-ix,v=z-iz,a=terrainHeight(ix,iz),b=terrainHeight(ix+1,iz),c=terrainHeight(ix,iz+1),d=terrainHeight(ix+1,iz+1);
 return u+v<=1?a+(b-a)*u+(c-a)*v:d+(c-d)*(1-u)+(b-d)*(1-v);
}
