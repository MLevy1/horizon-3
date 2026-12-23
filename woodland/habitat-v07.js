// Site-scale environmental fields, not discrete biome tiles. Authored anchors
// are blended over tens of metres and warped by low-frequency continuous noise.
import {CHUNK,trailWidth,rockiness,wet,clamp,smooth,mix,rng} from './world.js';
import {species} from './forest-v03.js';
import {renderedHeight,pathDistance} from './land-v07.js';
const TAU=2*Math.PI;
const sat=x=>clamp(x,0,1);
function hash(x,z,s=0){let h=Math.imul(x,374761393)^Math.imul(z,668265263)^Math.imul(s,1274126177);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967296;}
function noise(x,z,scale,salt){let a=Math.floor(x/scale),b=Math.floor(z/scale),u=smooth(0,1,x/scale-a),v=smooth(0,1,z/scale-b);return mix(mix(hash(a,b,salt),hash(a+1,b,salt),u),mix(hash(a,b+1,salt),hash(a+1,b+1,salt),u),v);}
function influence(x,z,cx,cz,rx,rz){return Math.exp(-(((x-cx)/rx)**2+((z-cz)/rz)**2));}
function woodlandFields(x,z){
 const wx=x+(noise(x,z,26,81)-.5)*16,wz=z+(noise(x,z,29,89)-.5)*16;
 const groves=noise(x,z,28,23),gap=noise(x,z,12,31),patch=noise(x,z,4.2,49);
 const meadow=smooth(.22,.82,influence(wx,wz,191,124,30,40));
 const hollow=smooth(.16,.82,influence(wx,wz,47,197,35,43))*(1-meadow);
 const open=smooth(.17,.80,Math.max(influence(wx,wz,150,53,45,31),.80*influence(wx,wz,208,218,33,29)))*(1-meadow)*(1-hollow);
 const forest=1-meadow-hollow-open;
 // Same fields drive trees, undergrowth, ground texture, deadwood and bedrock.
 const matureGrove=Math.max(influence(wx,wz,83,91,47,48),influence(wx,wz,139,222,45,32));
 const density=clamp(forest*(.59+.16*groves+.09*gap+.13*matureGrove)+hollow*(.60+.19*groves)+open*(.12+.17*groves)+meadow*(.018+.055*gap),.012,.95);
 const maturity=sat(forest*(.67+.27*groves)+hollow*(.52+.22*groves)+open*(.56+.25*groves)+meadow*.22);
 const moisture=sat(forest*(.27+.22*wet(x,z))+hollow*.91+open*.23+meadow*.38+(patch-.5)*.13);
 const stone=sat(.08+.80*rockiness(x,z)*(1-hollow*.70)+.10*patch);
 const light=sat(1-density*.94);
 const grass=sat(meadow*.98+open*.82+forest*(.05+.18*gap)+hollow*.10+(patch-.5)*.13);
 const fern=sat(hollow*.96+forest*(.11+.20*moisture)+open*.10+meadow*.018+(gap-.5)*.10);
 // Tall shrub growth is most characteristic of broken canopy and clearing edges.
 const edge=4*meadow*(1-meadow);
 const scrub=sat(.05+open*.23+edge*.56+hollow*.18+forest*.08*gap);
 return {meadow,hollow,open,forest,density,maturity,moisture,stone,light,grass,fern,scrub,patch,gap,groves};
}
// A single continuous eastward ecotone with scattered groves and wooded horizon.
export function habitatFields(x,z){
 const old=woodlandFields(x,z),shift=(noise(x,z,32,109)-.5)*21,transition=smooth(224,316,x+shift);
 if(transition===0)return {...old,prairie:0};
 const patch=noise(x,z,5.5,219),groves=noise(x,z,35,235),gap=noise(x,z,14,231);
 const island=Math.max(influence(x,z,341,43,25,20),.76*influence(x,z,425,232,29,27),.68*influence(x,z,490,65,23,32));
 const fringe=Math.max(smooth(520,625,x),smooth(300,395,z),1-smooth(-140,-38,z));
 const grove=smooth(.30,.81,island)*(.65+.25*groves),wood=sat(fringe*.83+grove*(1-fringe));
 const forest=wood*.62,open=wood*.38,meadow=1-wood,hollow=0;
 const density=clamp(.009+.033*groves+wood*(.57+.18*groves),.009,.86);
 const grass=sat(.85+.11*patch-.55*wood),moisture=sat(.22+.19*noise(x,z,43,261)+.14*wood),stone=sat(.05+.20*noise(x,z,28,265)+.10*patch);
 const east={forest,open,meadow,hollow,density,maturity:.46+.26*wood,moisture,stone,light:sat(1-density*.94),grass,fern:.018+.20*wood,scrub:.028+.20*grove+.13*wood,patch,gap,groves};
 const f={};for(const k of Object.keys(old))f[k]=mix(old[k],east[k],transition);
 f.prairie=transition*(1-wood*.80);return f;
}
const GRID=3.7;
function candidate(ix,iz){
 const x=(ix+.06+.88*hash(ix,iz,1))*GRID,z=(iz+.06+.88*hash(ix,iz,2))*GRID,f=habitatFields(x,z);
 if(hash(ix,iz,3)>f.density||pathDistance(x,z)<trailWidth(x,z)+1.35)return null;
 // Oak favours open, drier canopy; maple/beech favour the sheltered damp hollow.
 const weights=[.29+.51*f.open+.16*f.stone,.26+.30*f.hollow,.18+.48*f.hollow,.27+.15*f.forest];
 let k=hash(ix,iz,4)*weights.reduce((a,b)=>a+b,0),kind=0;
 while(kind<3&&k>=weights[kind])k-=weights[kind++];
 const p=species[kind],u=hash(ix,iz,5),v=hash(ix,iz,6),age=clamp(f.maturity+(u-.5)*.55,.14,1),rare=hash(ix,iz,7);
 let sy=.68+.55*age+.24*(v-.5),width=.55+.79*age+.27*(hash(ix,iz,8)-.5);
 // Dense stands are taller and narrower; isolated trees have room to spread.
 sy*=1+.08*f.forest-.14*f.open-.08*f.meadow;
 width*=1-.085*f.forest+.22*f.open;
 if(rare<.095){sy*=1.21;width*=1.36;}else if(rare>.87){sy*=.72;width*=.67;}
 const sx=width*(.86+.23*hash(ix,iz,9)),sz=width*(.88+.25*hash(ix,iz,10));
 return {x,z,y:renderedHeight(x,z)-.04,s:width,sx,sy,sz,rot:TAU*hash(ix,iz,11),kind,radius:p.radius*Math.max(sx,sz)*1.25,shade:clamp(width*.97,.5,1.6),tint:.76+.24*hash(ix,iz,12),priority:hash(ix,iz,13)};
}
export function adultTrees(cx,cz){
 const x0=cx*CHUNK,z0=cz*CHUNK,trees=[];
 for(let ix=Math.floor(x0/GRID)-1;ix<=Math.ceil((x0+CHUNK)/GRID);ix++)for(let iz=Math.floor(z0/GRID)-1;iz<=Math.ceil((z0+CHUNK)/GRID);iz++){
  const a=candidate(ix,iz);if(!a||a.x<x0||a.x>=x0+CHUNK||a.z<z0||a.z>=z0+CHUNK)continue;
  let keep=true;for(let dx=-1;dx<=1&&keep;dx++)for(let dz=-1;dz<=1;dz++)if(dx||dz){const b=candidate(ix+dx,iz+dz);if(b&&b.priority>a.priority&&Math.hypot(a.x-b.x,a.z-b.z)<Math.max(1.65,a.radius+b.radius+.45)){keep=false;break;}}
  if(keep)trees.push(a);
 }return trees;
}
export function habitatChunkData(cx,cz,withCover=true){
 const r=rng(52981+Math.imul(cx,32821)+Math.imul(cz,64171)),x0=cx*CHUNK,z0=cz*CHUNK,trees=adultTrees(cx,cz),saplings=[],rocks=[],plants=[],grass=[],shrubs=[],meadow=[];
 const rand=()=>[x0+r()*CHUNK,z0+r()*CHUNK],item=(x,z,s,kind=0)=>({x,z,y:renderedHeight(x,z),s,rot:r()*TAU,kind});
 const clearOfTrees=(x,z,pad)=>!trees.some(t=>Math.hypot(t.x-x,t.z-z)<t.radius+pad);
 for(let i=0;i<48;i++){
  const [x,z]=rand(),f=habitatFields(x,z),d=pathDistance(x,z);
  if(d<trailWidth(x,z)+.9||r()>(.07+.62*f.scrub+.13*f.hollow)*(1-f.meadow*.95)||!clearOfTrees(x,z,.95)||saplings.some(t=>Math.hypot(t.x-x,t.z-z)<1))continue;
  const s=.46+r()*.73;let a=item(x,z,s,4);saplings.push({...a,y:a.y-.025,sx:s*(.83+r()*.3),sy:s*(.83+r()*.3),sz:s*(.83+r()*.3),radius:.07*s,shade:.15,tint:.81+r()*.19});
 }
 for(let i=0;i<38;i++){
  const [x,z]=rand(),f=habitatFields(x,z),s=.15+r()**2*1.08,radius=s*.56;
  if(r()>.10+f.stone*.67||pathDistance(x,z)<trailWidth(x,z)+.32+radius||!clearOfTrees(x,z,radius*.65))continue;
  rocks.push({...item(x,z,s,i%3),radius});
 }
 if(!withCover)return {trees:trees.concat(saplings),rocks,plants,grass,shrubs,meadow};
 // Ferns form coherent carpets in moist areas. Smaller tuft grass is common
 // under open crowns; tall grasses take over the clearing in mixed patches.
 for(let i=0;i<260;i++){
  const [x,z]=rand(),f=habitatFields(x,z),d=pathDistance(x,z);
  if(d<trailWidth(x,z)+.27||!clearOfTrees(x,z,.12))continue;
  if(r()<f.fern*(.47+.40*f.patch)){plants.push(item(x,z,(.50+r()*.84)*(1+.38*f.hollow),0));}
  else if(r()<.09+f.grass*.22)plants.push(item(x,z,.52+r()*.72,1));
 }
 for(let i=0;i<620;i++){
  const [x,z]=rand(),f=habitatFields(x,z),d=pathDistance(x,z);
  if(d<trailWidth(x,z)+.09||r()>.065+f.grass*.67+(d<2.3?.08:0)||!clearOfTrees(x,z,.05))continue;
  grass.push({...item(x,z,(.45+r()*.65)*(1+.42*f.open),0),...(f.prairie>0?{prairie:f.prairie*(.5+.5*f.patch)}:{})});
 }
 for(let i=0;i<1320;i++){
  const [x,z]=rand(),f=habitatFields(x,z),d=pathDistance(x,z);
  if(d<trailWidth(x,z)+.24||r()>f.meadow*(.38+.52*f.patch)*(1-.27*f.prairie)+f.open*.10||!clearOfTrees(x,z,.20))continue;
  const kind=r()<(.13+.15*f.patch)*(1-.58*f.prairie)?1:0;meadow.push({...item(x,z,(.60+r()*.83)*(1+.15*f.prairie),kind),...(f.prairie>0?{prairie:f.prairie*(.5+.5*f.patch)}:{})});
 }
 for(let i=0;i<105;i++){
  const [x,z]=rand(),f=habitatFields(x,z),d=pathDistance(x,z);
  if(d<trailWidth(x,z)+.85||r()>f.scrub*(.40+.50*f.patch)||!clearOfTrees(x,z,.67)||shrubs.some(t=>Math.hypot(t.x-x,t.z-z)<1.35))continue;
  shrubs.push(item(x,z,.55+r()*.76));
 }
 return {trees:trees.concat(saplings),rocks,plants,grass,shrubs,meadow};
}
