import * as T from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import {SIZE,CHUNK,CELLS,trail,start,heading,trailWidth,pathDistance,clearing,wet,rockiness,chunkData,clamp,smooth} from './world.js';
import {buildAssets} from './assets-v03.js';
import {habitatChunkData} from './habitat-v06.js';
import {buildUnderstory} from './understory-v06.js';
import {makeGroundMaterial,surfaceFields,createGroundDetail} from './ground-v06.js';
import {terrainHeight,renderedHeight} from './land-v05.js';
import {makeFeatures,trailFeatures,featureCollision,featureObstructs,featureMaterials,featureMeshes} from './features-v06.js';
import {SUN,buildWoodlandLight} from './light-v05.js';

const $=id=>document.getElementById(id), canvas=$('view'), touch=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0;
if(touch){document.body.classList.add('touch');$('hint').textContent='Left stick to walk · drag to look';}
let renderer,scene,camera,assets,ground,sun,detail,light,featureMats;
let groundShaderFailed=false, fallbackActive=false;
let quality=touch?'balanced':'high';$('quality').value=quality;
const profiles={low:{scale:.70,near:31,far:73,fog:61,plants:19},balanced:{scale:.88,near:43,far:96,fog:83,plants:31},high:{scale:1,near:51,far:117,fog:103,plants:40}};
let p=profiles[quality], yaw=0,pitch=-.045,px=start.x,pz=start.z,eye=0,walkTime=0,paused=false,initialized=false;
const keys=new Set(), chunks=[], chunkMap=new Map(), tmp=new T.Object3D(), player=new T.Vector3(), clock=new T.Clock();
const movement={x:0,y:0};let joyId=null,lookId=null,lastX=0,lastY=0;
const loading=(str,pc)=>{$('loadtext').textContent=str;document.querySelector('#progress i').style.width=pc+'%'};
function resize(){if(!renderer)return;const w=innerWidth,h=innerHeight;camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setPixelRatio(Math.min(devicePixelRatio,1.6)*p.scale);renderer.setSize(w,h,false);}
function reset(){px=start.x;pz=start.z;yaw=Math.atan2(-heading.x,-heading.z);pitch=-.045;eye=renderedHeight(px,pz)+1.67;walkTime=0;keys.clear();movement.x=movement.y=0;$('knob').style.transform='';}
const getChunk=(x,z)=>chunkMap.get(x+','+z);
function neighbors(cx,cz){let list=[];for(let z=cz-1;z<=cz+1;z++)for(let x=cx-1;x<=cx+1;x++){const ch=getChunk(x,z);if(ch)list.push(ch);}return list;}
function terrainMesh(ch){
 const step=1, N=CHUNK/step+1, pos=[],norm=[],colors=[],fields=[],uvs=[],ind=[],color=new T.Color();
 for(let zi=0;zi<N;zi++)for(let xi=0;xi<N;xi++){let x=ch.x*CHUNK+xi*step,z=ch.z*CHUNK+zi*step,h=terrainHeight(x,z);
 pos.push(x,h,z);let nx=terrainHeight(x-.25,z)-terrainHeight(x+.25,z),nz=terrainHeight(x,z-.25)-terrainHeight(x,z+.25);let n=new T.Vector3(nx,.5,nz).normalize();norm.push(n.x,n.y,n.z);uvs.push(x/3.6,z/3.6);
 let f=surfaceFields(x,z);fields.push(f.moss,f.grass,f.mineral);
 let n0=.5+.5*Math.sin(x*.83+Math.cos(z*.38))*Math.sin(z*.77);let v=.93+n0*.07;
 color.setRGB(v*(1-f.damp*.085),v*(1-f.damp*.06),v*(1-f.damp*.045),T.SRGBColorSpace);
 colors.push(color.r,color.g,color.b);
 }
 for(let z=0;z<N-1;z++)for(let x=0;x<N-1;x++){let i=z*N+x;ind.push(i,i+N,i+1,i+1,i+N,i+N+1)}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(norm,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setAttribute('groundFields',new T.Float32BufferAttribute(fields,3));g.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));g.setIndex(ind);g.computeBoundingSphere();const mesh=new T.Mesh(g,ground);mesh.receiveShadow=true;if(fallbackActive)applyFallbackColors(mesh);return mesh;
}
// A stock Three.js material is a last resort if a device rejects the custom shader.
function applyFallbackColors(mesh){
 const g=mesh.geometry, pos=g.attributes.position,col=g.attributes.color,field=g.attributes.groundFields,tint=new T.Color();
 for(let i=0;i<pos.count;i++){
  const x=pos.getX(i),z=pos.getZ(i),f=field.getY(i),m=field.getX(i);
  const edge=1-smooth(.38,1.18,pathDistance(x,z));
  const shade=col.getR(i);
  const r=(.93-f*.21-m*.16)*(1-edge)+1.48*edge;
  const green=(.87+f*.2+m*.14)*(1-edge)+1.25*edge;
  const b=(.74-f*.23-m*.19)*(1-edge)+.94*edge;
  light.sample(x,z,tint);col.setXYZ(i,r*shade*tint.r,green*shade*tint.g,b*shade*tint.b);
 }
 col.needsUpdate=true;
}
function renderFrame(){
 renderer.render(scene,camera);
 if(groundShaderFailed&&!fallbackActive){
  fallbackActive=true;
  const previous=ground;
  ground=new T.MeshStandardMaterial({map:previous.map,vertexColors:true,roughness:1});
  for(const ch of chunks)if(ch.mesh){ch.mesh.material=ground;applyFallbackColors(ch.mesh);}
  previous.dispose();
  renderer.render(scene,camera);
 }
}
function instance(g,mat,list,type,cast=false){if(!list.length)return null;let mesh=new T.InstancedMesh(g,mat,list.length);
 const tint=new T.Color(),white=new T.Color(1,1,1);
 for(let i=0;i<list.length;i++){const a=list[i];tmp.position.set(a.x,a.y+(type==='rock'?a.s*.20:0),a.z);tmp.rotation.set(type==='rock'?.12*Math.sin(i*2):0,a.rot,type==='rock'?.16*Math.cos(i*3):0);if(type==='tree')tmp.scale.set(a.sx??a.s,a.sy??a.s,a.sz??a.s);else tmp.scale.setScalar(a.s);tmp.updateMatrix();mesh.setMatrixAt(i,tmp.matrix);const v=type==='tree'?(a.tint??1):.78+.22*(.5+.5*Math.sin(i*21.381));const color=new T.Color(v,v,v);if(type!=='tree'||mat.isMeshStandardMaterial){light.sample(a.x,a.z,tint);tint.lerp(white,type==='tree'?.65:type==='rock'?.44:.20);color.multiply(tint);}mesh.setColorAt(i,color);}
 mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;mesh.castShadow=cast;mesh.receiveShadow=type!=='tree';mesh.computeBoundingSphere();return mesh;
}
function vegetation(ch,level){
 const g=new T.Group(),add=m=>{if(m)g.add(m)};
 for(let i=0;i<assets.trees.length;i++){if(i===4&&level!==2)continue;let a=assets.trees[i],list=ch.data.trees.filter(t=>t.kind===i);add(instance(level===2?a.trunk:a.lowTrunk,a.bark,list,'tree',level===2));add(instance(level===2?a.leaves:a.lowLeaves,a.foliage,list,'tree',level===2));}
 if(level===2){for(let i=0;i<3;i++)add(instance(assets.rocks[i],assets.rockMat,ch.data.rocks.filter(t=>t.kind===i),'rock',true));}
 g.add(featureMeshes(ch.features,featureMats,light,level===2));
 // Tall grasses and shrub silhouettes also survive mid-distance LOD. Small
 // ground cover still streams independently at the original close radius.
 const near=level===2;
 add(instance(near?assets.shrub:assets.lowShrub,assets.shrubMat,ch.data.shrubs,'plant'));
 const meadow=ch.data.meadow;
 for(let i=0;i<2;i++)add(instance(near?assets.meadow:assets.lowMeadow,assets.meadowMats[i],meadow.filter(a=>a.kind===i),'plant'));
 g.name='Canopy '+level;return g;
}
function groundCover(ch){
 let g=new T.Group(),add=m=>{if(m)g.add(m)};add(instance(assets.fern,assets.fernMat,ch.data.plants.filter(t=>t.kind===0),'plant'));
 add(instance(assets.grass,assets.grassMat,ch.data.plants.filter(t=>t.kind===1).concat(ch.data.grass),'plant'));return g;
}
function disposeGroup(g){if(!g)return;scene.remove(g);g.traverse(o=>{if(o.isInstancedMesh)o.dispose();else if(o.isMesh)o.geometry.dispose()});}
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
function applyQuality(){quality=$('quality').value;p=profiles[quality];scene.fog.near=p.fog*.30;scene.fog.far=p.fog;camera.far=p.far+45;camera.updateProjectionMatrix();resize();if(detail)detail.update(px,pz,quality,true);}
function collide(x,z){if(x<1||x>SIZE-1||z<1||z>SIZE-1)return true;let cx=clamp(Math.floor(x/CHUNK),0,CELLS-1),cz=clamp(Math.floor(z/CHUNK),0,CELLS-1);for(const ch of neighbors(cx,cz)){for(const a of ch.data.trees)if(Math.hypot(x-a.x,z-a.z)<a.radius+.24)return true;if(featureCollision(x,z,ch.features))return true;for(const a of ch.data.rocks)if(a.s>.65&&Math.hypot(x-a.x,z-a.z)<a.radius+.25)return true;}return false;}
function cameraStep(dt){
 let f=(keys.has('KeyW')||keys.has('ArrowUp')?1:0)-(keys.has('KeyS')||keys.has('ArrowDown')?1:0)+movement.y;
 let s=(keys.has('KeyD')||keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')?1:0)+movement.x;
 let len=Math.hypot(f,s);if(len>1){f/=len;s/=len;len=1;}let speed=keys.has('ShiftLeft')||keys.has('ShiftRight')?2.75:1.65;
 if(!paused&&len>.025){let dx=(-Math.sin(yaw)*f+Math.cos(yaw)*s)*speed*dt,dz=(-Math.cos(yaw)*f-Math.sin(yaw)*s)*speed*dt;
 if(!collide(px+dx,pz))px+=dx;if(!collide(px,pz+dz))pz+=dz;walkTime+=dt*speed*5.4*len;$('hint').classList.add('faded');}
 let target=renderedHeight(px,pz)+1.67;eye+=(target-eye)*(1-Math.exp(-dt*14));let bob=len>.025&&!paused?Math.sin(walkTime)*.024:0;
 camera.position.set(px,eye+bob,pz);camera.rotation.set(pitch,yaw,0,'YXZ');
 let a=(((-yaw*180/Math.PI)%360)+360)%360;$('compass').textContent=['N','NE','E','SE','S','SW','W','NW'][Math.round(a/45)%8];
}
function bindControls(){
 const clear=()=>{keys.clear();movement.x=movement.y=0;joyId=null;lookId=null;$('knob').style.transform='';};
 addEventListener('keydown',e=>{if(!initialized)return;if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code))e.preventDefault();if(e.code==='Escape'){toggle(!paused);return;}if(!paused)keys.add(e.code)});
 addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',clear);document.addEventListener('visibilitychange',clear);
 function toggle(on){paused=on;$('panel').hidden=!on;clear();}
 $('menu').onclick=()=>toggle(!paused);$('resume').onclick=()=>toggle(false);$('reset').onclick=()=>{reset();stream(16);if(detail)detail.update(px,pz,quality,true);toggle(false)};$('quality').onchange=applyQuality;
 function joy(e){const rect=$('pad').getBoundingClientRect();let x=e.clientX-rect.left-rect.width/2,y=e.clientY-rect.top-rect.height/2,l=Math.hypot(x,y),max=43;if(l>max){x*=max/l;y*=max/l;}movement.x=x/max;movement.y=-y/max;$('knob').style.transform='translate('+x+'px,'+y+'px)';}
 $('pad').addEventListener('pointerdown',e=>{e.preventDefault();joyId=e.pointerId;$('pad').setPointerCapture(e.pointerId);joy(e)});
 $('pad').addEventListener('pointermove',e=>{if(e.pointerId===joyId)joy(e)});
 for(let name of ['pointerup','pointercancel','lostpointercapture'])$('pad').addEventListener(name,e=>{if(e.pointerId===joyId){joyId=null;movement.x=movement.y=0;$('knob').style.transform='';}});
 canvas.addEventListener('pointerdown',e=>{if(paused||lookId!==null)return;lookId=e.pointerId;lastX=e.clientX;lastY=e.clientY;canvas.setPointerCapture(e.pointerId);});
 canvas.addEventListener('pointermove',e=>{if(lookId!==e.pointerId||paused)return;let sensitivity=e.pointerType==='touch'?.0038:.0031;yaw-=(e.clientX-lastX)*sensitivity;pitch=clamp(pitch-(e.clientY-lastY)*sensitivity,-1.25,1.25);lastX=e.clientX;lastY=e.clientY;});
 for(let name of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(name,e=>{if(lookId===e.pointerId)lookId=null});
 addEventListener('resize',resize);canvas.addEventListener('contextmenu',e=>e.preventDefault());document.addEventListener('selectstart',e=>e.preventDefault());
}
let frame=0,lastStreamX=-1000,lastStreamZ=-1000;
function animate(){requestAnimationFrame(animate);let dt=Math.min(clock.getDelta(),.05);cameraStep(dt);if(frame%8===0||Math.hypot(px-lastStreamX,pz-lastStreamZ)>4){stream(1);lastStreamX=px;lastStreamZ=pz;}
 if(detail&&frame%10===0)detail.update(px,pz,quality);
 renderFrame();frame++;
}
async function init(){
 try{
 loading('Preparing the terrain…',30);await new Promise(r=>setTimeout(r,30));
 renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.18;
 renderer.debug.onShaderError=(gl,program,vertex,fragment)=>{
   const source=gl.getShaderSource(fragment)||'';
   if(source.includes('vGroundFields'))groundShaderFailed=true;
   console.error('Shader error:',gl.getProgramInfoLog(program),gl.getShaderInfoLog(vertex),gl.getShaderInfoLog(fragment));
 };
 scene=new T.Scene();scene.background=new T.Color(0xaebfb8);scene.fog=new T.Fog(0xaebfb8,36,91);camera=new T.PerspectiveCamera(66,1,.12,140);
 scene.add(new T.HemisphereLight(0xd9eaff,0x77735b,1.62));sun=new T.DirectionalLight(0xffe4bd,2.65);sun.position.set(...SUN);scene.add(sun,sun.target);
 assets=buildAssets();Object.assign(assets,buildUnderstory(assets));for(let z=-4;z<CELLS+4;z++)for(let x=-4;x<CELLS+4;x++){let ch={x,z,data:habitatChunkData(x,z),mesh:null,veg:null,cover:null,level:0};chunks.push(ch);chunkMap.set(x+','+z,ch);}
 for(const ch of chunks)ch.features=makeFeatures(ch,neighbors(ch.x,ch.z));
 trailFeatures(chunks);
 function obstructs(x,z){return neighbors(Math.floor(x/CHUNK),Math.floor(z/CHUNK)).some(c=>featureObstructs(x,z,c.features));}
 for(const ch of chunks){for(const k of ['plants','grass','shrubs','meadow'])ch.data[k]=ch.data[k].filter(a=>!obstructs(a.x,a.z));}
 featureMats=featureMaterials();
 loading('Filtering sunlight through the trees…',55);await new Promise(r=>setTimeout(r,30));
 light=buildWoodlandLight(chunks,assets.trees);ground=makeGroundMaterial(light);detail=createGroundDetail(scene,assets,light,obstructs);
 reset();applyQuality();loading('Growing the woodland…',70);await new Promise(r=>setTimeout(r,30));stream(17);cameraStep(.016);renderFrame();bindControls();initialized=true;$('loading').hidden=true;animate();
 }catch(err){console.error(err);$('loadtext').textContent='The woodland could not start. A WebGL-capable browser is required. '+err.message;document.querySelector('#progress').style.display='none';}
}
init();
