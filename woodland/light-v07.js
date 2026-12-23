// Locally streamed, world-aligned light tiles with a one-metre sampling gutter.
// Sun-facing foliage clusters are projected onto the terrain once, not per frame.
import * as T from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import {CHUNK,terrainHeight as oldHeight,clamp} from './world.js';
import {terrainHeight} from './land-v07.js';
import {species} from './forest-v03.js';
export const SUN=[-32,55,-21];
const STEP=.25,PAD=1,N=136,LIGHT_SPAN=CHUNK+2*PAD;
const SX=-SUN[0]/SUN[1],SZ=-SUN[2]/SUN[1];
const fade=t=>t*t*(3-2*t);
const at=(x,z)=>x<224?oldHeight(x,z):terrainHeight(x,z);
function project(x,y,z){
 let h=Math.max(0,y-at(x,z)),a=x+h*SX,b=z+h*SZ;
 // Iterate against the local ground slope instead of projecting onto a flat plane.
 for(let i=0;i<2;i++){h=Math.max(0,y-at(a,b));a=x+h*SX;b=z+h*SZ;}
 return [a,b];
}
function stamps(geometry){
 // Low-LOD leaf cards are non-indexed quads (six vertices); use their real centers.
 const p=geometry.attributes.position,result=[];
 for(let i=0;i<p.count;i+=6){
  let x=0,y=0,z=0;for(let j=i;j<i+6;j++){x+=p.getX(j);y+=p.getY(j);z+=p.getZ(j);}
  x/=6;y/=6;z/=6;let r=0;
  for(let j=i;j<i+6;j++)r=Math.max(r,Math.hypot(p.getX(j)-x,p.getY(j)-y,p.getZ(j)-z));
  result.push({x,y,z,r:r*.63});
 }return result;
}
function bakeTile(chunks,models,cxTile,czTile){
 const minX=cxTile*CHUNK-PAD,minZ=czTile*CHUNK-PAD;
 const trans=new Uint8Array(N*N).fill(255),ambient=new Uint8Array(N*N).fill(255);
 // Stamp softly feathered crowns, canopy clusters and ground contacts.
 function stamp(buf,x,z,rx,rz,opacity){
  const cx=(x-minX)/STEP-.5,cz=(z-minZ)/STEP-.5,ax=Math.max(rx/STEP,.8),az=Math.max(rz/STEP,.8);
  const x0=Math.max(0,Math.ceil(cx-ax)),x1=Math.min(N-1,Math.floor(cx+ax)),z0=Math.max(0,Math.ceil(cz-az)),z1=Math.min(N-1,Math.floor(cz+az));
  for(let j=z0;j<=z1;j++){const dy=(j-cz)/az,dy2=dy*dy;let index=j*N+x0;
   for(let i=x0;i<=x1;i++,index++){let dx=(i-cx)/ax,d=dx*dx+dy2;if(d>=1)continue;
    const strength=opacity*fade(Math.min(1,(1-d)*2.1));
    buf[index]=Math.round(buf[index]*(1-strength));
   }
  }
 }

 for(const ch of chunks){
  for(const t of ch.data.trees){
   const p=species[t.kind],c=Math.cos(t.rot),s=Math.sin(t.rot),w=Math.max(t.sx,t.sz);
   // Broad shade from overhead foliage; very local ambient occlusion at trunk bases.
   stamp(ambient,t.x,t.z,p.crown*t.sx*1.33,p.crown*t.sz*1.33,t.kind===4?.06:.10);
   stamp(ambient,t.x,t.z,t.radius+.48,t.radius+.48,.57);
   for(const l of models[t.kind]){
    const lx=l.x*t.sx,lz=l.z*t.sz,x=t.x+c*lx+s*lz,z=t.z-s*lx+c*lz,y=t.y+l.y*t.sy;
    const [a,b]=project(x,y,z),r=l.r*w;
    stamp(trans,a,b,r*1.10,r*.96,.43);
   }
   // Narrow projected trunk shadow joins the base to the canopy shadow.
   const height=p.start*p.height*t.sy,steps=Math.max(1,Math.ceil(height*.9));
   for(let j=1;j<=steps;j++){let h=height*j/steps,[a,b]=project(t.x,t.y+h,t.z);stamp(trans,a,b,t.radius+.14,t.radius+.10,.42);}
  }
  // Contact shading follows newly embedded rock and fallen wood. Only a few
  // local stamps per feature; canopy projection remains the validated v0.04 bake.
  for(const a of ch.features.logs){
   const n=Math.ceil(a.len/.34);for(let j=0;j<=n;j++){const t=j/n,x=a.a.x+(a.b.x-a.a.x)*t,z=a.a.z+(a.b.z-a.a.z)*t;stamp(ambient,x,z,a.rad+.24,a.rad+.24,.25);stamp(trans,x+.18,z+.12,a.rad+.14,a.rad+.14,.22);}
  }
  for(const a of ch.features.rocks){stamp(ambient,a.x,a.z,a.sx*1.05+.15,a.sz*1.15+.15,.52);stamp(trans,a.x+a.h*.48,a.z+a.h*.31,a.sx*.86,a.sz*.86,.48);}
  for(const a of ch.data.rocks){
   stamp(ambient,a.x,a.z,a.s*1.13+.12,a.s*.83+.12,.53);
   const [x,z]=project(a.x,a.y+a.s*.40,a.z);
   stamp(trans,x,z,a.s*.84+.10,a.s*.64+.10,.53);
  }
 }
 // Combine cool skylight and warmer direct sunlight in linear space. A little
 // leaf-scale variation breaks up the penumbra without adding shader noise.
 const data=new Uint8Array(N*N*4);
 for(let z=0;z<N;z++)for(let x=0;x<N;x++){
  const i=z*N+x,k=i*4,a=Math.max(.53,ambient[i]/255),t=trans[i]/255;
  let h=Math.imul(x+Math.round(minX/STEP)+549,374761393)^Math.imul(z+Math.round(minZ/STEP)+523,668265263);h=Math.imul(h^(h>>>13),1274126177);
  const n=((h^(h>>>16))>>>0)/4294967296;
  const d=clamp(t+(.5-n)*.24*(1-t)*(.45+.55*t),0,1);
  data[k]=Math.round(255*a*(.53+.47*d));
  data[k+1]=Math.round(255*a*(.59+.41*d));
  data[k+2]=Math.round(255*a*(.65+.35*d));
  data[k+3]=255;
 }
 const texture=new T.DataTexture(data,N,N,T.RGBAFormat,T.UnsignedByteType);
 texture.colorSpace=T.NoColorSpace;texture.magFilter=T.LinearFilter;texture.minFilter=T.LinearFilter;texture.generateMipmaps=false;texture.needsUpdate=true;
 // Same bilinear sampling for low objects and the stock terrain fallback.
 function sample(x,z,out){
  const u=clamp((x-minX)/STEP-.5,0,N-1),v=clamp((z-minZ)/STEP-.5,0,N-1),
   a=Math.floor(u),b=Math.floor(v),j=Math.min(a+1,N-1),k=Math.min(b+1,N-1),fx=u-a,fz=v-b;
  const p=(b*N+a)*4,q=(b*N+j)*4,r=(k*N+a)*4,s=(k*N+j)*4;
  const channel=c=>((data[p+c]*(1-fx)+data[q+c]*fx)*(1-fz)+(data[r+c]*(1-fx)+data[s+c]*fx)*fz)/255;
  return out.setRGB(channel(0),channel(1),channel(2));
 }
 return {texture,sample,origin:new T.Vector3(minX,minZ,LIGHT_SPAN)};
}

// A tile is created only when its detailed terrain or objects are requested.
// The overlapping gutter and globally indexed noise make neighboring tile
// texels identical, even when tiles are built in a different order.
export function createLighting(getLayout,trees){
 const models=trees.map(t=>stamps(t.lowLeaves)),tiles=new Map(),key=(x,z)=>x+','+z;
 const whiteTex=new T.DataTexture(new Uint8Array([255,255,255,255]),1,1,T.RGBAFormat);whiteTex.needsUpdate=true;
 const white={texture:whiteTex,origin:new T.Vector3(0,0,1)};
 function tile(cx,cz){const k=key(cx,cz);let t=tiles.get(k);if(t)return t;
  const chunks=[];for(let z=cz-1;z<=cz+1;z++)for(let x=cx-1;x<=cx+1;x++)chunks.push(getLayout(x,z));
  t=bakeTile(chunks,models,cx,cz);tiles.set(k,t);return t;
 }
 function sample(x,z,out){return tile(Math.floor(x/CHUNK),Math.floor(z/CHUNK)).sample(x,z,out);}
 function prune(x,z,r,keep=()=>false){for(const [k,t] of tiles){const [cx,cz]=k.split(',').map(Number);if(Math.hypot(Math.max(cx*CHUNK-x,0,x-(cx+1)*CHUNK),Math.max(cz*CHUNK-z,0,z-(cz+1)*CHUNK))>r&&!keep(cx,cz)){t.texture.dispose();tiles.delete(k);}}}
 return {tile,sample,prune,white,tiles};
}
