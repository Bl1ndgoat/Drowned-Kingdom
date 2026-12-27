import * as THREE from 'three';
import * as W from './world';

// Stage 3: shaded water (depth, reflection, ripples, foam, caustics) and wind.
const time={value:0}, level={value:1}, landing={value:new THREE.Vector2()}, falling={value:0};

const VERTEX=`varying vec3 vW; varying vec2 vU;
#include <fog_pars_vertex>
void main(){ vU=uv; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vec4 mvPosition=viewMatrix*w; gl_Position=projectionMatrix*mvPosition;
#include <fog_vertex>
}`;
const FRAGMENT=`uniform float time,level,falling; uniform vec2 landing; varying vec3 vW; varying vec2 vU;
#include <fog_pars_fragment>
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float waves(vec2 p){
#if MODE==2
  p=vec2(p.x*1.4-time*2.2,p.y*3.);
#endif
  return noise(p*1.1+vec2(time*.35,time*.5))*.6+noise(p*2.7-vec2(time*.7,time*.2))*.28+noise(p*6.3+time*.9)*.12;}
void main(){
  vec3 V=normalize(cameraPosition-vW); vec3 col; float alpha;
  vec3 shallow=vec3(.10,.62,.55), deep=vec3(.004,.10,.21), white=vec3(.85,.95,.95);
#if MODE==3
  float streak=noise(vec2(vU.y*16.,vU.x*3.-time*3.5))*.7+noise(vec2(vU.y*37.,vU.x*7.-time*6.))*.3;
  float foam=clamp(smoothstep(.5,.78,streak)+smoothstep(.75,1.,vU.x),0.,1.);
  col=mix(shallow*1.2,white,foam); alpha=(.62+.38*foam)*smoothstep(0.,.12,vU.y)*smoothstep(1.,.88,vU.y);
#else
  vec2 p=vW.xz; float e=.08, h=waves(p);
  vec3 N=normalize(vec3((h-waves(p+vec2(e,0.)))/e*.22,1.,(h-waves(p+vec2(0.,e)))/e*.22));
  #if MODE==0
    float bed=vW.z<18.?1.:max(-5.,1.-(vW.z-18.)*.3);
    float depth=(abs(vW.x)>45.||vW.z<-50.)?5.:max(0.,-.05-bed);
  #elif MODE==1
    float depth=max(0.,level-1.);
  #else
    float depth=.35;
  #endif
  float thick=1.-exp(-depth*.75);
  col=mix(shallow,deep,thick*.85);
  float web=1.-abs(noise(p*2.1+time*.35)-noise(p*2.1-time*.3+7.));
  col+=vec3(.5,.75,.55)*pow(web,9.)*exp(-depth*.7)*.4;
  vec3 R=reflect(-V,N); float up=max(R.y,0.);
  vec3 sky=mix(vec3(.72,.66,.48),vec3(.08,.28,.72),pow(up,.45));
  sky=mix(sky,vec3(.95),smoothstep(.55,.8,noise(R.xz/(up+.2)*2.2))*.7);
  float fresnel=.03+.97*pow(1.-max(dot(N,V),0.),5.);
  col=mix(col,sky,fresnel*.85);
  col+=vec3(1.,.85,.55)*pow(max(dot(R,normalize(vec3(28.,36.,18.))),0.),260.)*2.5;
  float foam=0.;
  #if MODE==0
    float band=smoothstep(.7,1.,sin(depth*13.+time*1.8+noise(p*.7)*3.))*smoothstep(1.3,.2,depth);
    foam=clamp(smoothstep(.22,0.,depth)+band,0.,1.)*smoothstep(.25,.65,noise(p*3.5+time*.4));
    alpha=mix(.45,.96,thick); col=mix(col,shallow,.22*(1.-thick));
  #elif MODE==1
    foam=falling*smoothstep(1.7,.2,length(p-landing))*smoothstep(.3,.7,noise(p*5.-time*2.));
    alpha=mix(.55,.96,thick);
  #else
    foam=smoothstep(.72,.9,waves(p*1.7))*.5; alpha=.88;
  #endif
  col=mix(col,white,foam); alpha=max(max(alpha,foam*.95),fresnel);
#endif
  gl_FragColor=vec4(col,alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;
function water(mode:number){
  const m=new THREE.ShaderMaterial({vertexShader:VERTEX,fragmentShader:FRAGMENT,defines:{MODE:mode},fog:true,transparent:true,side:THREE.DoubleSide,
    depthWrite:false,uniforms:THREE.UniformsUtils.clone(THREE.UniformsLib.fog)});
  Object.assign(m.uniforms,{time,level,landing,falling});
  return m;
}
// bend vertices in the wind; `bend` moves `transformed` using `phase` and `time`
function sway(m:THREE.Material,bend:string,key:string){
  const before=m.onBeforeCompile;
  m.onBeforeCompile=(s,r)=>{before.call(m,s,r); s.uniforms.time=time;
    s.vertexShader='uniform float time;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
  #ifdef USE_INSTANCING
  float phase=instanceMatrix[3].x*.45+instanceMatrix[3].z*.3;
  ${bend}
  #endif`);};
  m.customProgramCacheKey=()=>key; m.needsUpdate=true;
}

export function enliven(){
  const old=W.flows[0].material, channel=water(2), fall=water(3);
  W.scene.traverse(o=>{if(!(o instanceof THREE.Mesh))return;
    if(o.material===old)o.material=o===W.flows[5]?fall:channel;
    const g=o.geometry as any; if(g.type==='SphereGeometry'&&g.parameters.radius===.2)(o.material as THREE.Material).visible=false;});
  W.sea.material=water(0); W.pool.material=water(1);
  W.sea.onBeforeRender=()=>{ time.value=performance.now()/1000%1000; level.value=W.pool.position.y;
    const bottom=(W.pool.visible?W.pool.position.y:1)-.06;
    landing.value.set(-7.7+1.1*Math.sqrt((5.4-bottom)/4.4),W.C.z); falling.value=W.flows[5].visible?1:0; };
  sway(W.plants[1],`float gust=sin(time*1.7+phase)+.45*sin(time*3.9+phase*2.3);
  transformed.x+=gust*position.y*position.y*.45; transformed.z+=cos(time*1.3+phase)*position.y*position.y*.25;`,'grass');
  sway(W.plants[0],`float tip=pow(position.x/3.2,2.);
  transformed.y+=(sin(time*1.5+phase)+.35*sin(time*4.3+position.x*2.+phase))*tip*.22; transformed.z+=sin(time*1.1+phase)*tip*.18;`,'frond');
}
