import * as THREE from 'three';
import * as W from './world';
import { atmosphere } from './atmosphere';
import { enhance } from './render';
import { dress } from './materials';
import { enliven } from './living';
import { createWanderer } from './character';
const $ = (id:string)=>document.getElementById(id)!;
const renderer = new THREE.WebGLRenderer({antialias:true});
renderer.shadowMap.enabled = true; renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.body.prepend(renderer.domElement);
const cam = new THREE.PerspectiveCamera(60,1,.1,500);
const resize=()=>{renderer.setSize(innerWidth,innerHeight);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();};
addEventListener('resize',resize); resize(); W.build(); dress(); enliven();
const light=enhance(renderer,W.scene);
const post=atmosphere(renderer,W.scene,cam);
W.plants[0].emissive.set(0x132a06); // sun showing through palm leaves

const wanderer=createWanderer(); const hero=wanderer.hero; W.scene.add(hero);

const KEY='drowned-kingdom-v1';
const fresh=()=>({x:0,y:1,z:16,rubble:false,dial:0,gate:false,done:false,notes:[] as string[],vol:.6});
let S=fresh(), saved=false;
try{const d=JSON.parse(localStorage.getItem(KEY)!);
  if(d&&[d.x,d.y,d.z].every(Number.isFinite)){ saved=true;
    S={x:d.x,y:d.y,z:d.z,rubble:d.rubble===true,dial:[0,1,2].includes(d.dial)?d.dial:0,gate:d.gate===true,done:d.done===true,
      notes:Array.isArray(d.notes)?d.notes.filter((n:unknown)=>typeof n==='string'):[],vol:Number.isFinite(d.vol)?Math.min(1,Math.max(0,d.vol)):.6}; }}catch{}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S));}catch{}};

// audio
let ac:AudioContext, master:GainNode, stream:GainNode;
function noise(freq:number,vol:number){const b=ac.createBuffer(1,ac.sampleRate*3,ac.sampleRate),d=b.getChannelData(0);
  for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
  const s=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain();s.buffer=b;s.loop=true;f.frequency.value=freq;g.gain.value=vol;s.connect(f).connect(g).connect(master);s.start();return g;}
function chime(notes:number[]){if(!ac)return;notes.forEach((n,i)=>{const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime+i*.22;
  o.frequency.value=n;g.gain.setValueAtTime(.12,t);g.gain.exponentialRampToValueAtTime(.001,t+1.6);o.connect(g).connect(master);o.start(t);o.stop(t+1.6);});}
function audio(){if(ac){ac.resume();return;}ac=new AudioContext();master=ac.createGain();master.gain.value=S.vol;master.connect(ac.destination);
  const waves=noise(420,.12),l=ac.createOscillator(),lg=ac.createGain();l.frequency.value=.13;lg.gain.value=.08;l.connect(lg).connect(waves.gain);l.start();stream=noise(1400,0);}

let paused=true, msgT=0;
const say=(t:string,s=6)=>{$('msg').textContent=t;msgT=s;};
function panel(html:string,btns:[string,()=>void][]=[]){paused=true;document.exitPointerLock?.();const p=$('panel');p.innerHTML=html+'<p></p>';p.hidden=false;
  for(const[t,f] of btns){const b=document.createElement('button');b.textContent=t;b.onclick=f;p.append(b);}}
const play=()=>{audio();$('panel').hidden=true;paused=false;};
const restart=()=>{S={...fresh(),vol:S.vol};vy=0;vx=0;vz=0;level=1;save();play();say('The tide set you down on a quiet shore. Something tall stands inland.',8);};
const confirmRestart=(back:()=>void)=>panel('<h2>Start again?</h2><p>This erases your journal and puzzle progress.</p>',[['Keep my progress',back],['Erase and start again',restart]]);
const help='<p>WASD move, Shift run, Space jump or swim up, E interact, J journal, H hint, Esc pause. Click to look with the mouse, or use the arrow keys.</p>';
const title=()=>panel('<h1>The Drowned Kingdom</h1><p>Chapter one: the Quiet Shore</p>'+help,[...(saved?[['Continue',play] as [string,()=>void]]:[]),['New game',()=>saved?confirmRestart(title):restart()]]);
const pause=()=>panel('<h2>Paused</h2>'+help,[['Resume',play],['Volume: '+Math.round(S.vol*100)+'%',()=>{S.vol=S.vol>=1?0:Math.min(1,S.vol+.2);if(master)master.gain.value=S.vol;save();pause();}],['Restart chapter',()=>confirmRestart(pause)]]);
const journal=()=>panel('<h2>Journal</h2>'+(S.notes.map(n=>'<p>'+n+'</p>').join('')||'<p>Nothing recorded yet.</p>'),[['Close',play]]);
const note=(t:string)=>{if(!S.notes.includes(t)){S.notes.push(t);chime([523,784]);}say(t,9);save();};

// interactables
const wheel=(x:number,z:number)=>{W.block(x,z,.8,.8,2.2,W.ivory);const r=W.mesh(new THREE.TorusGeometry(.7,.11,8,20),W.gold,x,2,z+.55);W.mesh(new THREE.BoxGeometry(.12,1.4,.12),W.gold,0,0,0,r);return r;};
const dialW=wheel(-10,-6), gateW=wheel(-27,-12);
const rubble=W.mesh(new THREE.DodecahedronGeometry(1.1),W.stone,-18,5.6,-16);
const rope=new THREE.Group(); rope.position.set(-18,0,-14.8); W.scene.add(rope);
const hemp=new THREE.MeshStandardMaterial({color:0xe8c070,roughness:1});
const path=new THREE.CatmullRomCurve3([[0,6.75,-.8],[0,6.5,-.45],[0,5.95,0],[0,5.3,.1],[0,1.8,.05]].map(([x,y,z])=>new THREE.Vector3(x,y,z)),false,'centripetal');
for(const s of [0,Math.PI]){const pts=Array.from({length:90},(_,i)=>path.getPointAt(i/89).add(new THREE.Vector3(Math.cos(i*.7+s)*.05,0,Math.sin(i*.7+s)*.05)));
  W.mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),120,.06,6),hemp,0,0,0,rope);}
W.mesh(new THREE.SphereGeometry(.17,12,10),hemp,0,1.8,0,rope);
W.mesh(new THREE.CylinderGeometry(.07,.07,.7,8),W.wood,0,1.55,0,rope).rotation.z=Math.PI/2;
// carved standing stones
const slab=(x:number,y:number,z:number)=>{const s=new THREE.Shape();s.moveTo(-.55,-.7);s.lineTo(.55,-.7);s.lineTo(.48,.5);s.absarc(0,.5,.48,0,Math.PI,false);s.lineTo(-.55,-.7);
  if(y<3)W.boxes.push({x0:x-.55,x1:x+.55,z0:z-.18,z1:z+.18,top:2.7});
  const t=W.mesh(new THREE.ExtrudeGeometry(s,{depth:.22,bevelSize:.05,bevelThickness:.05}),W.stone,x,y,z-.11);
  for(const r of [.12,.25])W.mesh(new THREE.TorusGeometry(r,.025,6,24),W.gold,0,.4,.28,t);
  for(let i=0;i<3;i++)W.mesh(new THREE.BoxGeometry(.6-i*.1,.05,.04),W.wood,0,-.02-i*.18,.28,t);};
slab(5,1.7,9);slab(14,1.7,-4);slab(0,5.9,-16);
const names=['open sea','gardens','cistern'];
const items:[number,number,number,string,()=>void][]=[
 [5,1,9,'read the standing stone',()=>note('Standing stone: “What the spring gives, let the tower’s well keep.”')],
 [14,1,-4,'read the mason’s tablet',()=>note('Mason’s tablet: a carved channel, broken by a stone, a wheel at its head. Water needs a clear road, an open gate and a chosen end.')],
 [-18,1,-14,'haul the rope',()=>{if(!S.rubble){S.rubble=true;chime([130,98]);note('The fallen stone rolled clear of the channel.');}}],
 [-10,1,-5,'turn the diverter wheel',()=>{S.dial=(S.dial+1)%3;chime([220]);say('The wheel now points to the '+names[S.dial]+'.');save();}],
 [-27,1,-11,'turn the sluice wheel',()=>{S.gate=!S.gate;chime([180,240]);say(S.gate?'The sluice gate grinds open.':'The sluice gate drops shut.');save();}],
 [0,5.2,-16,'read the tower inscription',()=>{S.done=true;note('Tower inscription: “We did not flee the water. We closed its gates ourselves, to spare the valley below. Open them gently.”');chime([392,494,587,784]);
   panel('<h2>The shore wakes</h2><p>You reached the tower and found the first answer. The Verdant Quarter lies beyond the cliffs, in a chapter still to be built.</p>',[['Keep exploring',play],['Play again',()=>confirmRestart(play)]]);}]];
const near=()=>items.find(i=>Math.hypot(i[0]-S.x,i[2]-S.z)<2.2&&Math.abs(i[1]-S.y)<1.6);
const flowing=()=>S.rubble&&S.gate&&S.dial===2;

const keys:Record<string,boolean>={}; let yaw=0,pitch=.35,vy=0,level=flowing()?4.5:1,walk=0,was=flowing(),vx=0,vz=0,coyote=0,buffer=0,land=0,camDist=6.5;
addEventListener('keydown',e=>{if(e.code==='Space'||e.code.startsWith('Arrow'))e.preventDefault();keys[e.code]=true;if(e.repeat)return;
  if(e.code==='Escape'||e.code==='KeyP'){if($('panel').hidden)pause();else if(saved||ac)play();return;}
  if(paused)return;
  if(e.code==='Space')buffer=.12;
  if(e.code==='KeyE')near()?.[4]();
  if(e.code==='KeyJ')journal();
  if(e.code==='KeyH')say(!S.rubble?'Hint: something blocks the channel. Look for the rope below it.':!S.gate?'Hint: the channel starts at a wheel by the western cliff.':S.dial!==2?'Hint: the standing stone says where the water should go.':'Hint: climb the outer stairs, then swim to the tower.',9);});
addEventListener('keyup',e=>keys[e.code]=false);
addEventListener('blur',()=>{for(const k in keys)keys[k]=false;});
renderer.domElement.onclick=()=>renderer.domElement.requestPointerLock();
addEventListener('mousemove',e=>{if(document.pointerLockElement){yaw-=e.movementX*.003;pitch=THREE.MathUtils.clamp(pitch+e.movementY*.002,-.1,1.2);}});

const inCistern=(x:number,z:number)=>Math.abs(x-W.C.x)<8&&Math.abs(z-W.C.z)<8;
const blocked=(x:number,z:number)=>Math.abs(x)>30||z>34||W.boxes.some(b=>x>b.x0-.3&&x<b.x1+.3&&z>b.z0-.3&&z<b.z1+.3&&b.top>S.y+.5);
const floor=()=>W.boxes.reduce((h,b)=>b.top<=S.y+.5&&S.x>b.x0-.2&&S.x<b.x1+.2&&S.z>b.z0-.2&&S.z<b.z1+.2?Math.max(h,b.top):h,W.ground(S.x,S.z));

function step(dt:number){
  const k=(a:string,b?:string)=>keys[a]||(b&&keys[b])?1:0;
  yaw+=(k('ArrowLeft')-k('ArrowRight'))*2*dt; pitch=THREE.MathUtils.clamp(pitch+(k('ArrowUp')-k('ArrowDown'))*dt,-.1,1.2);
  const f=k('KeyW')-k('KeyS'), r=k('KeyD')-k('KeyA'), len=Math.hypot(f,r)||1;
  const water=inCistern(S.x,S.z)?level:0, swim=water-S.y>.9&&water-floor()>1.2;
  const speed=swim?3:keys.ShiftLeft||keys.ShiftRight?7:4;
  const go=f||r?speed/len:0, ease=1-Math.exp(-dt*(coyote>0||swim?12:6));
  vx+=((-Math.sin(yaw)*f+Math.cos(yaw)*r)*go-vx)*ease; vz+=((-Math.cos(yaw)*f-Math.sin(yaw)*r)*go-vz)*ease;
  if(!blocked(S.x+vx*dt,S.z))S.x+=vx*dt; else vx=0; if(!blocked(S.x,S.z+vz*dt))S.z+=vz*dt; else vz=0;
  const h=floor(), grounded=!swim&&vy<=0&&S.y-h<(coyote>0?.55:.05); // stays on the ground down stairs
  if(grounded){ if(coyote<=0&&vy<-5)land=1; S.y=h; vy=0; coyote=.12; } else coyote-=dt;
  buffer-=dt; land=Math.max(0,land-dt*4);
  if((keys.Space||buffer>0)&&(coyote>0||(swim&&S.y>water-1.2&&vy<=1))){vy=swim?8.5:7.5;coyote=0;buffer=0;}
  if(swim&&vy<=1)vy+=((water-1-S.y)*8-vy*4)*dt; else if(coyote<=0||vy>0)vy-=20*dt;
  S.y+=vy*dt; if(S.y<h){if(vy<-5)land=1;S.y=h;vy=0;}
  hero.position.set(S.x,S.y,S.z);
  const pace=Math.hypot(vx,vz);
  if(pace>.3){const turn=Math.atan2(vx,vz)-hero.rotation.y; hero.rotation.y+=Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-dt*14));}
  walk+=dt*(swim?3+pace:pace*2.2);
  wanderer.animate({t:performance.now()/1000,walk,speed:pace,air:!swim&&coyote<=0,swim,land});
}
// how far the camera can sit back before something solid is in the way
function clearDistance(t:THREE.Vector3,dir:THREE.Vector3){
  for(let d=.4;d<=6.5;d+=.2){const x=t.x+dir.x*d,y=t.y+dir.y*d,z=t.z+dir.z*d;
    if(W.boxes.some(b=>b.x1-b.x0>.8&&y<(b===W.tower?5.2:b.top)+.2&&x>b.x0-.25&&x<b.x1+.25&&z>b.z0-.25&&z<b.z1+.25))return Math.max(1.2,d-.3);}
  return 6.5;
}
let last=performance.now(), auto=0;
renderer.setAnimationLoop(now=>{const dt=Math.min((now-last)/1000,.05);last=now;
  if(!paused){step(dt);msgT-=dt;if(msgT<0)$('msg').textContent='';if((auto+=dt)>2){auto=0;saved=true;save();}}
  const on=flowing();
  if(on&&!was){chime([262,330,392,523,659]);say('Water runs the old road. The cistern is filling, and the shore is turning green.',10);}was=on;
  level+=THREE.MathUtils.clamp((on?4.5:1)-level,-dt*.7,dt*.7);
  W.tower.top=level>4?5.2:99; // no dry jump onto the tower
  W.pool.visible=level>1.05;W.pool.position.y=level;W.flows.forEach((m,i)=>m.visible=S.gate&&(i<2||(S.rubble&&(i<5||on))));
  W.blooms.visible=on;W.plants[0].color.lerp(new THREE.Color(on?0x2f9a48:0x6f8f3a),dt);W.plants[1].color.lerp(new THREE.Color(on?0x58b947:0x8fa347),dt);
  if(stream)stream.gain.value=on?.07:0;
  dialW.rotation.z=S.dial*2.1;gateW.rotation.z=S.gate?1.6:0;rubble.position.z=S.rubble?-13.4:-16;rubble.position.y=S.rubble?1.8:6; rubble.scale.z=.65;rope.visible=!S.rubble;
  W.backed.visible=S.gate&&!S.rubble; W.endGate.position.y=on?6.4:5.45;
  W.sea.position.y=Math.sin(now/1100)*.06-.05; W.animate(now/1000);
  const t=new THREE.Vector3(S.x,S.y+1.5,S.z), out=new THREE.Vector3(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch));
  const free=clearDistance(t,out); camDist=free<camDist?free:camDist+(free-camDist)*(1-Math.exp(-dt*4));
  cam.position.copy(t).addScaledVector(out,camDist); cam.position.y=Math.max(cam.position.y,1.4); cam.lookAt(t);
  const n=near(),dir=['N','NW','W','SW','S','SE','E','NE'][((Math.round(yaw/(Math.PI/4))%8)+8)%8];
  $('hud').textContent='Facing '+dir;
  if(!paused&&msgT<=0)$('msg').textContent=n?'Press E to '+n[3]:'';
  light(S,floor(),dt);
  post();});
if(blocked(S.x,S.z)){S.x=0;S.y=1;S.z=16;} // an old save inside a newly solid object
title();
document.addEventListener('pointerlockchange',()=>{if(!document.pointerLockElement&&!paused)pause();});
