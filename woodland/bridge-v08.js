// Trail-crossing decks with physical walk surfaces and simple timber construction.
import * as T from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import {clamp,mix,rng} from './world.js';
import {routes} from './land-v07.js';
import {waterProfile,waterDepth,renderedHeight} from './hydro-v08.js';
const V=(x,y,z)=>new T.Vector3(x,y,z);
export const bridges=[];
for(let ri=0;ri<routes.length;ri++){
 const route=routes[ri],pts=route.getSpacedPoints(Math.ceil(route.getLength()*5));let i=1;
 while(i<pts.length-1){
  const q=waterProfile(pts[i].x,pts[i].z);
  if(!q||q.sd>.05){i++;continue;}
  const first=i;while(i<pts.length-1){const q=waterProfile(pts[i].x,pts[i].z);if(!q||q.sd>.05)break;i++;}
  const last=i-1;if(last-first<2)continue;
  const lo=Math.max(0,first-11),hi=Math.min(pts.length-1,last+11),a=pts[lo],b=pts[hi],dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz),ux=dx/len,uz=dz/len;
  const ax=a.x,az=a.z,y0=renderedHeight(ax,az)+.035,y1=renderedHeight(b.x,b.z)+.035;
  // A gently graded deck bridges the bank elevations instead of a high
  // flat platform with a steep ramp. Add a small arch only for clearance.
  let lift=0;for(let k=1;k<48;k++){const t=k/48,u=t*len,x=ax+ux*u,z=az+uz*u,q=waterProfile(x,z),line=mix(y0,y1,t);
   const required=Math.max(renderedHeight(x,z)+.035,q&&q.sd<.0?q.level+.57:-Infinity);
   lift=Math.max(lift,(required-line)/Math.max(.12,Math.sin(Math.PI*t)));
  }
  bridges.push({ax,az,ux,uz,len,y0,y1,lift:clamp(lift,0,.48),ramp0:len/3,ramp1:len/3,width:2.12,route:ri});
 }
}
export function bridgeLocal(b,x,z){const dx=x-b.ax,dz=z-b.az;return {u:dx*b.ux+dz*b.uz,v:-dx*b.uz+dz*b.ux};}
export function deckHeight(b,u){const t=clamp(u/b.len,0,1);return mix(b.y0,b.y1,t)+b.lift*Math.sin(Math.PI*t);}
export function bridgeAt(x,z,pad=0){for(const b of bridges){const {u,v}=bridgeLocal(b,x,z);if(u>=-pad-1e-6&&u<=b.len+pad+1e-6&&Math.abs(v)<=b.width*.5+pad)return {b,u,v};}return null;}
export function walkingHeight(x,z){const p=bridgeAt(x,z);return p?Math.max(renderedHeight(x,z),deckHeight(p.b,p.u)):renderedHeight(x,z);}
export function waterCollision(x,z){const p=bridgeAt(x,z);if(p)return Math.abs(p.v)>p.b.width*.5-.13&&p.u>.50&&p.u<p.b.len-.50;return waterDepth(x,z)>.33;}
export const bridgeStart=(()=>{const b=bridges.find(b=>b.route===0)||bridges[0];if(!b)return null;return {x:b.ax-b.ux*3,z:b.az-b.uz*3,yaw:Math.atan2(-b.ux,-b.uz)};})();
function woodMap(){
 const c=document.createElement('canvas');c.width=128;c.height=256;const g=c.getContext('2d'),r=rng(82145),im=g.createImageData(c.width,c.height);
 for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++){let a=x/c.width*Math.PI*2,b=y/c.height*Math.PI*2,q=129+21*Math.sin(a*15+Math.sin(b*2)*.35)+9*Math.sin(a*31+b*3)+(r()-.5)*24,i=(y*c.width+x)*4;im.data[i]=q;im.data[i+1]=q*.87;im.data[i+2]=q*.69;im.data[i+3]=255;}g.putImageData(im,0,0);
 for(let i=0;i<27;i++){let x=r()*128,y=r()*256;g.strokeStyle='rgba(62,43,25,.30)';g.lineWidth=.7+r()*1.3;g.beginPath();g.moveTo(x,y);g.lineTo(x+(r()-.5)*2,y+20+r()*110);g.stroke();}
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;return t;
}
function merge(parts){const p=[],n=[],uv=[],col=[];for(const {g,c} of parts){let a=g.index?g.toNonIndexed():g;for(let i=0;i<a.attributes.position.count;i++){p.push(a.attributes.position.getX(i),a.attributes.position.getY(i),a.attributes.position.getZ(i));n.push(a.attributes.normal.getX(i),a.attributes.normal.getY(i),a.attributes.normal.getZ(i));uv.push(a.attributes.uv.getX(i),a.attributes.uv.getY(i));col.push(c.r,c.g,c.b);}if(a!==g)a.dispose();g.dispose();}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.computeBoundingSphere();return g;}
export function buildBridges(light){
 const group=new T.Group(),mat=new T.MeshStandardMaterial({map:woodMap(),vertexColors:true,roughness:1}),r=rng(8451),parts=[];
 for(const b of bridges){
  const point=(u,v,y)=>V(b.ax+b.ux*u-b.uz*v,y,b.az+b.uz*u+b.ux*v);
  function beam(a,z,w,h,shade=1){const delta=z.clone().sub(a),g=new T.BoxGeometry(w,h,delta.length()),mid=a.clone().add(z).multiplyScalar(.5);g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,0,1),delta.normalize()));g.translate(mid.x,mid.y,mid.z);let c=new T.Color();light.sample(mid.x,mid.z,c);c.lerp(new T.Color(1,1,1),.52).multiplyScalar(shade);parts.push({g,c});}
  const n=Math.ceil(b.len/.19),step=b.len/n;
  for(let i=0;i<n;i++){let a=i*step,c=(i+1)*step-.009;beam(point(a,0,deckHeight(b,a)-.055),point(c,0,deckHeight(b,c)-.055),b.width,.10,.78+r()*.22);}
  for(const side of [-1,1]){
   const v=side*(b.width*.5-.19),breaks=[0,b.ramp0,b.len-b.ramp1,b.len];
   for(let i=1;i<breaks.length;i++){const a=breaks[i-1],c=breaks[i];beam(point(a,v,deckHeight(b,a)-.17),point(c,v,deckHeight(b,c)-.17),.19,.20,.72);}
   const count=Math.ceil((b.len-.7)/1.45),us=Array.from({length:count+1},(_,i)=>.35+i*(b.len-.70)/count);
   for(let i=0;i<us.length;i++){const u=us[i],p=point(u,v,deckHeight(b,u));beam(p.clone().add(V(0,-.17,0)),p.clone().add(V(0,1.0,0)),.12,.12,.82);
    if(i){const a=us[i-1];for(const h of [.52,.93])beam(point(a,v,deckHeight(b,a)+h),point(u,v,deckHeight(b,u)+h),.10,.10,.9);}
   }
   for(const u of [b.ramp0*.65,b.len*.5,b.len-b.ramp1*.65]){const p=point(u,v,0),h=renderedHeight(p.x,p.z);beam(point(u,v,h-.13),point(u,v,deckHeight(b,u)-.12),.20,.20,.69);}
  }
 }
 if(parts.length)group.add(new T.Mesh(merge(parts),mat));return group;
}
