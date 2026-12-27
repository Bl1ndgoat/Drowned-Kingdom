import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import * as W from './world';

// Stage 2: generated textures, blended ground, rock cliffs and worn masonry.
const hash=(x:number,y:number,z=0)=>{const s=Math.sin(x*127.1+y*311.7+z*74.7)*43758.5453;return s-Math.floor(s);};
const mix=THREE.MathUtils.lerp, fade=(t:number)=>t*t*(3-2*t);
function noise(x:number,y:number,z:number,period=1e4){
  const X=Math.floor(x),Y=Math.floor(y),Z=Math.floor(z),u=fade(x-X),v=fade(y-Y),w=fade(z-Z);
  const h=(i:number,j:number,k:number)=>hash((X+i)%period,(Y+j)%period,Z+k);
  const face=(k:number)=>mix(mix(h(0,0,k),h(1,0,k),u),mix(h(0,1,k),h(1,1,k),u),v);
  return mix(face(0),face(1),w);
}
const fbm=(u:number,v:number,f:number)=>noise(u*f,v*f,0,f)*.55+noise(u*f*2,v*f*2,1,f*2)*.3+noise(u*f*4,v*f*4,2,f*4)*.15;
// grey tiling texture: brightness doubles as surface height
function paint(shade:(u:number,v:number)=>number){
  const n=256, data=new Uint8Array(n*n*4);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){const s=THREE.MathUtils.clamp(shade(x/n,y/n),0,1)*255, i=(y*n+x)*4; data[i]=data[i+1]=data[i+2]=s; data[i+3]=255;}
  const t=new THREE.DataTexture(data,n,n); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.magFilter=THREE.LinearFilter;
  t.minFilter=THREE.LinearMipmapLinearFilter; t.generateMipmaps=true; t.anisotropy=8; t.needsUpdate=true; return t;
}
const masonry=paint((u,v)=>{const row=Math.floor(v*4), bu=(u*3+(row%2)*.5)%3, bv=(v*4)%1, fu=bu%1;
  const wob=(fbm(u,v,16)-.5)*.05, edge=Math.min(Math.min(fu,1-fu)/3,Math.min(bv,1-bv)/4)+wob*.15;
  const crack=Math.abs(fbm(u+.37,v+.11,6)-.5)<.006?.07:0;
  return edge<.008?.22:.42+hash(Math.floor(bu),row)*.2+(fbm(u,v,8)-.5)*.45-crack+Math.min(edge,.03)*3;});
const rock=paint((u,v)=>.5+(fbm(u,v,4)-.5)*.9+Math.sin((v*7+fbm(u,v,3)*.9)*Math.PI*2)*.09-(Math.abs(fbm(u+.5,v,5)-.5)<.01?.05:0));
const grain=paint((u,v)=>.5+(fbm(u,v,32)-.5)*.5+Math.sin((v*9+fbm(u,v,4)*2)*Math.PI*2)*.07+(noise(u*48,v*48,5,48)>.8?.22:0));

const WORLD_VERTEX=`#include <worldpos_vertex>
  vec4 wp=vec4(transformed,1.); vec3 wn=objectNormal;
  #ifdef USE_INSTANCING
  wp=instanceMatrix*wp; wn=mat3(instanceMatrix)*wn;
  #endif
  vWp=(modelMatrix*wp).xyz; vWn=normalize(mat3(modelMatrix)*wn);`;
const BUMP=`#include <normal_fragment_maps>
  float e=.045;
  vec3 grad=(vec3(heightAt(vWp+vec3(e,0.,0.)),heightAt(vWp+vec3(0.,e,0.)),heightAt(vWp+vec3(0.,0.,e)))-heightAt(vWp))/e;
  grad-=vWn*dot(grad,vWn);
  normal=normalize(normal-mat3(viewMatrix)*grad*bump);`;
function patch(m:THREE.MeshStandardMaterial,uniforms:Record<string,{value:unknown}>,head:string,body:string,key:string){
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,uniforms);
    s.vertexShader='varying vec3 vWp; varying vec3 vWn;\n'+s.vertexShader.replace('#include <worldpos_vertex>',WORLD_VERTEX);
    s.fragmentShader='varying vec3 vWp; varying vec3 vWn;\n'+head+s.fragmentShader
      .replace('#include <color_fragment>','#include <color_fragment>\n'+body).replace('#include <normal_fragment_maps>',BUMP);};
  m.customProgramCacheKey=()=>key; m.needsUpdate=true;
}
// texture projected from three sides, so no shape needs UVs
function surface(m:THREE.MeshStandardMaterial,map:THREE.Texture,scale:number,bump:number,moss:number){
  patch(m,{map3:{value:map},scale:{value:scale},bump:{value:bump},moss:{value:moss},mossColor:{value:new THREE.Color(0x4f7a2a)}},
  `uniform sampler2D map3; uniform float scale,bump,moss; uniform vec3 mossColor;
  float heightAt(vec3 p){ vec3 b=pow(abs(vWn),vec3(4.)); b/=b.x+b.y+b.z; vec3 q=p*scale;
    return texture2D(map3,q.zy).r*b.x+texture2D(map3,q.xz).r*b.y+texture2D(map3,q.xy).r*b.z; }\n`,
  `float height=heightAt(vWp);
  diffuseColor.rgb*=.45+height*1.1;
  float patchy=texture2D(map3,vWp.xz*.047+vWp.y*.031).r;
  float green=smoothstep(.5,.72,patchy)*(smoothstep(.6,.95,vWn.y)*.8+(1.-smoothstep(1.,2.4,vWp.y)));
  diffuseColor.rgb=mix(diffuseColor.rgb,mossColor*(.6+height),clamp(green*moss,0.,1.));`,'surface');
}
function groundMaterial(){
  const m=new THREE.MeshStandardMaterial({roughness:1});
  const c=(h:number)=>({value:new THREE.Color(h)}), turfU=c(0x80843a), lushU=c(0xa39648);
  patch(m,{grain:{value:grain},blotch:{value:rock},bump:{value:.025},sand:c(0xd9b678),wet:c(0xa8854f),turf:turfU,lush:lushU,soil:c(0x8c6a3c)},
  `uniform sampler2D grain,blotch; uniform float bump; uniform vec3 sand,wet,turf,lush,soil;
  float heightAt(vec3 p){ return texture2D(grain,p.xz*.34).r; }\n`,
  `float big=texture2D(blotch,vWp.xz*.035).r, mid=texture2D(blotch,vWp.xz*.13).r, fine=texture2D(grain,vWp.xz*.34).r;
  float height=fine;
  vec3 grassy=mix(turf,lush,smoothstep(.3,.7,big));
  grassy=mix(grassy,soil,smoothstep(.56,.7,mid)*.85)*(.6+fine*.8);
  vec3 beach=mix(sand,wet,smoothstep(17.6,19.,vWp.z+mid))*(.7+fine*.6);
  diffuseColor.rgb=mix(grassy,beach,smoothstep(12.2,13.8,vWp.z+(mid-.5)*6.+(fine-.5)*1.5));`,'ground');
  return {material:m, tick(){ // dry grass until the water returns
    const wetNow=W.blooms.visible, to=(h:number,u:{value:THREE.Color})=>u.value.lerp(new THREE.Color(h),.015);
    to(wetNow?0x3f8428:0x80843a,turfU); to(wetNow?0x649c32:0xa39648,lushU); }};
}
function cliff(w:number,h:number,d:number,at:THREE.Vector3){
  let g:THREE.BufferGeometry=new THREE.BoxGeometry(w,h,d,14,16,14);
  g.deleteAttribute('normal'); g.deleteAttribute('uv'); g=mergeVertices(g);
  const p=g.attributes.position, half=new THREE.Vector3(w/2,h/2,d/2), v=new THREE.Vector3(), core=new THREE.Vector3(), r=2.2;
  for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);
    core.set(r,r,r).sub(half); v.clamp(core,core.clone().negate()); const q=new THREE.Vector3().fromBufferAttribute(p,i), out=q.sub(v).normalize();
    v.addScaledVector(out,r);
    const a=v.x+at.x, y=v.y+at.y, z=v.z+at.z;
    const bulge=(noise(a*.45,y*.3,z*.45)-.5)*2.2+(noise(a*1.3,y*.9,z*1.3)-.5)*.7+(noise(0,y*1.4,0)-.5)*.8;
    v.addScaledVector(out,bulge); p.setXYZ(i,v.x,v.y,v.z);}
  g.computeVertexNormals();
  const nr=g.attributes.normal, col:number[]=[], c=new THREE.Color();
  for(let i=0;i<p.count;i++){const y=p.getY(i)+at.y, band=noise(p.getX(i)*.08,y*.9,p.getZ(i)*.08);
    c.set(0xa9835a).lerp(new THREE.Color(0xd8bd90),THREE.MathUtils.smoothstep(band,.35,.7));
    if(nr.getY(i)>.55&&p.getY(i)>h/2-2.5)c.set(0x56842f).multiplyScalar(.85+noise(p.getX(i),y,p.getZ(i))*.35);
    col.push(c.r,c.g,c.b);}
  g.setAttribute('color',new THREE.Float32BufferAttribute(col,3)); return g;
}

export function dress(){
  // palm leaves dissolve when they come between the camera and the wanderer
  W.plants[0].onBeforeCompile=sh=>{sh.fragmentShader=sh.fragmentShader.replace('#include <clipping_planes_fragment>',
    '#include <clipping_planes_fragment>\n if(length(vViewPosition)<mix(3.5,5.5,fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453))) discard;');};
  W.plants[0].customProgramCacheKey=()=>'frond';
  surface(W.stone,masonry,.34,.09,.8); surface(W.ivory,masonry,.42,.07,.55);
  W.stone.flatShading=W.ivory.flatShading=false; W.stone.color.set(0xcfae77); W.ivory.color.set(0xe3d3ad);
  const cliffMat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:1});
  surface(cliffMat,rock,.16,.28,0);
  const carved=new THREE.MeshStandardMaterial({color:0xead7a8,roughness:.95}); surface(carved,rock,.5,.04,.3);
  W.scene.traverse(o=>{ if(!(o instanceof THREE.Mesh)||o instanceof THREE.InstancedMesh)return;
    const m=o.material as THREE.MeshStandardMaterial, size=(o.geometry as any).parameters;
    if(m.vertexColors&&o.geometry.type==='PlaneGeometry'){ const ground=groundMaterial(); o.material=ground.material; o.onBeforeRender=()=>ground.tick(); }
    else if(m.vertexColors&&o.geometry.type==='BoxGeometry'){o.geometry=cliff(size.width,size.height,size.depth,o.position);o.material=cliffMat;}
    else if(m===W.stone&&o.geometry.type==='ExtrudeGeometry')o.material=carved;
    else if((m===W.stone||m===W.ivory)&&o.geometry.type==='BoxGeometry')
      o.geometry=new RoundedBoxGeometry(size.width,size.height,size.depth,2,Math.min(.08,size.height*.3,size.width*.3,size.depth*.3));
  });
  // pebbles along the tide line and where sand meets grass
  const stones=new THREE.InstancedMesh(new THREE.DodecahedronGeometry(.16),new THREE.MeshStandardMaterial({color:0xb9a27c,roughness:1}),260);
  const t=new THREE.Object3D();
  for(let i=0;i<260;i++){const z=(i%3?13:18)+(hash(i,2)-.5)*2.6;
    t.position.set(hash(i,1)*56-28,W.ground(0,z)+.02,z); t.rotation.set(hash(i,3)*6,hash(i,4)*6,0);
    t.scale.set(.4+hash(i,5),.25+hash(i,6)*.4,.4+hash(i,7)); t.updateMatrix(); stones.setMatrixAt(i,t.matrix);}
  stones.receiveShadow=true; W.scene.add(stones);
}
