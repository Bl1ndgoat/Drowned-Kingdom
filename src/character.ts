import * as THREE from 'three';
import * as W from './world';

export type Pose = { t:number; walk:number; speed:number; air:boolean; swim:boolean; land:number };

export function createWanderer() {
  const hero=new THREE.Group(), body=new THREE.Group(); hero.add(body);
  const std=(c:number)=>new THREE.MeshStandardMaterial({color:c,roughness:.85});
  const tunic=std(0xc4573a), skin=std(0xd69c73), hair=std(0x3b2418), pants=std(0x4a5a63), leather=std(0x6b4326), scarf=std(0x2f8f8a), straw=std(0xd9b56c), dark=std(0x1d140f);
  const part=(g:THREE.BufferGeometry,m:THREE.Material,x:number,y:number,z:number,p:THREE.Object3D=body)=>W.mesh(g,m,x,y,z,p);
  const ball=(r:number)=>new THREE.SphereGeometry(r,16,12), cap=(r:number,l:number)=>new THREE.CapsuleGeometry(r,l,4,10);
  // smooth surface of revolution from [radius,height] points
  const turn=(pts:number[][],mat:THREE.Material,p:THREE.Object3D=body,flat=1)=>{
    const curve=new THREE.SplineCurve(pts.map(([x,y])=>new THREE.Vector2(x,y)));
    const o=part(new THREE.LatheGeometry(curve.getPoints(40).map(v=>new THREE.Vector2(Math.max(0,v.x),v.y)),32),mat,0,0,0,p); o.scale.z=flat; return o;};
  // tapered limb with rounded ends, hanging from its joint
  const bone=(a:number,b:number,len:number,mat:THREE.Material,p:THREE.Object3D)=>turn([[0,-len-b],[b*.8,-len-b*.6],[b,-len],[a,0],[a*.8,a*.6],[0,a]],mat,p);
  // tunic with flared hem, neck, scarf
  turn([[0,.68],[.27,.66],[.24,.8],[.19,.94],[.22,1.1],[.26,1.26],[.2,1.39],[.09,1.45],[0,1.46]],tunic,body,.72);
  turn([[.2,.9],[.215,.93],[.2,.965]],leather,body,.78);
  bone(.07,.075,.12,skin,body).position.y=1.55;
  const wrap=part(new THREE.TorusGeometry(.1,.055,16,32),scarf,0,1.43,.005); wrap.rotation.x=Math.PI/2;
  const tail=part(cap(.045,.22),scarf,.09,1.28,.19); tail.rotation.z=.15; tail.scale.z=.45;
  // head
  const smooth=(r:number,m:THREE.Material,x:number,y:number,z:number,p:THREE.Object3D=body)=>part(new THREE.SphereGeometry(r,32,24),m,x,y,z,p);
  smooth(.18,skin,0,1.67,0).scale.set(.95,1.08,.98);
  smooth(.192,hair,0,1.71,-.03);
  for(const x of [-.062,.062]){smooth(.022,dark,x,1.675,.17);part(cap(.009,.04),hair,x,1.715,.172).rotation.z=Math.PI/2;smooth(.04,skin,x*2.8,1.65,0).scale.x=.5;}
  smooth(.028,skin,0,1.635,.178);
  turn([[0,1.84],[.16,1.83],[.39,1.795],[.4,1.81],[.3,1.83],[.17,1.87],[.1,1.99],[0,2.03]],straw);
  turn([[.172,1.855],[.168,1.885],[.155,1.91]],leather);
  // rounded satchel, straps, bedroll
  const pack=part(cap(.15,.14),leather,0,1.13,-.25); pack.scale.set(1.15,1,.7);
  for(const x of [-.13,.13]){const s=part(new THREE.TorusGeometry(.17,.022,8,32),leather,x,1.21,-.02);s.rotation.y=Math.PI/2;s.scale.set(1.1,1.25,1);}
  part(cap(.082,.3),scarf,0,1.39,-.27).rotation.z=Math.PI/2;
  // jointed limbs
  const knees:THREE.Group[]=[], elbows:THREE.Group[]=[];
  const joint=(x:number,y:number,p:THREE.Object3D)=>{const g=new THREE.Group();g.position.set(x,y,0);p.add(g);return g;};
  const legs=[-.11,.11].map(x=>{const hip=joint(x,.74,body);bone(.11,.08,.34,pants,hip);
    const k=joint(0,-.34,hip);knees.push(k);bone(.08,.065,.26,pants,k);bone(.092,.085,.12,leather,k).position.y=-.2;
    const toe=smooth(.09,leather,0,-.33,.055,k);toe.scale.set(1,.65,1.6);return hip;});
  const arms=[-.27,.27].map(x=>{const s=joint(x,1.31,body);bone(.09,.06,.28,tunic,s);
    const e=joint(0,-.29,s);elbows.push(e);bone(.058,.042,.23,skin,e);
    smooth(.058,skin,0,-.29,0,e).scale.set(.8,1.15,1);smooth(.025,skin,x<0?.045:-.045,-.27,.03,e);return s;});

  function animate({t,walk,speed,air,swim,land}:Pose) {
    const move=Math.min(speed/4,1), run=THREE.MathUtils.clamp((speed-4)/3,0,1);
    const step=Math.sin(walk)*move*(.6+run*.35), breathe=Math.sin(t*1.8);
    body.rotation.x = swim ? .25+move*.75 : move*.05+run*.17;
    body.position.set(0, swim ? move*.5+breathe*.04 : Math.abs(Math.cos(walk))*move*(.04+run*.04)-land*.08, swim ? -move*.6 : 0);
    body.scale.y = 1-land*.12+(1-move)*breathe*.006;
    legs.forEach((l,i)=>{const s=i?step:-step, kick=Math.sin(t*7+i*Math.PI);
      l.rotation.x = swim ? kick*.4 : air ? -.55*i : s-land*.35;
      knees[i].rotation.x = swim ? .3+kick*.2 : air ? .9 : Math.max(0,s)*1.3+land*.7;});
    arms.forEach((a,i)=>{const s=i?-step:step;
      a.rotation.x = swim ? -1.5+Math.sin(walk+i*Math.PI)*1.1*(.3+move*.7) : air ? -.8 : s*.9+(1-move)*breathe*.04;
      a.rotation.z = (i?1:-1)*(air ? .45 : .08+(swim?.35:0));
      elbows[i].rotation.x = swim ? -.4 : -.15-move*.3-run*.8;});
  }
  return { hero, animate };
}
