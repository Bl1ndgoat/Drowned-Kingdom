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
export const plants: THREE.MeshStandardMaterial[] = [mat(0x8d8a4a), mat(0x8a7c48)];
export const blooms = new THREE.Group();

export function build() {
  scene.background = new THREE.Color(0x8fd0f0); scene.fog = new THREE.Fog(0xbfe3ee,70,220);
  scene.add(new THREE.HemisphereLight(0xcfeaff,0x6b7a3a,1.3));
  const sun = new THREE.DirectionalLight(0xffe2ae,2.4); sun.position.set(25,40,20); sun.castShadow = true;
  Object.assign(sun.shadow.camera,{left:-50,right:50,top:50,bottom:-50}); sun.shadow.mapSize.set(2048,2048); scene.add(sun);
  // terrain
  const g = new THREE.PlaneGeometry(90,100,90,100); g.rotateX(-Math.PI/2);
  const p = g.attributes.position, col:number[] = [], c = new THREE.Color();
  for (let i=0;i<p.count;i++) { const x=p.getX(i), z=p.getZ(i); p.setY(i,ground(x,z));
    c.set(z>13?0xeed9a0:0x5f8f3e).offsetHSL(0,0,Math.sin(x*1.7)*Math.cos(z*1.3)*.025); col.push(c.r,c.g,c.b); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col,3)); g.computeVertexNormals();
  mesh(g,new THREE.MeshStandardMaterial({vertexColors:true,roughness:1}),0,0,0);
  // cliffs enclosing the cove
  for (let i=-40;i<=40;i+=8) block(i,-36,8.5,6,9+Math.abs(Math.sin(i))*5,mat(0x9c8466));
  for (let z=-30;z<=30;z+=8) for (const x of [-34,34]) block(x,z,6,8.5,8+Math.abs(Math.cos(z))*4,mat(0x9c8466));
  // cistern walls, stairs and tower
  block(C.x,C.z-8.5,18,1,4.6); block(C.x,C.z+8.5,18,1,4.6); block(C.x-8.5,C.z,1,16,4.6); block(C.x+8.5,C.z,1,16,4.6);
  for (let i=0;i<8;i++) { const top=1.45+i*.45;
    block(C.x-5+i*1.3,C.z+9.6,1.3,1.2,top,ivory);      // outside, up to rim
    block(C.x-5+i*1.3,C.z-7.4,1.3,1.2,top,ivory); }    // inside, way out
  block(C.x,C.z,4,4,5.2,ivory);
  for (const [dx,dz] of [[-1.6,-1.6],[1.6,-1.6],[-1.6,1.6],[1.6,1.6]]) mesh(new THREE.CylinderGeometry(.2,.28,3,8),ivory,C.x+dx,6.7,C.z+dz);
  mesh(new THREE.ConeGeometry(3.2,1.5,4),gold,C.x,9,C.z).rotation.y=Math.PI/4;
  // aqueduct from spring (west) to cistern
  for (let x=-30;x<=-10;x+=5) block(x,C.z,1,1.6,4.8);
  const water = new THREE.MeshStandardMaterial({color:0x4fe0e0,emissive:0x0c4a50,roughness:.2});
  for (let i=0;i<5;i++) { const x=-28.4+i*4.6; mesh(new THREE.BoxGeometry(4.6,.25,1.9),stone,x,5,C.z);
    const f=mesh(new THREE.BoxGeometry(4.6,.15,1.2),water,x,5.2,C.z); f.visible=false; flows.push(f); }
  const fall=mesh(new THREE.BoxGeometry(.4,4.2,1.2),water,-7.7,3,C.z); fall.visible=false; flows.push(fall);
  // ruins
  for (let i=0;i<14;i++) { const x=(i%2?-1:1)*(13+(i*7)%15), z=12-(i*5)%34;
    if (Math.abs(z-C.z)>3) block(x,z,1.2,1.2,2+(i%4),i%3?stone:ivory); }
  // vegetation
  const leaf=new THREE.ConeGeometry(.45,2.6,5), tuft=new THREE.ConeGeometry(.18,.6,4);
  for (let i=0;i<45;i++) { const x=(i%2?-1:1)*(11+(i*13)%19), z=14-(i*11)%44;
    if (Math.abs(z-C.z)<3) continue;
    mesh(new THREE.CylinderGeometry(.15,.3,4,6),wood,x,3,z);
    for (let k=0;k<7;k++){ const l=mesh(leaf,plants[0],x+Math.cos(k*.9)*1.1,5,z+Math.sin(k*.9)*1.1); l.rotation.set(Math.sin(k*.9)*1.9,0,-Math.cos(k*.9)*1.9); } }
  const grass=new THREE.InstancedMesh(tuft,plants[1],900), m=new THREE.Matrix4();
  for (let i=0;i<900;i++) grass.setMatrixAt(i,m.makeTranslation(Math.sin(i*12.9)*30,1.25,Math.sin(i*78.2)*22-9)); scene.add(grass);
  const petal=new THREE.IcosahedronGeometry(.16), cols=[mat(0xff6f91),mat(0xffd23f),mat(0xb57bff)];
  for (let i=0;i<150;i++) mesh(petal,cols[i%3],Math.sin(i*37.7)*26,1.3,Math.sin(i*11.3)*18-4,blooms);
  blooms.visible=false; scene.add(blooms);
}
