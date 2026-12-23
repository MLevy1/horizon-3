// A small bank-specific plant asset: tapered sedge blades and occasional
// brown seed heads, using alpha-tested instanced cards like the other plants.
import * as T from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import {rng} from './world.js';
export function buildReeds(){
 const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d'),r=rng(71331);
 for(let i=0;i<25;i++){
  const x=118+r()*21,ex=25+r()*206,y=22+r()*128,w=2+r()*4,q=70+r()*65;
  g.fillStyle='rgb('+Math.round(q*.86)+','+Math.round(q*1.17)+','+Math.round(q*.58)+')';
  g.beginPath();g.moveTo(x-w,254);g.bezierCurveTo(x+(ex-x)*.11,y+101,ex,y+34,ex,y);g.bezierCurveTo(ex,y+39,x+(ex-x)*.21,y+114,x+w,254);g.fill();
 }
 for(let i=0;i<4;i++){const x=103+r()*50,ex=67+r()*124,y=13+r()*56;g.strokeStyle='#789043';g.lineWidth=3;g.beginPath();g.moveTo(x,254);g.lineTo(ex,y);g.stroke();g.fillStyle='#79613c';g.beginPath();g.ellipse(ex,y+8,4.0,10,0,0,Math.PI*2);g.fill();}
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=2;
 const mat=new T.MeshLambertMaterial({map,alphaTest:.38,side:T.DoubleSide,color:0xe3e7c4});
 function geometry(n){const p=[],u=[],norm=[];for(let i=0;i<n;i++){let g=new T.PlaneGeometry(.64,1.15);g.rotateY(i*Math.PI/n);g.translate(0,.56,0);let a=g.toNonIndexed();p.push(...a.attributes.position.array);u.push(...a.attributes.uv.array);norm.push(...a.attributes.normal.array);a.dispose();g.dispose();}let out=new T.BufferGeometry();out.setAttribute('position',new T.Float32BufferAttribute(p,3));out.setAttribute('uv',new T.Float32BufferAttribute(u,2));out.setAttribute('normal',new T.Float32BufferAttribute(norm,3));out.computeBoundingSphere();return out;}
 return {reeds:geometry(3),lowReeds:geometry(2),reedsMat:mat};
}
