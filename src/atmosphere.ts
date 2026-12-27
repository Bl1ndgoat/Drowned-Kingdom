import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

// Stage 4: haze, light shafts, pollen, bloom and colour grading.
const Grade={uniforms:{tDiffuse:{value:null}},
  vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`uniform sampler2D tDiffuse; varying vec2 v;
  void main(){ vec3 c=texture2D(tDiffuse,v).rgb; float l=dot(c,vec3(.299,.587,.114));
    c=pow(c,vec3(.95));                                   // open up the shadows
    c+=vec3(-.008,.008,.035)*(1.-smoothstep(.0,.6,l));    // cool shade
    c*=mix(vec3(1.),vec3(1.025,1.01,.97),smoothstep(.5,1.,l)); // warm light
    c=mix(vec3(dot(c,vec3(.299,.587,.114))),c,1.12);
    c*=1.-.16*smoothstep(.45,.85,distance(v,vec2(.5)));
    gl_FragColor=vec4(c,1.); }`};

export function atmosphere(renderer:THREE.WebGLRenderer,scene:THREE.Scene,camera:THREE.Camera){
  scene.fog=new THREE.Fog(0xb2d3e8,40,180);
  // the sky was authored in screen colours; convert it for the post-processing chain
  const sky=scene.children.find(o=>o instanceof THREE.Mesh&&o.material instanceof THREE.ShaderMaterial&&o.material.side===THREE.BackSide) as THREE.Mesh;
  const sm=sky.material as THREE.ShaderMaterial;
  sm.fragmentShader=sm.fragmentShader.replace('gl_FragColor=vec4(c,1.);','gl_FragColor=vec4(pow(c,vec3(2.2))*1.05,1.);'); sm.needsUpdate=true;

  // soft shafts of sunlight leaning the same way as the shadows
  const sunDir=new THREE.Vector3(28,36,18).normalize();
  const shaft=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,
    uniforms:{time:{value:0}},
    vertexShader:'varying vec2 v;varying float d;void main(){v=uv;vec4 m=modelViewMatrix*vec4(position,1.);d=-m.z;gl_Position=projectionMatrix*m;}',
    fragmentShader:'uniform float time;varying vec2 v;varying float d;void main(){float edge=pow(sin(v.x*3.1416),3.)*sin(v.y*3.1416);float beam=.75+.25*sin(v.x*17.+time*.6);gl_FragColor=vec4(vec3(1.,.82,.5)*edge*beam*.055*smoothstep(4.,14.,d),1.);}'});
  const lean=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),sunDir);
  [[-17,4],[15,-3],[-22,-24],[20,-20],[7,7],[-13,-13]].forEach(([x,z],i)=>{
    const s=new THREE.Mesh(new THREE.PlaneGeometry(2.2+i%3,20),shaft);
    s.quaternion.copy(lean); s.rotateY(i*.5-1); s.position.set(x,1,z).addScaledVector(sunDir,9); scene.add(s); });

  // drifting pollen
  const COUNT=350, base=new Float32Array(COUNT*3);
  for(let i=0;i<COUNT;i++)base.set([Math.random()*56-28,1.3+Math.random()*4,Math.random()*42-28],i*3);
  const geo=new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.BufferAttribute(base.slice(),3));
  const dot=document.createElement('canvas'); dot.width=dot.height=32;
  const g=dot.getContext('2d')!, f=g.createRadialGradient(16,16,1,16,16,16);
  f.addColorStop(0,'rgba(255,255,255,1)'); f.addColorStop(1,'rgba(255,255,255,0)'); g.fillStyle=f; g.fillRect(0,0,32,32);
  const pollen=new THREE.Points(geo,new THREE.PointsMaterial({map:new THREE.CanvasTexture(dot),color:0xffe9a8,size:.07,transparent:true,opacity:.75,depthWrite:false,blending:THREE.AdditiveBlending}));
  pollen.frustumCulled=false; scene.add(pollen);

  const composer=new EffectComposer(renderer,new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,samples:4}));
  composer.addPass(new RenderPass(scene,camera));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(256,256),.22,.45,.92));
  composer.addPass(new OutputPass());
  composer.addPass(new ShaderPass(Grade));
  let size='';
  return ()=>{
    const t=performance.now()/1000; shaft.uniforms.time.value=t%1000;
    const p=geo.attributes.position;
    for(let i=0;i<COUNT;i++)p.setXYZ(i,base[i*3]+Math.sin(t*.25+i)*1.2,base[i*3+1]+Math.sin(t*.5+i*1.7)*.4,base[i*3+2]+Math.cos(t*.2+i*.7)*1.2);
    p.needsUpdate=true;
    const now=`${innerWidth}x${innerHeight}x${renderer.getPixelRatio()}`;
    if(now!==size){size=now; composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(innerWidth,innerHeight);}
    composer.render();
  };
}
