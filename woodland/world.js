import * as T from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
export const SIZE=256, CHUNK=32, CELLS=8;
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const mix=(a,b,t)=>a+(b-a)*t;
export const smooth=(a,b,x)=>{let t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
export function rng(seed){return()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return (seed>>>0)/4294967296}}
const sq=(x)=>x*x;
const spots=[[67,68,10,33],[187,70,6,37],[128,148,8,50],[213,190,5,25],[52,199,-4,29]];
export const trail=new T.CatmullRomCurve3([[55,225],[38,199],[56,168],[93,148],[71,115],[52,86],[74,58],[119,38],[159,49],[192,73],[210,106],[193,139],[172,167],[190,202],[218,226],[166,236],[108,233]].map(([x,z])=>new T.Vector3(x,0,z)),true,'centripetal');
export const routeLength=trail.getLength();
const pathPoints=trail.getSpacedPoints(Math.ceil(routeLength*2));
const D=257, distances=new Float32Array(D*D).fill(999), pathHeight=new Float32Array(D*D);
function raw(x,z){let h=9+2.6*Math.sin(x*.037+z*.018)+2.1*Math.cos(z*.046-x*.013)+.65*Math.sin(x*.13+z*.072)+.32*Math.cos(x*.2-z*.17);
for(const [a,b,v,r] of spots)h+=v*Math.exp(-(sq(x-a)+sq(z-b))/sq(r));return h;}
for(const p of pathPoints){const px=Math.round(p.x),pz=Math.round(p.z),h=raw(p.x,p.z);for(let z=Math.max(0,pz-8);z<=Math.min(256,pz+8);z++)for(let x=Math.max(0,px-8);x<=Math.min(256,px+8);x++){let i=z*D+x,d=Math.hypot(x-p.x,z-p.z);if(d<distances[i]){distances[i]=d;pathHeight[i]=h}}}
function sample(g,x,z){x=clamp(x,0,255.999);z=clamp(z,0,255.999);let a=Math.floor(x),b=Math.floor(z),i=b*D+a,u=x-a,v=z-b;return mix(mix(g[i],g[i+1],u),mix(g[i+D],g[i+D+1],u),v)}
export function pathDistance(x,z){let d=sample(distances,x,z);if(d<2.4){d=99;for(const p of pathPoints){if(Math.abs(p.x-x)<3&&Math.abs(p.z-z)<3)d=Math.min(d,Math.hypot(p.x-x,p.z-z))}}return d;}
export function terrainHeight(x,z){let d=sample(distances,x,z),h=raw(x,z);return d<3?mix(sample(pathHeight,x,z),h,smooth(.8,3,d)):h;}
export function clearing(x,z){return Math.exp(-(sq(x-191)/sq(23)+sq(z-124)/sq(32)))}
export function wet(x,z){return Math.exp(-(sq(x-47)+sq(z-197))/sq(37))}
export function rockiness(x,z){return Math.exp(-(sq(x-80)+sq(z-69))/sq(27))}
export function trailWidth(x,z){return .69+.12*Math.sin(x*.13+z*.08)+.07*Math.sin(z*.63)}
export const start=trail.getPointAt(.015), heading=trail.getTangentAt(.015);
export function chunkData(cx,cz){
 const r=rng(731+cx*5431+cz*19891), x0=cx*CHUNK,z0=cz*CHUNK, trees=[],rocks=[],plants=[],grass=[];
 const randPos=()=>[x0+r()*CHUNK,z0+r()*CHUNK];
 // A fixed stand, with a small meadow, a rocky rise and a shaded hollow.
 for(let i=0;i<100;i++){const [x,z]=randPos();let c=clearing(x,z),d=pathDistance(x,z);if(d<2.05||r()<c*.96||trees.some(t=>Math.hypot(t.x-x,t.z-z)<2.65))continue;
 let s=.66+r()*.58;if(r()<.09)s*=1.25;
 trees.push({x,z,y:terrainHeight(x,z),s,rot:r()*Math.PI*2,kind:Math.floor(r()*4),radius:.22*s});}
 for(let i=0;i<30;i++){let [x,z]=randPos(),d=pathDistance(x,z);if(d<1.1||r()>.22+rockiness(x,z)*.68)continue;let s=.18+r()**2*1.1;rocks.push({x,z,y:terrainHeight(x,z),s,rot:r()*6.28,kind:i%3,radius:s*.56});}
 for(let i=0;i<130;i++){let [x,z]=randPos(),d=pathDistance(x,z);if(d<1.18||r()<.23+clearing(x,z)*.35)continue;let s=.42+r()*.8;plants.push({x,z,y:terrainHeight(x,z),s,rot:r()*6.28,kind:r()<.36+wet(x,z)*.4?0:1});}
 for(let i=0;i<760;i++){let [x,z]=randPos(),d=pathDistance(x,z),c=clearing(x,z);if(d<trailWidth(x,z)+.12||r()>.18+c*.77+(d<2.4?.35:0))continue;let s=.4+r()*.7;grass.push({x,z,y:terrainHeight(x,z),s,rot:r()*6.28,kind:0});}
 return {trees,rocks,plants,grass};
}
