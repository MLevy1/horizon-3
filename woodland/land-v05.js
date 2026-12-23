// A small, continuous terrain-detail field layered over the authored woodland.
import {terrainHeight as baseHeight,pathDistance,trailWidth,wet,rockiness,smooth,mix} from './world.js';
function hash(x,z){let h=Math.imul(x,374761393)^Math.imul(z,668265263);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967296;}
function noise(x,z,s){let u=x/s,v=z/s,a=Math.floor(u),b=Math.floor(v),p=u-a,q=v-b;p=p*p*(3-2*p);q=q*q*(3-2*q);return mix(mix(hash(a,b),hash(a+1,b),p),mix(hash(a,b+1),hash(a+1,b+1),p),q);}
export function terrainDelta(x,z){
 const edge=smooth(.12,2.4,pathDistance(x,z)-trailWidth(x,z));
 const broad=(noise(x+47,z-21,5.5)-.5)*.60,small=(noise(x-77,z+17,2.1)-.5)*.23;
 const hollows=-.24*smooth(.65,.94,noise(x+104,z-72,8))*wet(x,z);
 return (broad+small+hollows)*(.19+.81*edge)+edge*rockiness(x,z)*(noise(x-15,z+89,3.8)-.5)*.25;
}
// The geometry and ground-detail systems share integer grid heights. Cache
// these once on demand; thousands of detail meshes can then reuse the same samples.
const MIN=-130,WIDTH=517,grid=new Float64Array(WIDTH*WIDTH).fill(NaN);
export function terrainHeight(x,z){
 if(Number.isInteger(x)&&Number.isInteger(z)&&x>=MIN&&z>=MIN&&x<MIN+WIDTH&&z<MIN+WIDTH){
  const i=(z-MIN)*WIDTH+x-MIN;let h=grid[i];if(Number.isNaN(h)){h=baseHeight(x,z)+terrainDelta(x,z);grid[i]=h;}return h;
 }
 return baseHeight(x,z)+terrainDelta(x,z);
}
export function renderedHeight(x,z){
 const ix=Math.floor(x),iz=Math.floor(z),u=x-ix,v=z-iz;
 const a=terrainHeight(ix,iz),b=terrainHeight(ix+1,iz),c=terrainHeight(ix,iz+1),d=terrainHeight(ix+1,iz+1);
 return u+v<=1?a+(b-a)*u+(c-a)*v:d+(c-d)*(1-u)+(b-d)*(1-v);
}
export function adjustChunk(data){
 // Preserve the original placements and RNG, but seat everything on the new triangles.
 for(const a of data.trees)a.y=renderedHeight(a.x,a.z)-(a.kind===4?.025:.04);
 for(const key of ['rocks','plants','grass'])for(const a of data[key])a.y=renderedHeight(a.x,a.z);
 return data;
}
