// Layout data is independent of render chunks. Only nearby, requested chunks
// are generated; all placement is deterministic so eviction is harmless.
import {CHUNK} from './world.js';
import {habitatChunkData,adultTrees} from './habitat-v07.js';
import {makeFeatures,featureObstructs} from './features-v07.js';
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
   for(const k of ['plants','grass','shrubs','meadow'])c.filtered[k]=full[k].filter(a=>!f.some(v=>featureObstructs(a.x,a.z,v)));
  }return {x,z,data:c.filtered,features:c.features};
 }
 function prune(x,z,r){for(const [k,c] of records)if(chunkDistance(c.x,c.z,x,z)>r){records.delete(k);obstacleCache.delete(k);}}
 function distant(x,z){const c=records.get(key(x,z));return c?c.data.trees.filter(t=>t.kind!==4):adultTrees(x,z);}
 return {get,render,obstructs,prune,distant,records};
}
