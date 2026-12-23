// Layout data is independent of render chunks. Only nearby, requested chunks
// are generated; all placement is deterministic so eviction is harmless.
import {CHUNK} from './world.js';
import {habitatChunkData as oldData,adultTrees as oldAdults} from './habitat-v07.js';
import {affectedChunk,bankZone,waterProfile,renderedHeight} from './hydro-v08.js';
import {bridgeAt} from './bridge-v08.js';
import {rng,pathDistance,trailWidth} from './world.js';
import {pathDistance as newPath} from './land-v07.js';
import {makeFeatures,featureObstructs} from './features-v08.js';
function dryObject(a,key){
 const pad=key==='trees'?a.radius+.42:key==='rocks'?a.radius*.7+.07:.10;
 if(bankZone(a.x,a.z,pad)||bridgeAt(a.x,a.z,pad))return false;
 a.y=renderedHeight(a.x,a.z)-(key==='trees'?(a.kind===4?.025:.04):0);return true;
}
function habitatChunkData(cx,cz,cover=true){
 const data=oldData(cx,cz,cover);data.reeds=[];
 if(!affectedChunk(cx,cz))return data;
 for(const key of ['trees','rocks','plants','grass','shrubs','meadow'])data[key]=data[key].filter(a=>dryObject(a,key));
 if(cover){const r=rng(713991+Math.imul(cx,19471)+Math.imul(cz,8231));
  for(let i=0;i<480;i++){const x=(cx+r())*CHUNK,z=(cz+r())*CHUNK,q=waterProfile(x,z);if(!q||q.sd<-.15||q.sd>1.65||r()>.68||newPath(x,z)<trailWidth(x,z)+.42||bridgeAt(x,z,.5))continue;
   data.reeds.push({x,z,y:renderedHeight(x,z)-.04,s:.56+r()*.76,rot:r()*Math.PI*2});
  }
 }return data;
}
function adultTrees(cx,cz){const t=oldAdults(cx,cz);return affectedChunk(cx,cz)?t.filter(a=>dryObject(a,'trees')):t;}
export const chunkDistance=(cx,cz,x,z)=>Math.hypot(Math.max(cx*CHUNK-x,0,x-(cx+1)*CHUNK),Math.max(cz*CHUNK-z,0,z-(cz+1)*CHUNK));
export function createLayout(){
 const records=new Map(),obstacleCache=new Map(),key=(x,z)=>x+','+z;
 function raw(x,z){const k=key(x,z);let c=records.get(k);if(!c){c={x,z,data:habitatChunkData(x,z,false),features:null,filtered:null};records.set(k,c);}return c;}
 function neighborhood(x,z,fn){const r=[];for(let j=z-1;j<=z+1;j++)for(let i=x-1;i<=x+1;i++)r.push(fn(i,j));return r;}
 function get(x,z){const c=raw(x,z);if(!c.features)c.features=makeFeatures(c,neighborhood(x,z,raw));return c;}
 function obstacleNeighbors(cx,cz){const k=key(cx,cz);let f=obstacleCache.get(k);if(!f){f=neighborhood(cx,cz,get).map(r=>r.features);obstacleCache.set(k,f);}return f;}
 function obstructs(x,z){return obstacleNeighbors(Math.floor(x/CHUNK),Math.floor(z/CHUNK)).some(f=>featureObstructs(x,z,f));}
 function render(x,z){
  const c=get(x,z);if(!c.filtered){const f=obstacleNeighbors(x,z),full=habitatChunkData(x,z);c.filtered={...full,trees:c.data.trees,rocks:c.data.rocks};
   for(const k of ['plants','grass','shrubs','meadow','reeds'])c.filtered[k]=full[k].filter(a=>!f.some(v=>featureObstructs(a.x,a.z,v)));
  }return {x,z,data:c.filtered,features:c.features};
 }
 function prune(x,z,r){for(const [k,c] of records)if(chunkDistance(c.x,c.z,x,z)>r){records.delete(k);obstacleCache.delete(k);}}
 function distant(x,z){const c=records.get(key(x,z));return c?c.data.trees.filter(t=>t.kind!==4):adultTrees(x,z);}
 return {get,render,obstructs,prune,distant,records};
}
