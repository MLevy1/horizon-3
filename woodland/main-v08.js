import * as T from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import {CHUNK,start,heading,clamp,smooth,mix} from './world.js';
import {buildAssets} from './assets-v03.js';
import {species} from './forest-v03.js';
import {habitatFields} from './habitat-v07.js';
import {createLayout,chunkDistance} from './layout-v08.js';
import {terrainGeometry} from './terrain-v08.js';
import {buildUnderstory} from './understory-v06.js';
import {createGroundMaterials,createGroundDetail} from './ground-v08.js';
import {WIDTH,DEPTH,edgeStart,edgeHeading,pathDistance} from './land-v07.js';
import {renderedHeight,wetChunk,affectedChunk} from './hydro-v08.js';
import {buildBridges,bridgeStart,walkingHeight,waterCollision} from './bridge-v08.js';
import {waterGeometry,waterMaterial,fallbackWater} from './water-v08.js';
import {buildReeds} from './reeds-v08.js';
import {featureCollision,featureMaterials,featureMeshes} from './features-v08.js';
import {SUN,createLighting} from './light-v07.js';

const $=id=>document.getElementById(id), canvas=$('view'), touch=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0;
if(touch){document.body.classList.add('touch');$('hint').textContent='Left stick to walk · drag to look';}
let renderer,scene,camera,assets,groundMats,farGround,fallbackGround,sun,sky,detail,light,featureMats,layout,waterMat,waterFallback;
let groundShaderFailed=false, fallbackActive=false,waterShaderFailed=false,waterFallbackActive=false;
let quality=touch?'balanced':'high';$('quality').value=quality;
const profiles={low:{scale:.70,near:31,far:73,fog:61,plants:19,openFog:172,openTrees:115},balanced:{scale:.88,near:43,far:96,fog:83,plants:31,openFog:225,openTrees:158},high:{scale:1,near:51,far:117,fog:103,plants:40,openFog:265,openTrees:190}};
let p=profiles[quality], yaw=0,pitch=-.045,px=start.x,pz=start.z,eye=0,walkTime=0,paused=false,initialized=false;
const keys=new Set(), active=new Map(), tmp=new T.Object3D(), clock=new T.Clock();
let viewRange=105,treeRange=96,openness=0;
const movement={x:0,y:0};let joyId=null,lookId=null,lastX=0,lastY=0;
const loading=(str,pc)=>{$('loadtext').textContent=str;document.querySelector('#progress i').style.width=pc+'%'};
function resize(){if(!renderer)return;const w=innerWidth,h=innerHeight;camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setPixelRatio(Math.min(devicePixelRatio,1.6)*p.scale);renderer.setSize(w,h,false);}
function reset(edge=false){const a=edge==='water'&&bridgeStart?bridgeStart:edge?edgeStart:start,b=edge?edgeHeading:heading;px=a.x;pz=a.z;yaw=a.yaw??Math.atan2(-b.x,-b.z);pitch=-.045;eye=walkingHeight(px,pz)+1.67;walkTime=0;keys.clear();movement.x=movement.y=0;$('knob').style.transform='';}
const key=(x,z)=>x+','+z;
function terrainMesh(ch,step){
 const g=terrainGeometry(ch.x,ch.z,step),material=fallbackActive?fallbackGround:step<=2?groundMats.make(light.tile(ch.x,ch.z)):farGround;
 const mesh=new T.Mesh(g,material);
 if(fallbackActive)applyFallbackColors(mesh,step);
 if(wetChunk(ch.x,ch.z)){const tile=light.tile(ch.x,ch.z),gWater=waterGeometry(g,tile);if(gWater){const w=new T.Mesh(gWater,waterFallbackActive?waterFallback:waterMat);w.name='Freshwater';mesh.add(w);}}
 return mesh;
}
function applyFallbackColors(mesh,step){
 const g=mesh.geometry,pos=g.attributes.position,col=g.attributes.color,field=g.attributes.groundFields,tint=new T.Color();
 for(let i=0;i<pos.count;i++){
  const x=pos.getX(i),z=pos.getZ(i),f=field.getY(i),m=field.getX(i),edge=1-smooth(.38,1.18,pathDistance(x,z)),shade=col.getX(i);
  const r=(.93-f*.21-m*.16)*(1-edge)+1.48*edge,green=(.87+f*.2+m*.14)*(1-edge)+1.25*edge,b=(.74-f*.23-m*.19)*(1-edge)+.94*edge;
  if(step<=2)light.sample(x,z,tint);else tint.setRGB(1,1,1);
  col.setXYZ(i,r*shade*tint.r,green*shade*tint.g,b*shade*tint.b);
 }col.needsUpdate=true;
}
function disposeTerrain(ch){
 if(!ch.mesh)return;scene.remove(ch.mesh);ch.mesh.geometry.dispose();for(const w of ch.mesh.children)if(w.name==='Freshwater')w.geometry.dispose();
 if(ch.mesh.material!==farGround&&ch.mesh.material!==fallbackGround)ch.mesh.material.dispose();
 ch.mesh=null;
}
function renderFrame(){
 if(waterMat?.uniforms)waterMat.uniforms.time.value=performance.now()*.001;
 renderer.render(scene,camera);
 if(waterShaderFailed&&!waterFallbackActive){waterFallbackActive=true;waterFallback=fallbackWater();for(const ch of active.values())for(const w of ch.mesh?.children||[])if(w.name==='Freshwater')w.material=waterFallback;renderer.render(scene,camera);}
 if(groundShaderFailed&&!fallbackActive){
  fallbackActive=true;fallbackGround=new T.MeshStandardMaterial({map:groundMats.litter,vertexColors:true,roughness:1});
  for(const ch of active.values())if(ch.mesh){if(ch.mesh.material!==farGround)ch.mesh.material.dispose();ch.mesh.material=fallbackGround;applyFallbackColors(ch.mesh,ch.step);}
  farGround.dispose();renderer.render(scene,camera);
 }
}
function instance(g,mat,list,type,cast=false,approx=false){if(!list.length)return null;let mesh=new T.InstancedMesh(g,mat,list.length);
 const tint=new T.Color(),white=new T.Color(1,1,1);
 for(let i=0;i<list.length;i++){const a=list[i];tmp.position.set(a.x,a.y+(type==='rock'?a.s*.20:0),a.z);tmp.rotation.set(type==='rock'?.12*Math.sin(i*2):0,a.rot,type==='rock'?.16*Math.cos(i*3):0);if(type==='tree')tmp.scale.set(a.sx??a.s,a.sy??a.s,a.sz??a.s);else tmp.scale.setScalar(a.s);tmp.updateMatrix();mesh.setMatrixAt(i,tmp.matrix);const v=type==='tree'?(a.tint??1):.78+.22*(.5+.5*Math.sin(i*21.381));const color=new T.Color(v,v,v);if(!approx&&(type!=='tree'||mat.isMeshStandardMaterial)){light.sample(a.x,a.z,tint);tint.lerp(white,type==='tree'?.65:type==='rock'?.44:.20);color.multiply(tint);}if(a.prairie){color.r*=1+.16*a.prairie;color.g*=1-.11*a.prairie;color.b*=1-.22*a.prairie;}mesh.setColorAt(i,color);}
 mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;mesh.castShadow=cast;mesh.receiveShadow=type!=='tree';mesh.computeBoundingSphere();return mesh;
}
function vegetation(ch,level){
 const g=new T.Group(),add=m=>{if(m)g.add(m)};
 if(level===0){
  // One approximate crown/trunk pair at skyline distances, same adult positions.
  const model=assets.trees[1],list=layout.distant(ch.x,ch.z).map(a=>({...a,sy:a.sy*species[a.kind].height/species[1].height,sx:a.sx*species[a.kind].crown/species[1].crown,sz:a.sz*species[a.kind].crown/species[1].crown}));
  add(instance(model.lowTrunk,model.bark,list,'tree',false,true));add(instance(model.lowLeaves,model.foliage,list,'tree',false,true));return g;
 }
 ch=layout.render(ch.x,ch.z);
 for(let i=0;i<assets.trees.length;i++){if(i===4&&level!==2)continue;let a=assets.trees[i],list=ch.data.trees.filter(t=>t.kind===i);add(instance(level===2?a.trunk:a.lowTrunk,a.bark,list,'tree',false));add(instance(level===2?a.leaves:a.lowLeaves,a.foliage,list,'tree',false));}
 if(level===2)for(let i=0;i<3;i++)add(instance(assets.rocks[i],assets.rockMat,ch.data.rocks.filter(t=>t.kind===i),'rock'));
 g.add(featureMeshes(ch.features,featureMats,light,level===2));
 const near=level===2;add(instance(near?assets.shrub:assets.lowShrub,assets.shrubMat,ch.data.shrubs,'plant'));
 for(let i=0;i<2;i++)add(instance(near?assets.meadow:assets.lowMeadow,assets.meadowMats[i],ch.data.meadow.filter(a=>a.kind===i),'plant'));
 add(instance(near?assets.reeds:assets.lowReeds,assets.reedsMat,ch.data.reeds,'plant'));
 return g;
}
function groundCover(ch){
 ch=layout.render(ch.x,ch.z);let g=new T.Group(),add=m=>{if(m)g.add(m)};add(instance(assets.fern,assets.fernMat,ch.data.plants.filter(t=>t.kind===0),'plant'));
 add(instance(assets.grass,assets.grassMat,ch.data.plants.filter(t=>t.kind===1).concat(ch.data.grass),'plant'));return g;
}
function disposeGroup(g){if(!g)return;scene.remove(g);g.traverse(o=>{if(o.isInstancedMesh)o.dispose();else if(o.isMesh)o.geometry.dispose()});}
function updateView(){
 openness=smooth(209,322,px);const far=mix(p.fog,p.openFog,openness);
 viewRange=far+25;treeRange=mix(p.far,p.openTrees,openness);
 scene.fog.near=mix(p.fog*.30,52,openness);scene.fog.far=far;
 scene.fog.color.set(0xaebfb8).lerp(new T.Color(0xb8cbd1),openness);scene.background.copy(scene.fog.color);
 if(sky){sky.visible=openness>.008;if(sky.visible){const pos=sky.geometry.attributes.position,c=sky.geometry.attributes.color,blue=new T.Color(0x79a9c5),mixColor=new T.Color();for(let i=0;i<pos.count;i++){mixColor.copy(scene.fog.color).lerp(blue,openness*.90*smooth(0,1,pos.getY(i)));c.setXYZ(i,mixColor.r,mixColor.g,mixColor.b);}c.needsUpdate=true;}}
 camera.far=viewRange+45;camera.updateProjectionMatrix();
}
function stream(limit=1,farBudget=4){
 const minX=Math.floor((px-viewRange)/CHUNK),maxX=Math.floor((px+viewRange)/CHUNK),minZ=Math.floor((pz-viewRange)/CHUNK),maxZ=Math.floor((pz+viewRange)/CHUNK),sorted=[];
 for(let z=minZ;z<=maxZ;z++)for(let x=minX;x<=maxX;x++){const d=chunkDistance(x,z,px,pz);if(d<=viewRange)sorted.push({x,z,d});}
 sorted.sort((a,b)=>a.d-b.d);
 for(const [k,ch] of active){if(chunkDistance(ch.x,ch.z,px,pz)>viewRange+18){disposeTerrain(ch);disposeGroup(ch.veg);disposeGroup(ch.cover);active.delete(k);}}
 let built=0,farBuilt=0;const deadline=limit===1?performance.now()+10:Infinity;
 for(const {x,z,d} of sorted){
  if((built||farBuilt)&&performance.now()>deadline)break;
  const k=key(x,z);let ch=active.get(k),step=d<p.near+11?1:d<p.far+7?2:d<158?4:8,level=d<p.near?2:d<p.far?1:d<treeRange?0:-1;
  if(wetChunk(x,z))step=1;
  if(ch){if(ch.step===1&&d<p.near+18)step=1;else if(ch.step===2&&d<p.far+15&&step>2)step=2;
   if(ch.level===2&&d<p.near+9)level=2;else if(ch.level===1&&d<p.far+10&&level<1)level=1;else if(ch.level===0&&d<treeRange+10&&level<0)level=0;
  }
  if(!ch||ch.step!==step){
   const detailed=step<=2||ch?.step<=2;
   if(detailed?built>=limit:farBuilt>=farBudget)continue;
   if(!ch){ch={x,z,mesh:null,veg:null,cover:null,level:-1,step};active.set(k,ch);}
   disposeTerrain(ch);ch.mesh=terrainMesh(ch,step);ch.step=step;scene.add(ch.mesh);
   if(detailed)built++;else farBuilt++;
   // On the initial near/mid ring, create terrain and its visible vegetation together.
   if(limit>1&&level>=1&&!ch.veg){ch.veg=vegetation(ch,level);scene.add(ch.veg);ch.level=level;}
  }
  if(level!==ch.level){
   const heavy=level>=1||ch.level>=1;
   if(heavy?built>=limit:farBuilt>=farBudget)continue;
   disposeGroup(ch.veg);ch.veg=null;ch.level=level;
   if(level>=0){ch.veg=vegetation(ch,level);scene.add(ch.veg);}
   if(heavy)built++;else farBuilt++;
  }
  if(d<p.plants&&!ch.cover&&built<limit){ch.cover=groundCover(ch);scene.add(ch.cover);built++;}
  if(d>p.plants+10&&ch.cover){disposeGroup(ch.cover);ch.cover=null;}
 }
 light.prune(px,pz,p.far+48,(cx,cz)=>active.get(key(cx,cz))?.step<=2);layout.prune(px,pz,p.far+CHUNK*3.5);
}
function applyQuality(){quality=$('quality').value;p=profiles[quality];updateView();resize();if(detail)detail.update(px,pz,quality,true);}
function collide(x,z){
 if(x<1||x>WIDTH-1||z<1||z>DEPTH-1||waterCollision(x,z))return true;
 const cx=Math.floor(x/CHUNK),cz=Math.floor(z/CHUNK);
 for(let j=cz-1;j<=cz+1;j++)for(let i=cx-1;i<=cx+1;i++){const ch=layout.get(i,j);
  for(const a of ch.data.trees)if(Math.hypot(x-a.x,z-a.z)<a.radius+.24)return true;
  if(featureCollision(x,z,ch.features))return true;
  for(const a of ch.data.rocks)if(a.s>.65&&Math.hypot(x-a.x,z-a.z)<a.radius+.25)return true;
 }return false;
}
function cameraStep(dt){
 let f=(keys.has('KeyW')||keys.has('ArrowUp')?1:0)-(keys.has('KeyS')||keys.has('ArrowDown')?1:0)+movement.y;
 let s=(keys.has('KeyD')||keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')?1:0)+movement.x;
 let len=Math.hypot(f,s);if(len>1){f/=len;s/=len;len=1;}let speed=keys.has('ShiftLeft')||keys.has('ShiftRight')?2.75:1.65;
 if(!paused&&len>.025){let dx=(-Math.sin(yaw)*f+Math.cos(yaw)*s)*speed*dt,dz=(-Math.cos(yaw)*f-Math.sin(yaw)*s)*speed*dt;
 if(!collide(px+dx,pz))px+=dx;if(!collide(px,pz+dz))pz+=dz;walkTime+=dt*speed*5.4*len;$('hint').classList.add('faded');}
 let target=walkingHeight(px,pz)+1.67;eye+=(target-eye)*(1-Math.exp(-dt*14));let bob=len>.025&&!paused?Math.sin(walkTime)*.024:0;
 camera.position.set(px,eye+bob,pz);if(sky)sky.position.copy(camera.position);camera.rotation.set(pitch,yaw,0,'YXZ');
 let a=(((-yaw*180/Math.PI)%360)+360)%360;$('compass').textContent=['N','NE','E','SE','S','SW','W','NW'][Math.round(a/45)%8];
}
function bindControls(){
 const clear=()=>{keys.clear();movement.x=movement.y=0;joyId=null;lookId=null;$('knob').style.transform='';};
 addEventListener('keydown',e=>{if(!initialized)return;if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code))e.preventDefault();if(e.code==='Escape'){toggle(!paused);return;}if(!paused)keys.add(e.code)});
 addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',clear);document.addEventListener('visibilitychange',clear);
 function toggle(on){paused=on;$('panel').hidden=!on;clear();}
 $('menu').onclick=()=>toggle(!paused);$('resume').onclick=()=>toggle(false);const relocate=edge=>{reset(edge);updateView();stream(17,18);if(detail)detail.update(px,pz,quality,true);toggle(false)};$('reset').onclick=()=>relocate(false);$('edge').onclick=()=>relocate(true);$('water').onclick=()=>relocate('water');$('quality').onchange=applyQuality;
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
function animate(){requestAnimationFrame(animate);let dt=Math.min(clock.getDelta(),.05);cameraStep(dt);if(frame%8===0||Math.hypot(px-lastStreamX,pz-lastStreamZ)>4){updateView();stream(1,5);lastStreamX=px;lastStreamZ=pz;}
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
   if(source.includes('vWaterDepth'))waterShaderFailed=true;
   console.error('Shader error:',gl.getProgramInfoLog(program),gl.getShaderInfoLog(vertex),gl.getShaderInfoLog(fragment));
 };
 scene=new T.Scene();scene.background=new T.Color(0xaebfb8);scene.fog=new T.Fog(0xaebfb8,36,91);camera=new T.PerspectiveCamera(66,1,.12,140);
 scene.add(new T.HemisphereLight(0xd9eaff,0x77735b,1.62));sun=new T.DirectionalLight(0xffe4bd,2.65);sun.position.set(...SUN);scene.add(sun,sun.target);
 const skyGeometry=new T.SphereGeometry(1,24,16);skyGeometry.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(skyGeometry.attributes.position.count*3),3));
 sky=new T.Mesh(skyGeometry,new T.MeshBasicMaterial({vertexColors:true,side:T.BackSide,depthWrite:false,depthTest:false,fog:false,toneMapped:false}));sky.scale.setScalar(35);sky.renderOrder=-1000;sky.frustumCulled=false;sky.visible=false;scene.add(sky);
 assets=buildAssets();Object.assign(assets,buildUnderstory(assets),buildReeds());layout=createLayout();featureMats=featureMaterials();
 loading('Preparing local light and trail…',55);await new Promise(r=>setTimeout(r,30));
 light=createLighting(layout.get,assets.trees);groundMats=createGroundMaterials();farGround=groundMats.make(light.white);waterMat=waterMaterial();scene.add(buildBridges(light));
 detail=createGroundDetail(scene,assets,light,layout.obstructs);
 reset();applyQuality();loading('Growing the woodland…',70);await new Promise(r=>setTimeout(r,30));stream(17,12);cameraStep(.016);renderFrame();bindControls();initialized=true;$('loading').hidden=true;animate();
 }catch(err){console.error(err);$('loadtext').textContent='The woodland could not start. A WebGL-capable browser is required. '+err.message;document.querySelector('#progress').style.display='none';}
}
init();
