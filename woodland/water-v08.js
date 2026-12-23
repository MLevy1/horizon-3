// One connected water surface per terrain chunk, clipped against the actual
// rendered terrain triangles. No overlapping stream/pond ribbons or planes.
import * as T from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import {waterProfile} from './hydro-v08.js';
export function waterGeometry(terrain,tile){
 const p=terrain.attributes.position,idx=terrain.index,vertices=[],pos=[],depth=[],flow=[],shade=[],tint=new T.Color();
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i),q=waterProfile(x,z);
  vertices.push({x,z,y:q?q.level:y,d:q?(q.sd<1.5?q.level-y:Math.min(-.05,q.level-y)):-8,fx:q?.fx||0,fz:q?.fz||0,pond:q?.pond||0});
 }
 function cross(a,b){let t=a.d/(a.d-b.d);return {x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t,y:a.y+(b.y-a.y)*t,d:0,fx:a.fx+(b.fx-a.fx)*t,fz:a.fz+(b.fz-a.fz)*t,pond:a.pond+(b.pond-a.pond)*t};}
 function emit(a){pos.push(a.x,a.y+.012,a.z);depth.push(Math.max(0,a.d));flow.push(a.fx,a.fz,a.pond);if(tile)tile.sample(a.x,a.z,tint);else tint.setRGB(1,1,1);shade.push(tint.r,tint.g,tint.b);}
 for(let i=0;i<idx.count;i+=3){
  const tri=[vertices[idx.getX(i)],vertices[idx.getX(i+1)],vertices[idx.getX(i+2)]];
  if(!tri.some(v=>v.d>.008))continue;
  const poly=[];
  for(let j=0;j<3;j++){const a=tri[j],b=tri[(j+1)%3];if(a.d>=0)poly.push(a);if((a.d>=0)!==(b.d>=0))poly.push(cross(a,b));}
  for(let k=1;k+1<poly.length;k++){emit(poly[0]);emit(poly[k]);emit(poly[k+1]);}
 }
 if(!pos.length)return null;
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('waterDepth',new T.Float32BufferAttribute(depth,1));g.setAttribute('waterFlow',new T.Float32BufferAttribute(flow,3));g.setAttribute('waterShade',new T.Float32BufferAttribute(shade,3));g.computeVertexNormals();g.computeBoundingSphere();return g;
}
export function waterMaterial(){
 const uniforms=T.UniformsUtils.merge([T.UniformsLib.fog,{time:{value:0}}]);
 return new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,fog:true,vertexShader:`
 attribute float waterDepth;
 attribute vec3 waterFlow;
 attribute vec3 waterShade;
 varying vec3 vWaterPosition;
 varying float vWaterDepth;
 varying vec3 vWaterFlow;
 varying vec3 vWaterShade;
 #include <fog_pars_vertex>
 void main(){
   vWaterPosition=position;vWaterDepth=waterDepth;vWaterFlow=waterFlow;vWaterShade=waterShade;
   vec4 mvPosition=modelViewMatrix*vec4(position,1.0);
   gl_Position=projectionMatrix*mvPosition;
   #include <fog_vertex>
 }`,
 fragmentShader:`
 uniform float time;
 varying vec3 vWaterPosition;
 varying float vWaterDepth;
 varying vec3 vWaterFlow;
 varying vec3 vWaterShade;
 #include <fog_pars_fragment>
 void main(){
  vec2 p=vWaterPosition.xz;
  vec2 drift=vWaterFlow.xy*time*0.54;
  vec2 q=p-drift;
  float pond=clamp(vWaterFlow.z,0.0,1.0);
  float a=sin(q.x*4.1+q.y*2.7+time*0.8);
  float b=sin(q.x*1.8-q.y*5.3-time*1.25);
  float c=sin(q.x*8.0+q.y*7.0+time*1.75);
  vec3 N=normalize(vec3(a*0.09+c*0.035,1.0,b*0.09+c*0.025)*(vec3(1.0,1.0,1.0)));
  vec3 V=normalize(cameraPosition-vWaterPosition);
  float fresnel=pow(1.0-clamp(abs(dot(N,V)),0.0,1.0),3.0);
  float dep=smoothstep(0.025,1.35,vWaterDepth);
  vec3 shallow=vec3(0.22,0.30,0.20);
  vec3 deep=vec3(0.028,0.16,0.16);
  vec3 water=mix(shallow,deep,dep);
  vec3 reflection=vec3(0.32,0.48,0.51);
  water=mix(water,reflection,0.16+0.63*fresnel);
  vec3 L=normalize(vec3(-0.32,0.55,-0.21));
  float glint=pow(max(dot(reflect(-L,N),V),0.0),40.0);
  float ripple=0.022*(a+b)+0.012*c;
  water+=vec3(ripple)+glint*vec3(0.34,0.31,0.25);
  // Thin, broken edge highlights suggest water moving across sediment.
  float edge=(1.0-smoothstep(0.0,0.11,vWaterDepth))*smoothstep(0.72,0.98,0.5+0.5*sin(q.x*7.0+q.y*4.3+time*1.8));
  water+=vec3(0.11,0.13,0.10)*edge*(1.0-pond*0.45);
  float rapids=smoothstep(1.10,1.8,length(vWaterFlow.xy));
  float foam=smoothstep(.88,.99,0.5+0.5*sin(q.x*11.0+q.y*8.4+sin(q.y*3.7)*2.3))*smoothstep(.05,.30,vWaterDepth);
  water+=vec3(.21,.24,.21)*rapids*foam;
  water*=mix(vWaterShade,vec3(1.0),0.28+0.25*fresnel);
  float alpha=clamp(0.18+dep*0.59+fresnel*0.45,0.18,0.93);
  gl_FragColor=vec4(max(water,vec3(0.0)),alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
 }`});
}
export function fallbackWater(){return new T.MeshPhongMaterial({color:0x548c83,transparent:true,opacity:.72,depthWrite:false,side:T.DoubleSide,shininess:60});}
