// Fixed freshwater network. Author-defined downhill water levels, shared by
// terrain, water meshes, bank material, vegetation and player collision.
import * as T from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import {clamp,smooth,mix,CHUNK} from './world.js';
import {terrainHeight as oldHeight,pathDistance,routes} from './land-v07.js';
export const POND={x:232,z:129,rx:12.8,rz:9.2,level:3.90};
const creek=[[380,220,13.55],[367,216,12.45],[355,207,10.90],[340,201,9.00],[331,187,7.72],[320,178,6.72],[313,166,6.50],[304,153,6.30],[287,147,6.03],[272,137,5.72],[257,129,4.02],[242,127,3.90],[232,129,3.90]];
const feeder=[[167,78,16.85],[180,85,15.45],[191,94,13.50],[200,99,11.94],[205,108,8.46],[211,117,5.25],[219,122,4.03],[223,124,3.90],[228,126,3.90],[232,129,3.90]];
const specs=[{points:creek,width:1.82,depth:.67},{points:feeder,width:1.30,depth:.48}];
const CELL=8,R=14,buckets=new Map(),key=(x,z)=>x+','+z;
const curves=[];
for(let kind=0;kind<specs.length;kind++){
 const spec=specs[kind],points=spec.points,curve=new T.CatmullRomCurve3(points.map(([x,z])=>new T.Vector3(x,0,z)),false,'centripetal'),n=Math.ceil(curve.getLength()*3),samples=[];
 for(let i=0;i<=n;i++){const t=i/n,p=curve.getPoint(t),u=t*(points.length-1),j=Math.min(points.length-2,Math.floor(u)),level=mix(points[j][2],points[j+1][2],u-j);
  const width=spec.width*(.50+.50*smooth(0,.18,t))*(.92+.11*Math.sin(t*21+kind)+.06*Math.sin(t*49));
  const depth=spec.depth*(.60+.40*smooth(0,.22,t));samples.push({x:p.x,z:p.z,level,width,depth,t});}
 curves.push({curve,samples,kind});
 for(let i=1;i<samples.length;i++){const a=samples[i-1],b=samples[i],dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz),seg={a,b,dx,dz,len,kind};
  for(let z=Math.floor((Math.min(a.z,b.z)-R)/CELL);z<=Math.floor((Math.max(a.z,b.z)+R)/CELL);z++)for(let x=Math.floor((Math.min(a.x,b.x)-R)/CELL);x<=Math.floor((Math.max(a.x,b.x)+R)/CELL);x++){
   const k=key(x,z);if(!buckets.has(k))buckets.set(k,[]);buckets.get(k).push(seg);
  }
 }
}
export const waterRoutes=curves;
function pondProfile(x,z){
 const dx=x-POND.x,dz=z-POND.z;
 if(Math.abs(dx)>POND.rx+12||Math.abs(dz)>POND.rz+12)return null;
 const ang=Math.atan2(dz/POND.rz,dx/POND.rx),r=Math.hypot(dx/POND.rx,dz/POND.rz),rim=1+.065*Math.sin(ang*3+.8)+.036*Math.cos(ang*5-1.2);
 const sd=(r-rim)*POND.rz;if(sd>10)return null;
 return {sd,level:POND.level,width:POND.rz,depth:1.46,fx:0,fz:0,pond:1,kind:2};
}
export function waterProfile(x,z){
 const list=buckets.get(key(Math.floor(x/CELL),Math.floor(z/CELL)));let best=null,bestDist=R*R;
 if(list)for(const s of list){const {a,b,dx,dz,len}=s,t=clamp(((x-a.x)*dx+(z-a.z)*dz)/(len*len||1),0,1),u=a.x+dx*t,v=a.z+dz*t,d=(x-u)**2+(z-v)**2;
  if(d<bestDist){bestDist=d;const width=mix(a.width,b.width,t);best={sd:Math.sqrt(d)-width,level:mix(a.level,b.level,t),width,depth:mix(a.depth,b.depth,t),fx:dx/len*(.72+2.4*clamp((a.level-b.level)/len,0,.45)),fz:dz/len*(.72+2.4*clamp((a.level-b.level)/len,0,.45)),pond:0,kind:s.kind};}
 }
 const p=pondProfile(x,z);
 // A common basin surface, smoothly joined to the last metres of both feeders.
 if(p&&(!best||p.sd<best.sd)){if(best&&p.sd>-.9&&best.sd<1.0){const t=smooth(.0,1.5,p.sd-best.sd+1.5);p.fx=best.fx*(1-t);p.fz=best.fz*(1-t);}return p;}
 if(best&&best.sd<10)return best;return p;
}
export function sculptedHeight(x,z){
 const base=oldHeight(x,z),q=waterProfile(x,z);if(!q||q.sd>=9)return base;
 const s=q.sd;
 let target;
 if(s<0){const inside=clamp(-s/q.width,0,1);target=q.level-q.depth*(1-(1-inside)**2);}
 else target=q.level+s*(.30+.08*smooth(1,4,s));
 // The bank profile is strongest at the shore and feathers into the old terrain.
 // Wider feather where local ground would otherwise create a deep trench.
 const strength=1-smooth(1.1,9,s);
 return mix(base,target,strength);
}
const cache=new Map(),MAX=90000;
export function terrainHeight(x,z){
 if(!Number.isInteger(x)||!Number.isInteger(z))return sculptedHeight(x,z);
 const k=key(x,z),v=cache.get(k);if(v!==undefined)return v;const h=sculptedHeight(x,z);cache.set(k,h);if(cache.size>MAX)cache.delete(cache.keys().next().value);return h;
}
export function renderedHeight(x,z){
 const ix=Math.floor(x),iz=Math.floor(z),u=x-ix,v=z-iz,a=terrainHeight(ix,iz),b=terrainHeight(ix+1,iz),c=terrainHeight(ix,iz+1),d=terrainHeight(ix+1,iz+1);
 return u+v<=1?a+(b-a)*u+(c-a)*v:d+(c-d)*(1-u)+(b-d)*(1-v);
}
export function waterDepth(x,z){const q=waterProfile(x,z);return q&&q.sd<1.5?Math.max(0,q.level-renderedHeight(x,z)):0;}
export function affectedChunk(cx,cz){
 const x=cx*CHUNK,z=cz*CHUNK;
 if(x+CHUNK<POND.x-POND.rx-12||x>POND.x+POND.rx+12||z+CHUNK<POND.z-POND.rz-12||z>POND.z+POND.rz+12){
  for(let j=Math.floor(z/CELL);j<=Math.floor((z+CHUNK)/CELL);j++)for(let i=Math.floor(x/CELL);i<=Math.floor((x+CHUNK)/CELL);i++)if(buckets.has(key(i,j)))return true;return false;
 }return true;
}
export const bankZone=(x,z,margin=0)=>{const q=waterProfile(x,z);return !!q&&q.sd<margin;};
// Actual wet chunks, including a two metre safety margin for clipped shoreline.
const wetChunks=new Set();
function markWet(x,z,rX,rZ=rX){for(let j=Math.floor((z-rZ)/CHUNK);j<=Math.floor((z+rZ)/CHUNK);j++)for(let i=Math.floor((x-rX)/CHUNK);i<=Math.floor((x+rX)/CHUNK);i++)wetChunks.add(key(i,j));}
for(const r of waterRoutes)for(const p of r.samples)markWet(p.x,p.z,p.width+2);
markWet(POND.x,POND.z,POND.rx+3,POND.rz+3);
export const wetChunk=(x,z)=>wetChunks.has(key(x,z));
