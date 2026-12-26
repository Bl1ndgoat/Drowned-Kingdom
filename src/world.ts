import * as THREE from 'three';
export type Box = { x0:number; x1:number; z0:number; z1:number; top:number };
export const boxes: Box[] = [];
export const scene = new THREE.Scene();
const mat = (c:number) => new THREE.MeshStandardMaterial({ color:c, roughness:.9, flatShading:true });
export const stone = mat(0xd8bd8a), ivory = mat(0xeee2c4), wood = mat(0x7a5532), gold = mat(0xd9a441);
export function mesh(g:THREE.BufferGeometry, m:THREE.Material, x:number, y:number, z:number, p:THREE.Object3D = scene) {
  const o = new THREE.Mesh(g, m); o.position.set(x,y,z); o.castShadow = o.receiveShadow = true; p.add(o); return o;
}
export function block(x:number,z:number,w:number,d:number,top:number,m=stone,base=0) {
  boxes.push({x0:x-w/2,x1:x+w/2,z0:z-d/2,z1:z+d/2,top});
  return mesh(new THREE.BoxGeometry(w,top-base,d), m, x,(top+base)/2,z);
}
export const ground = (x:number,z:number) => z < 18 ? 1 : Math.max(-5, 1-(z-18)*.3);
export const C = { x:0, z:-16 };  // cistern centre

export const sea = mesh(new THREE.PlaneGeometry(600,600), new THREE.MeshStandardMaterial({color:0x1fb5b0,transparent:true,opacity:.78,roughness:.15,metalness:.2}),0,0,0);
sea.rotation.x = -Math.PI/2; sea.castShadow = false;
export const pool = mesh(new THREE.PlaneGeometry(16,16), sea.material as THREE.Material, C.x,1.02,C.z);
pool.rotation.x = -Math.PI/2; pool.visible = false;
export const flows: THREE.Mesh[] = [];
export const plants: THREE.MeshStandardMaterial[] = [mat(0x6f8f3a), mat(0x8fa347)];
export const blooms = new THREE.Group();
export let tower: Box;

let seed=7; const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
// visual rock shell over an (unchanged) collision box
function rock(o:THREE.Mesh,w:number,h:number,d:number) {
  const g=new THREE.BoxGeometry(w,h,d,4,7,4), p=g.attributes.position, col:number[]=[], c=new THREE.Color();
  const n=(a:number,b:number,e:number)=>{const s=Math.sin(a*12.9+b*78.2+e*37.7)*43758.5;return s-Math.floor(s)-.5;};
  for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    p.setXYZ(i,x+n(x,y,z)*1.8,y+n(y,z,x)*.9,z+n(z,x,y)*1.8);
    if(y>h/2-.1)c.set(0x5d8c3c); else c.set([0xb89568,0xa17f5a,0xc6a677][Math.abs(Math.round(y*.8))%3]);
    col.push(c.r,c.g,c.b);}
  g.setAttribute('color',new THREE.Float32BufferAttribute(col,3)); g.computeVertexNormals(); o.geometry=g;
  o.material=new THREE.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:1});
}
function sky() {
  const m=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,
    vertexShader:'varying vec3 v;void main(){v=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec3 v;
    float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
    float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
    void main(){float y=max(v.y,0.);vec3 c=mix(vec3(.98,.87,.66),vec3(.22,.55,.9),pow(y,.45));
    vec2 p=v.xz/(y+.18)*2.;float d=n(p)*.55+n(p*2.3)*.3+n(p*5.1)*.15;
    c=mix(c,vec3(1.,.97,.92),smoothstep(.52,.75,d)*smoothstep(.02,.2,y));gl_FragColor=vec4(c,1.);}`});
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(400,32,16),m));
}

// painted ripple texture, tiled and scrolled to make water move
function ripples(base:string,rx:number,ry:number){
  const c=document.createElement('canvas'); c.width=c.height=256; const g=c.getContext('2d')!;
  g.fillStyle=base; g.fillRect(0,0,256,256); g.lineCap='round';
  for(let i=0;i<160;i++){const x=(i*97)%256,y=(i*57)%256,l=14+(i*13)%34;
    g.strokeStyle=i%3?'rgba(210,255,250,.45)':'rgba(0,70,110,.35)'; g.lineWidth=1+i%3;
    for(const dx of [-256,0,256]){g.beginPath();g.moveTo(x+dx,y);g.quadraticCurveTo(x+dx+l/2,y+((i%2)?6:-6),x+dx+l,y);g.stroke();}}
  const t=new THREE.CanvasTexture(c); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.repeat.set(rx,ry); t.colorSpace=THREE.SRGBColorSpace; return t;
}
const wet=(map:THREE.Texture,opacity:number)=>new THREE.MeshStandardMaterial({map,transparent:true,opacity,roughness:.08,metalness:.25,emissive:0x06343c,side:THREE.DoubleSide});
const flowTex=ripples('#2aa9bd',2,1), poolTex=ripples('#1b93aa',4,4), seaTex=ripples('#1ea9b0',90,90);
const foam=new THREE.Group();
export let endGate: THREE.Mesh, backed: THREE.Mesh;
export function animate(t:number){
  flowTex.offset.x=-t*.7; poolTex.offset.set(t*.03,t*.05); seaTex.offset.set(t*.01,t*.02);
  const p=pool.geometry.attributes.position;
  for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i); p.setZ(i,Math.sin(x*1.3+t*2)*.05+Math.cos(y*1.7+t*1.6)*.05);}
  p.needsUpdate=true; pool.geometry.computeVertexNormals();
  // the waterfall ends at the pool surface, so none of it shows underwater
  const bottom=(pool.visible?pool.position.y:1)-.06, drop=5.4-bottom, reach=1.1*Math.sqrt(drop/4.4);
  const fg=(flows[5] as THREE.Mesh).geometry as THREE.PlaneGeometry, q=fg.attributes.position, uv=fg.attributes.uv;
  for(let i=0;i<q.count;i++){const s=uv.getX(i), v=uv.getY(i)-.5; q.setXYZ(i,-7.7+s*reach,5.4-s*s*drop,C.z+v*(1.45+s*.3));}
  q.needsUpdate=true; fg.computeVertexNormals(); fg.computeBoundingSphere();
  foam.visible=flows[5]?.visible; foam.position.y=Math.max(pool.visible?pool.position.y:1,1)+.05;
  foam.children.forEach((f,i)=>{const k=(t*.8+i/8)%1; f.position.set(-7.7+reach+Math.cos(i*2.4)*k*.8,Math.sin(k*3.14)*.3,C.z+Math.sin(i*2.4)*k*.9); f.scale.setScalar(1-k*.7);});
}

// draw repeated scenery (fronds, flowers, rubble) as one instanced object per shape
function batch(parent:THREE.Object3D){
  const groups=new Map<string,THREE.Mesh[]>();
  for(const o of parent.children) if(o instanceof THREE.Mesh&&!(o instanceof THREE.InstancedMesh)){
    const key=o.geometry.uuid+(o.material as THREE.Material).uuid; groups.set(key,[...(groups.get(key)||[]),o]);}
  for(const list of groups.values()){ if(list.length<4)continue;
    const inst=new THREE.InstancedMesh(list[0].geometry,list[0].material,list.length);
    inst.castShadow=list[0].castShadow; inst.receiveShadow=true;
    list.forEach((o,i)=>{o.updateMatrix(); inst.setMatrixAt(i,o.matrix); parent.remove(o);}); parent.add(inst); }
}

export function build() {
  sea.material=wet(seaTex,.85); pool.material=wet(poolTex,.78); pool.geometry=new THREE.PlaneGeometry(16,16,40,40);
  sky(); scene.fog = new THREE.Fog(0xf0dfb8,60,200);
  scene.add(new THREE.HemisphereLight(0xd6efff,0xa89a5c,1.6));
  const sun = new THREE.DirectionalLight(0xffd998,2.8); sun.position.set(25,40,20); sun.castShadow = true;
  Object.assign(sun.shadow.camera,{left:-50,right:50,top:50,bottom:-50}); sun.shadow.mapSize.set(2048,2048); scene.add(sun);
  // terrain
  const g = new THREE.PlaneGeometry(90,100,90,100); g.rotateX(-Math.PI/2);
  const p = g.attributes.position, col:number[] = [], c = new THREE.Color();
  for (let i=0;i<p.count;i++) { const x=p.getX(i), z=p.getZ(i); p.setY(i,ground(x,z));
    c.set(z>13?0xeed9a0:0x5f8f3e).offsetHSL(0,0,Math.sin(x*1.7)*Math.cos(z*1.3)*.025); col.push(c.r,c.g,c.b); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col,3)); g.computeVertexNormals();
  mesh(g,new THREE.MeshStandardMaterial({vertexColors:true,roughness:1}),0,0,0);
  // cliffs enclosing the cove
  const cliff=(x:number,z:number,w:number,d:number,h:number)=>{rock(block(x,z,w,d,h),w,h,d);
    const b=boxes[boxes.length-1]; b.x0-=.6; b.x1+=.6; b.z0-=.6; b.z1+=.6;};
  for (let i=-40;i<=40;i+=8) cliff(i,-36,9,6,9+Math.abs(Math.sin(i))*5);
  for (let z=-30;z<=30;z+=8) for (const x of [-34,34]) cliff(x,z,6,9,8+Math.abs(Math.cos(z))*4);
  // cistern walls, stairs and tower
  block(C.x,C.z-8.5,18,1,4.6); block(C.x,C.z+8.5,18,1,4.6); block(C.x-8.5,C.z,1,16,4.6); block(C.x+8.5,C.z,1,16,4.6);
  for (let i=0;i<8;i++) { const top=1.45+i*.45;
    block(C.x-5+i*1.3,C.z+9.6,1.3,1.2,top,ivory);      // outside, up to rim
    block(C.x-5+i*1.3,C.z-7.4,1.3,1.2,top,ivory); }    // inside, way out
  block(C.x,C.z,4,4,5.2,ivory); tower=boxes[boxes.length-1];
  for (const [dx,dz] of [[-1.6,-1.6],[1.6,-1.6],[-1.6,1.6],[1.6,1.6]]) mesh(new THREE.CylinderGeometry(.2,.28,3,8),ivory,C.x+dx,6.7,C.z+dz);
  mesh(new THREE.ConeGeometry(3.2,1.5,4),gold,C.x,9,C.z).rotation.y=Math.PI/4;
  // aqueduct from spring (west) to cistern
  for (let x=-30;x<=-10;x+=5) block(x,C.z,1,1.6,4.8);
  const water=wet(flowTex,.85);
  for (let i=0;i<5;i++) { const x=-28.4+i*4.6; mesh(new THREE.BoxGeometry(4.6,.25,1.95),stone,x,5,C.z);
    for (const s of [-.85,.85]) { mesh(new THREE.BoxGeometry(4.6,.55,.25),stone,x,5.38,C.z+s); mesh(new THREE.BoxGeometry(4.6,.1,.36),ivory,x,5.7,C.z+s); }
    const f=mesh(new THREE.BoxGeometry(4.6,.28,1.45),water,x,5.26,C.z); f.visible=false; f.castShadow=false; flows.push(f); }
  endGate=mesh(new THREE.BoxGeometry(.22,.75,1.5),wood,-7.62,5.45,C.z); // holds the water until diverted
  for(const s of [-.88,.88]) mesh(new THREE.BoxGeometry(.32,1.8,.26),ivory,-7.62,5.9,C.z+s);
  mesh(new THREE.BoxGeometry(.36,.2,2.1),ivory,-7.62,6.9,C.z);
  backed=mesh(new THREE.BoxGeometry(2.7,.28,1.45),water,-20.15,5.26,C.z); backed.visible=false; backed.castShadow=false; // pools behind the rock
  mesh(new THREE.BoxGeometry(1,1.5,2.4),ivory,-31.2,5.5,C.z); // spring house closes the far end
  const sheet=new THREE.PlaneGeometry(1,1,16,6), sp=sheet.attributes.position;
  for(let i=0;i<sp.count;i++){const t=sp.getX(i)+.5, v=sp.getY(i); sp.setXYZ(i,-7.7+t*1.1,5.4-t*t*4.4,C.z+v*(1.45+t*.5));}
  sheet.computeVertexNormals();
  const fall=mesh(sheet,water,0,0,0); fall.visible=false; fall.castShadow=false; flows.push(fall);
  const white=new THREE.MeshStandardMaterial({color:0xffffff,emissive:0x557777,transparent:true,opacity:.7});
  for(let i=0;i<8;i++) mesh(new THREE.SphereGeometry(.2,8,6),white,0,0,0,foam).castShadow=false;
  foam.visible=false; scene.add(foam);
  // ruins: weathered pillars with capitals and fallen pieces
  for (let i=0;i<14;i++) { const x=(i%2?-1:1)*(13+(i*7)%15), z=12-(i*5)%34, h=2+(i%4), m=i%3?stone:ivory;
    if (Math.abs(z-C.z)<=3) continue;
    block(x,z,1.2,1.2,h,m).geometry=new THREE.CylinderGeometry(.5,.62,h,10);
    mesh(new THREE.BoxGeometry(1.4,.25,1.4),m,x,h,z); mesh(new THREE.BoxGeometry(1.5,.3,1.5),m,x,1.15,z);
    mesh(new THREE.DodecahedronGeometry(.45),m,x+1.2,1.25,z+.6); }
  // palms: curved trunks, drooping fronds
  const frond=new THREE.PlaneGeometry(3.2,.9,8,1), fp=frond.attributes.position;
  for(let i=0;i<fp.count;i++){const t=(fp.getX(i)+1.6)/3.2; fp.setXYZ(i,t*3.2,Math.sin(t*2.6)*.8-t*t*.9,fp.getY(i)*Math.sin(Math.PI*(t*.9+.05)));}
  frond.computeVertexNormals(); plants[0].side=plants[1].side=THREE.DoubleSide;
  for (let i=0;i<46;i++) { const x=(rnd()<.5?-1:1)*(11+rnd()*19), z=12-rnd()*40;
    if (Math.abs(z-C.z)<3) continue;
    if ([[14,-4],[-18,-14],[-27,-11]].some(([a,b])=>Math.hypot(a-x,b-z)<2.8)) continue;
    const h=3.5+rnd()*2.5, lx=(rnd()-.5)*2, lz=(rnd()-.5)*2;
    const path=new THREE.QuadraticBezierCurve3(new THREE.Vector3(0,0,0),new THREE.Vector3(0,h*.6,0),new THREE.Vector3(lx,h,lz));
    mesh(new THREE.TubeGeometry(path,8,.2,7),wood,x,1,z);
    boxes.push({x0:x-.25,x1:x+.25,z0:z-.25,z1:z+.25,top:1+h});
    for (let k=0;k<9;k++){ const l=mesh(frond,plants[0],x+lx,1+h,z+lz); l.rotation.set(0,k*.7+rnd()*.3,(k%3)*.18); l.scale.setScalar(.8+rnd()*.4); } }
  // grass: clumps of thin curved blades
  const pos:number[]=[];
  for(let b=0;b<9;b++){const a=b*2.4, r=.04+b*.025, x=Math.cos(a)*r, z=Math.sin(a)*r, h=.25+(b%4)*.09;
    pos.push(x-.035,0,z, x+.035,0,z, x*2.6,h,z*2.6);}
  const tuft=new THREE.BufferGeometry(); tuft.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  tuft.setAttribute('normal',new THREE.Float32BufferAttribute(pos.map((_,i)=>i%3===1?1:0),3));
  const grass=new THREE.InstancedMesh(tuft,plants[1],3500), o=new THREE.Object3D(); let n=0;
  while(n<3500){ o.position.set(rnd()*60-30,1,rnd()*43-30);
    if(Math.abs(o.position.x)<10&&Math.abs(o.position.z-C.z)<11) continue;
    o.rotation.y=rnd()*6.3; o.scale.setScalar(.6+rnd()*.8); o.updateMatrix(); grass.setMatrixAt(n++,o.matrix); }
  grass.receiveShadow=true; scene.add(grass);
  // flowers in natural clumps: stem, five petals, yellow centre
  const shape=new THREE.Shape();
  for(let k=0;k<=60;k++){const a=k/60*Math.PI*2, r=.06+.07*Math.abs(Math.cos(a*2.5)); k?shape.lineTo(Math.cos(a)*r,Math.sin(a)*r):shape.moveTo(r,0);}
  const petal=new THREE.ShapeGeometry(shape); petal.rotateX(-Math.PI/2);
  const heart=new THREE.SphereGeometry(.035,8,6), stem=new THREE.CylinderGeometry(.012,.015,1,5);
  const cols=[0xff6f91,0xfff4e0,0xb57bff].map(c=>new THREE.MeshStandardMaterial({color:c,side:THREE.DoubleSide,roughness:.8}));
  const green=mat(0x3f7f35), yellow=mat(0xffc93c);
  for(let c=0;c<45;){ const cx=rnd()*56-28, cz=rnd()*38-27;
    if(Math.abs(cx)<10.5&&Math.abs(cz-C.z)<11.5) continue;
    for(let k=0;k<7;k++){ const x=cx+(rnd()-.5)*1.6, z=cz+(rnd()-.5)*1.6, h=.25+rnd()*.25;
      mesh(stem,green,x,1+h/2,z,blooms).scale.y=h;
      const head=mesh(petal,cols[c%3],x,1+h,z,blooms); head.rotation.set((rnd()-.5)*.5,rnd()*6,(rnd()-.5)*.5);
      mesh(heart,yellow,x,1.015+h,z,blooms); }
    c++; }
  blooms.traverse(o=>o.castShadow=false);
  blooms.visible=false; scene.add(blooms); batch(scene); batch(blooms);
}
