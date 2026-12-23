import * as T from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import {rng} from './world.js';
import {buildTreeLibrary} from './forest-v03.js';
const canvas=(w,h=w)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
function tex(c,repeat=false){const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;if(repeat){t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;}return t;}
const rgb=(r,g,b)=>'rgb('+[r,g,b].map(x=>Math.max(0,Math.min(255,x|0))).join(',')+')';
export function groundTexture(){
 const c=canvas(512),g=c.getContext('2d'),r=rng(800),im=g.createImageData(512,512);
 for(let y=0;y<512;y++)for(let x=0;x<512;x++){let i=(y*512+x)*4,n=(r()-.5)*38+9*Math.sin(x*.17)*Math.cos(y*.13)+6*Math.sin(x*.043+y*.078);im.data[i]=130+n;im.data[i+1]=122+n;im.data[i+2]=103+n;im.data[i+3]=255;}
 g.putImageData(im,0,0);for(let i=0;i<24000;i++){let x=r()*512,y=r()*512,s=.4+r()*2.2,q=105+r()*77;g.fillStyle=rgb(q+8,q,q-10);g.beginPath();g.ellipse(x,y,s,s*.52,r()*6.28,0,6.28);g.fill();}
 return tex(c,true);
}
export function litterTexture(){
 const c=canvas(512),g=c.getContext('2d'),r=rng(402);g.fillStyle='#8a826b';g.fillRect(0,0,512,512);
 for(let i=0;i<18000;i++){let q=90+r()*80;g.fillStyle=rgb(q+12,q+3,q-12);g.fillRect(r()*512,r()*512,1+r()*3,1+r()*2);}
 for(let i=0;i<1100;i++){let x=r()*512,y=r()*512,l=3+r()*10,w=l*(.35+r()*.35);g.save();g.translate(x,y);g.rotate(r()*6.28);let q=80+r()*85;g.fillStyle=rgb(q+24,q+5,q-20);g.beginPath();g.moveTo(-l,0);g.bezierCurveTo(-l*.1,-w,l*.6,-w*.7,l,0);g.bezierCurveTo(l*.3,w,-l*.4,w*.8,-l,0);g.fill();g.strokeStyle='#483c2480';g.lineWidth=.55;g.beginPath();g.moveTo(-l,0);g.lineTo(l,0);g.stroke();g.restore();}
 return tex(c,true);
}
export function barkTexture(){
 const c=canvas(256,512),g=c.getContext('2d'),r=rng(441);g.fillStyle='#796f60';g.fillRect(0,0,256,512);
 for(let i=0;i<800;i++){let x=r()*256,y=r()*512,len=15+r()*100,q=53+r()*83;g.strokeStyle=rgb(q+6,q+1,q-7);g.lineWidth=.5+r()*3.5;g.beginPath();g.moveTo(x,y);g.lineTo(x+(r()-.5)*7,y+len*.4);g.lineTo(x+(r()-.5)*9,y+len);g.stroke();}
 for(let i=0;i<420;i++){g.fillStyle='#bab49b24';g.fillRect(r()*256,r()*512,r()*4,r()*18);}
 return tex(c,true);
}
function foliageTexture(){
 const c=canvas(256),g=c.getContext('2d'),r=rng(844);
 for(let i=0;i<470;i++){let a=r()*6.283,rad=Math.sqrt(r())*(.77+r()*.23),x=128+Math.cos(a)*rad*123,y=128+Math.sin(a)*rad*117;let s=4+r()*9,l=s*(1.3+r()*.6),q=65+r()*74;g.save();g.translate(x,y);g.rotate(r()*6.28);g.fillStyle=rgb(q*.77,q+20,q*.49);g.beginPath();g.moveTo(-l,0);g.quadraticCurveTo(-l*.08,-s,l,0);g.quadraticCurveTo(0,s,-l,0);g.fill();g.strokeStyle='#dce6a42f';g.lineWidth=.7;g.beginPath();g.moveTo(-l*.8,0);g.lineTo(l*.78,0);g.stroke();g.restore();}
 return tex(c);
}
function plantTexture(fern){
 const c=canvas(256),g=c.getContext('2d'),r=rng(fern?98:99);
 for(let i=0;i<(fern?9:45);i++){let x=128+(r()-.5)*45,y=250,ex=20+r()*216,ey=fern?35+r()*100:50+r()*150;
 if(fern){let mx=(x+ex)*.5+(ex-x)*.15,my=ey-27;g.strokeStyle='#839351';g.lineWidth=2;g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(mx,my,ex,ey);g.stroke();for(let j=1;j<13;j++){let t=j/13,u=1-t,px=u*u*x+2*u*t*mx+t*t*ex,py=u*u*y+2*u*t*my+t*t*ey;let w=20*Math.sin(Math.PI*t)*(.85+r()*.3);for(let side of [-1,1]){g.fillStyle=rgb(57+r()*44,100+r()*45,38+r()*33);g.beginPath();g.moveTo(px,py);g.quadraticCurveTo(px+side*w*.7,py-11,px+side*w,py-14);g.quadraticCurveTo(px+side*w*.45,py+2,px,py);g.fill();}}}
 else{let q=62+r()*65;g.fillStyle=rgb(q*.85,q+30,q*.43);let w=1.5+r()*5;g.beginPath();g.moveTo(x-w,y);g.quadraticCurveTo(x+(ex-x)*.23,ey+36,ex,ey);g.quadraticCurveTo(x+(ex-x)*.27+w,ey+40,x+w,y);g.closePath();g.fill();}
 }return tex(c);
}
function merge(gs){const p=[],n=[],uv=[];for(let g of gs){if(g.index)g=g.toNonIndexed();p.push(...g.attributes.position.array);n.push(...g.attributes.normal.array);uv.push(...g.attributes.uv.array);}const b=new T.BufferGeometry();b.setAttribute('position',new T.Float32BufferAttribute(p,3));b.setAttribute('normal',new T.Float32BufferAttribute(n,3));b.setAttribute('uv',new T.Float32BufferAttribute(uv,2));b.computeBoundingSphere();return b;}
function limb(a,b,r1,r2,sides=7){const v=new T.Vector3().subVectors(b,a),g=new T.CylinderGeometry(r2,r1,v.length(),sides,1);g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.normalize()));g.translate((a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2);return g;}
function card(x,y,z,s,rx,ry,rz=0){let g=new T.PlaneGeometry(s,s);g.rotateX(rx);g.rotateY(ry);g.rotateZ(rz);g.translate(x,y,z);return g;}
export function buildAssets(){
 const trees=buildTreeLibrary();
 const fernMat=new T.MeshLambertMaterial({map:plantTexture(true),alphaTest:.4,side:T.DoubleSide,color:0xd5dbbb});
 const grassMat=new T.MeshLambertMaterial({map:plantTexture(false),alphaTest:.4,side:T.DoubleSide,color:0xd7d8b1});
 const fern=merge([card(0,.45,0,.95,0,0),card(0,.45,0,.95,0,Math.PI/2),card(0,.45,0,.95,0,Math.PI/4)]);
 const grass=merge([card(0,.25,0,.52,0,0),card(0,.25,0,.52,0,Math.PI/2)]);
 const rocks=[];for(let k=0;k<3;k++){let r=rng(643+k),g=new T.IcosahedronGeometry(1,1),p=g.attributes.position;for(let i=0;i<p.count;i++){let x=p.getX(i),y=p.getY(i),z=p.getZ(i),f=1+.12*Math.sin(x*11+y*17+z*14+k);p.setXYZ(i,x*f,y*f*.67,z*f*.81)}g.computeVertexNormals();g.computeBoundingSphere();rocks.push(g);}
 return {trees,fern,grass,fernMat,grassMat,rocks,rockMat:new T.MeshStandardMaterial({color:0x797b70,roughness:1,flatShading:true})};
}
