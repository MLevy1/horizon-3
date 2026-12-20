import * as T from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import {SIZE,CHUNK,CELLS,trail,start,heading,terrainHeight,trailWidth,pathDistance,clearing,wet,rockiness,chunkData,clamp,smooth} from './world.js';
import {buildAssets,groundTexture,litterTexture} from './assets.js';

const $=id=>document.getElementById(id), canvas=$('view'), touch=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0;
if(touch){document.body.classList.add('touch');$('hint').textContent='Left stick to walk · drag to look';}
let renderer,scene,camera,assets,ground,sun;
let quality=touch?'balanced':'high';$('quality').value=quality;
const profiles={low:{scale:.70,near:31,far:73,fog:61,plants:19,shadow:false},balanced:{scale:.88,near:43,far:96,fog:83,plants:31,shadow:false},high:{scale:1,near:51,far:117,fog:103,plants:40,shadow:true}};
let p=profiles[quality], yaw=0,pitch=-.045,px=start.x,pz=start.z,eye=0,walkTime=0,paused=false,initialized=false;
const keys=new Set(), chunks=[], chunkMap=new Map(), tmp=new T.Object3D(), player=new T.Vector3(), clock=new T.Clock();
const movement={x:0,y:0};let joyId=null,lookId=null,lastX=0,lastY=0;
const loading=(str,pc)=>{$('loadtext').textContent=str;document.querySelector('#progress i').style.width=pc+'%'};
function pathMask(){
 const c=document.createElement('canvas');c.width=c.height=1024;const g=c.getContext('2d'),points=trail.getSpacedPoints(1400);g.fillStyle='black';g.fillRect(0,0,1024,1024);g.lineCap='round';
 for(let layer=0;layer<2;layer++)for(let i=1;i<points.length;i++){let a=points[i-1],b=points[i];g.strokeStyle=layer?'#fff':'#666';g.lineWidth=(trailWidth(a.x,a.z)*2+(layer?0:.55))*4;g.beginPath();g.moveTo(a.x*4,(SIZE-a.z)*4);g.lineTo(b.x*4,(SIZE-b.z)*4);g.stroke();}
 const t=new T.CanvasTexture(c);t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;return t;
}
function makeGroundMaterial(){
 const soil=groundTexture(),litter=litterTexture(),mask=pathMask();
 const mat=new T.MeshStandardMaterial({map:litter,vertexColors:true,roughness:1});
 mat.onBeforeCompile=s=>{
 s.uniforms.trailMask={value:mask};s.uniforms.trailSoil={value:soil};
 s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vWorldGround;').replace('#include <begin_vertex>','#include <begin_vertex>\nvWorldGround = position.xz / 256.0;');
 s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D trailMask; uniform sampler2D trailSoil; varying vec2 vWorldGround;')
 .replace('#include <map_fragment>',`
 #ifdef USE_MAP
 vec4 forestTex=texture2D(map,vMapUv);
 float trailWeight=smoothstep(0.08,0.92,texture2D(trailMask,vWorldGround).r);
 vec4 trailTex=texture2D(trailSoil,vMapUv*1.3);
 diffuseColor.rgb *= mix(forestTex.rgb,trailTex.rgb*1.28,trailWeight);
 #endif`);
 };
 return mat;
}
function resize(){if(!renderer)return;const w=innerWidth,h=innerHeight;camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setPixelRatio(Math.min(devicePixelRatio,1.6)*p.scale);renderer.setSize(w,h,false);}
function reset(){px=start.x;pz=start.z;yaw=Math.atan2(-heading.x,-heading.z);pitch=-.045;eye=terrainHeight(px,pz)+1.67;walkTime=0;keys.clear();movement.x=movement.y=0;$('knob').style.transform='';}
const getChunk=(x,z)=>chunkMap.get(x+','+z);
function neighbors(cx,cz){let list=[];for(let z=cz-1;z<=cz+1;z++)for(let x=cx-1;x<=cx+1;x++){const ch=getChunk(x,z);if(ch)list.push(ch);}return list;}
function terrainMesh(ch){
 const step=1, N=CHUNK/step+1, pos=[],norm=[],colors=[],uvs=[],ind=[],color=new T.Color();
 const trees=neighbors(ch.x,ch.z).flatMap(c=>c.data.trees);
 for(let zi=0;zi<N;zi++)for(let xi=0;xi<N;xi++){let x=ch.x*CHUNK+xi*step,z=ch.z*CHUNK+zi*step,h=terrainHeight(x,z);
 pos.push(x,h,z);let nx=terrainHeight(x-.25,z)-terrainHeight(x+.25,z),nz=terrainHeight(x,z-.25)-terrainHeight(x,z+.25);let n=new T.Vector3(nx,.5,nz).normalize();norm.push(n.x,n.y,n.z);uvs.push(x/3.6,z/3.6);
 let c=clearing(x,z),w=wet(x,z),r=rockiness(x,z),d=pathDistance(x,z),shadow=1;
 // Cheap, stable canopy shade baked into ground. No shadow map needed on mobile.
 for(const t of trees){let dx=x-t.x+1.2,dz=z-t.z-.7,dd=dx*dx+dz*dz;if(dd<27*t.s*t.s)shadow=Math.min(shadow,.60+.4*smooth(1,27*t.s*t.s,dd));}
 let n0=.5+.5*Math.sin(x*.83+Math.cos(z*.38))*Math.sin(z*.77);let v=.78+n0*.22; color.setRGB((.88-c*.13+w*.01+r*.07)*v,(.91+c*.12+w*.02-r*.05)*v,(.75-c*.12+w*.04+r*.12)*v,T.SRGBColorSpace);
 if(d<1.7){let t=1-smooth(.65,1.6,d);color.lerp(new T.Color(0xd3cbb0),t);}
 color.multiplyScalar(shadow);colors.push(color.r,color.g,color.b);
 }
 for(let z=0;z<N-1;z++)for(let x=0;x<N-1;x++){let i=z*N+x;ind.push(i,i+N,i+1,i+1,i+N,i+N+1)}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(norm,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));g.setIndex(ind);g.computeBoundingSphere();const mesh=new T.Mesh(g,ground);mesh.receiveShadow=true;return mesh;
}
function instance(g,mat,list,type,cast=false){if(!list.length)return null;let mesh=new T.InstancedMesh(g,mat,list.length);
 for(let i=0;i<list.length;i++){const a=list[i];tmp.position.set(a.x,a.y+(type==='rock'?a.s*.20:0),a.z);tmp.rotation.set(type==='rock'?.12*Math.sin(i*2):0,a.rot,type==='rock'?.16*Math.cos(i*3):0);tmp.scale.setScalar(a.s);tmp.updateMatrix();mesh.setMatrixAt(i,tmp.matrix);if(type!=='tree'){let v=.78+.22*(.5+.5*Math.sin(i*21.381));mesh.setColorAt(i,new T.Color(v,v,v));}}
 mesh.instanceMatrix.needsUpdate=true;mesh.castShadow=cast;mesh.receiveShadow=type!=='tree';mesh.computeBoundingSphere();return mesh;
}
function vegetation(ch,level){
 const g=new T.Group(),add=m=>{if(m)g.add(m)};
 for(let i=0;i<4;i++){let a=assets.trees[i],list=ch.data.trees.filter(t=>t.kind===i);add(instance(level===2?a.trunk:a.lowTrunk,a.bark,list,'tree',level===2));add(instance(level===2?a.leaves:a.lowLeaves,a.foliage,list,'tree',level===2));}
 if(level===2){for(let i=0;i<3;i++)add(instance(assets.rocks[i],assets.rockMat,ch.data.rocks.filter(t=>t.kind===i),'rock',true));}
 g.name='Canopy '+level;return g;
}
function groundCover(ch){
 let g=new T.Group(),add=m=>{if(m)g.add(m)};add(instance(assets.fern,assets.fernMat,ch.data.plants.filter(t=>t.kind===0),'plant'));
 add(instance(assets.grass,assets.grassMat,ch.data.plants.filter(t=>t.kind===1),'plant'));add(instance(assets.grass,assets.grassMat,ch.data.grass,'plant'));return g;
}
function disposeGroup(g){if(!g)return;scene.remove(g);g.traverse(o=>{if(o.isInstancedMesh)o.dispose()});}
function distance(ch){return Math.hypot(Math.max(ch.x*CHUNK-px,0,px-(ch.x+1)*CHUNK),Math.max(ch.z*CHUNK-pz,0,pz-(ch.z+1)*CHUNK));}
function stream(limit=1){
 const sorted=chunks.map(ch=>({ch,d:distance(ch)})).sort((a,b)=>a.d-b.d);let built=0;
 for(const {ch,d} of sorted){let target=d<p.near?2:d<p.far?1:0;if(ch.level===2&&d<p.near+9)target=2;if(ch.level===1&&d<p.far+10&&target===0)target=1;
 if(!target){disposeGroup(ch.veg);disposeGroup(ch.cover);ch.veg=ch.cover=null;ch.level=0;if(ch.mesh){scene.remove(ch.mesh);ch.mesh.geometry.dispose();ch.mesh=null;}continue;}
 if(!ch.mesh&&built<limit){ch.mesh=terrainMesh(ch);scene.add(ch.mesh);ch.veg=vegetation(ch,target);scene.add(ch.veg);ch.level=target;built++;}
 else if(ch.mesh&&target!==ch.level&&built<limit){disposeGroup(ch.veg);ch.veg=vegetation(ch,target);scene.add(ch.veg);ch.level=target;built++;}
 if(ch.mesh&&d<p.plants&&!ch.cover&&built<limit){ch.cover=groundCover(ch);scene.add(ch.cover);built++;}
 if(d>p.plants+10&&ch.cover){disposeGroup(ch.cover);ch.cover=null;}
 }
}
function applyQuality(){quality=$('quality').value;p=profiles[quality];scene.fog.near=p.fog*.44;scene.fog.far=p.fog;camera.far=p.far+45;camera.updateProjectionMatrix();renderer.shadowMap.enabled=p.shadow;sun.castShadow=p.shadow;resize();}
function collide(x,z){if(x<1||x>SIZE-1||z<1||z>SIZE-1)return true;let cx=clamp(Math.floor(x/CHUNK),0,CELLS-1),cz=clamp(Math.floor(z/CHUNK),0,CELLS-1);for(const ch of neighbors(cx,cz)){for(const a of ch.data.trees)if(Math.hypot(x-a.x,z-a.z)<a.radius+.24)return true;for(const a of ch.data.rocks)if(a.s>.65&&Math.hypot(x-a.x,z-a.z)<a.radius+.25)return true;}return false;}
function cameraStep(dt){
 let f=(keys.has('KeyW')||keys.has('ArrowUp')?1:0)-(keys.has('KeyS')||keys.has('ArrowDown')?1:0)+movement.y;
 let s=(keys.has('KeyD')||keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')?1:0)+movement.x;
 let len=Math.hypot(f,s);if(len>1){f/=len;s/=len;len=1;}let speed=keys.has('ShiftLeft')||keys.has('ShiftRight')?2.75:1.65;
 if(!paused&&len>.025){let dx=(-Math.sin(yaw)*f+Math.cos(yaw)*s)*speed*dt,dz=(-Math.cos(yaw)*f-Math.sin(yaw)*s)*speed*dt;
 if(!collide(px+dx,pz))px+=dx;if(!collide(px,pz+dz))pz+=dz;walkTime+=dt*speed*5.4*len;$('hint').classList.add('faded');}
 let target=terrainHeight(px,pz)+1.67;eye+=(target-eye)*(1-Math.exp(-dt*14));let bob=len>.025&&!paused?Math.sin(walkTime)*.024:0;
 camera.position.set(px,eye+bob,pz);camera.rotation.set(pitch,yaw,0,'YXZ');
 let a=(((-yaw*180/Math.PI)%360)+360)%360;$('compass').textContent=['N','NE','E','SE','S','SW','W','NW'][Math.round(a/45)%8];
}
function bindControls(){
 const clear=()=>{keys.clear();movement.x=movement.y=0;joyId=null;lookId=null;$('knob').style.transform='';};
 addEventListener('keydown',e=>{if(!initialized)return;if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code))e.preventDefault();if(e.code==='Escape'){toggle(!paused);return;}if(!paused)keys.add(e.code)});
 addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',clear);document.addEventListener('visibilitychange',clear);
 function toggle(on){paused=on;$('panel').hidden=!on;clear();}
 $('menu').onclick=()=>toggle(!paused);$('resume').onclick=()=>toggle(false);$('reset').onclick=()=>{reset();stream(16);toggle(false)};$('quality').onchange=applyQuality;
 function joy(e){const rect=$('pad').getBoundingClientRect();let x=e.clientX-rect.left-rect.width/2,y=e.clientY-rect.top-rect.height/2,l=Math.hypot(x,y),max=43;if(l>max){x*=max/l;y*=max/l;}movement.x=x/max;movement.y=-y/max;$('knob').style.transform='translate('+x+'px,'+y+'px)';}
 $('pad').addEventListener('pointerdown',e=>{e.preventDefault();joyId=e.pointerId;$('pad').setPointerCapture(e.pointerId);joy(e)});
 $('pad').addEventListener('pointermove',e=>{if(e.pointerId===joyId)joy(e)});
 for(let name of ['pointerup','pointercancel','lostpointercapture'])$('pad').addEventListener(name,e=>{if(e.pointerId===joyId){joyId=null;movement.x=movement.y=0;$('knob').style.transform='';}});
 canvas.addEventListener('pointerdown',e=>{if(paused||lookId!==null)return;lookId=e.pointerId;lastX=e.clientX;lastY=e.clientY;canvas.setPointerCapture(e.pointerId);});
 canvas.addEventListener('pointermove',e=>{if(lookId!==e.pointerId||paused)return;let sensitivity=e.pointerType==='touch'?.0038:.0031;yaw-=(e.clientX-lastX)*sensitivity;pitch=clamp(pitch-(e.clientY-lastY)*sensitivity,-1.25,1.25);lastX=e.clientX;lastY=e.clientY;});
 for(let name of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(name,e=>{if(lookId===e.pointerId)lookId=null});
 addEventListener('resize',resize);canvas.addEventListener('contextmenu',e=>e.preventDefault());
}
let frame=0,lastStreamX=-1000,lastStreamZ=-1000;
function animate(){requestAnimationFrame(animate);let dt=Math.min(clock.getDelta(),.05);cameraStep(dt);if(frame%8===0||Math.hypot(px-lastStreamX,pz-lastStreamZ)>4){stream(1);lastStreamX=px;lastStreamZ=pz;}
 if(p.shadow&&frame%5===0){sun.target.position.set(px,terrainHeight(px,pz),pz);sun.position.copy(sun.target.position).add(new T.Vector3(-32,55,-21));sun.target.updateMatrixWorld();sun.shadow.needsUpdate=true;}
 renderer.render(scene,camera);frame++;
}
async function init(){
 try{
 loading('Preparing the terrain…',30);await new Promise(r=>setTimeout(r,30));
 renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.18;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
 scene=new T.Scene();scene.background=new T.Color(0xb9cad0);scene.fog=new T.Fog(0xb9cad0,36,91);camera=new T.PerspectiveCamera(66,1,.12,140);
 scene.add(new T.HemisphereLight(0xdeedff,0x6c7951,2.0));sun=new T.DirectionalLight(0xffedd0,2.1);sun.position.set(-32,55,-21);sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-19,right:19,top:19,bottom:-19,near:1,far:100});sun.shadow.bias=-.00022;sun.shadow.normalBias=.045;scene.add(sun,sun.target);
 ground=makeGroundMaterial();assets=buildAssets();for(let z=-4;z<CELLS+4;z++)for(let x=-4;x<CELLS+4;x++){let ch={x,z,data:chunkData(x,z),mesh:null,veg:null,cover:null,level:0};chunks.push(ch);chunkMap.set(x+','+z,ch);}
 reset();applyQuality();loading('Growing the woodland…',70);await new Promise(r=>setTimeout(r,30));stream(17);cameraStep(.016);renderer.render(scene,camera);bindControls();initialized=true;$('loading').hidden=true;animate();
 }catch(err){console.error(err);$('loadtext').textContent='The woodland could not start. A WebGL-capable browser is required. '+err.message;document.querySelector('#progress').style.display='none';}
}
init();
