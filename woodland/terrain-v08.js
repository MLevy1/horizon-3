// All resolutions share the same one-metre perimeter, even if their interiors
// are 2, 4 or 8 m grids. Boundary cells are triangulated to those exact vertices.
import * as T from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import {CHUNK} from './land-v07.js';
import {terrainHeight} from './hydro-v08.js';
import {surfaceFields} from './ground-v08.js';
export function terrainGeometry(cx,cz,step){
 const pos=[],norm=[],color=[],fields=[],uv=[],idx=[],vertices=new Map(),c=new T.Color(),x0=cx*CHUNK,z0=cz*CHUNK;
 function vertex(x,z){
  const key=x+','+z;if(vertices.has(key))return vertices.get(key);
  const X=x0+x,Z=z0+z,n=new T.Vector3(terrainHeight(X-.25,Z)-terrainHeight(X+.25,Z),.5,terrainHeight(X,Z-.25)-terrainHeight(X,Z+.25)).normalize(),h=terrainHeight(X,Z),f=surfaceFields(X,Z);
  pos.push(X,h,Z);norm.push(n.x,n.y,n.z);fields.push(f.moss,f.grass,f.mineral);uv.push(X/3.6,Z/3.6);
  const v=.93+(.5+.5*Math.sin(X*.83+Math.cos(Z*.38))*Math.sin(Z*.77))*.07;
  c.setRGB(v*(1-f.damp*.085),v*(1-f.damp*.06),v*(1-f.damp*.045),T.SRGBColorSpace);
  const e=f,dry=e.prairie*(.40+.60*e.patch);c.r*=1+.10*dry;c.g*=1-.07*dry;c.b*=1-.22*dry;
  if(step>=4)c.multiplyScalar(.96-.46*e.density);
  c.multiplyScalar(1-.23*f.bank);
  color.push(c.r,c.g,c.b);
  const i=pos.length/3-1;vertices.set(key,i);return i;
 }
 for(let z=0;z<CHUNK;z+=step)for(let x=0;x<CHUNK;x+=step){
  const a=vertex(x,z),b=vertex(x,z+step),c=vertex(x+step,z),d=vertex(x+step,z+step);
  if(step===1||(x>0&&z>0&&x+step<CHUNK&&z+step<CHUNK)){idx.push(a,b,c,c,b,d);continue;}
  const ring=[a];
  if(x===0)for(let i=1;i<step;i++)ring.push(vertex(x,z+i));ring.push(b);
  if(z+step===CHUNK)for(let i=1;i<step;i++)ring.push(vertex(x+i,z+step));ring.push(d);
  if(x+step===CHUNK)for(let i=1;i<step;i++)ring.push(vertex(x+step,z+step-i));ring.push(c);
  if(z===0)for(let i=1;i<step;i++)ring.push(vertex(x+step-i,z));
  const mid=vertex(x+step/2,z+step/2);for(let i=0;i<ring.length;i++)idx.push(mid,ring[i],ring[(i+1)%ring.length]);
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(norm,3));g.setAttribute('color',new T.Float32BufferAttribute(color,3));g.setAttribute('groundFields',new T.Float32BufferAttribute(fields,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeBoundingSphere();return g;
}
