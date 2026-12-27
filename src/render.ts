import * as THREE from 'three';
import * as W from './world';

// Stage 1: image-based sky lighting, soft shadows that follow the player, sharper output.
export function enhance(renderer: THREE.WebGLRenderer, scene: THREE.Scene) {
  let ratio = Math.min(devicePixelRatio, 1.5);
  renderer.setPixelRatio(ratio);
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMappingExposure = .92;

  const sun = scene.children.find(o => o instanceof THREE.DirectionalLight) as THREE.DirectionalLight;
  const hemi = scene.children.find(o => o instanceof THREE.HemisphereLight) as THREE.HemisphereLight;
  const sky = scene.children.find(o => o instanceof THREE.Mesh && o.material instanceof THREE.ShaderMaterial) as THREE.Mesh;

  // light the world from its own sky, with warm bounce from the ground
  const env = new THREE.Scene();
  env.add(sky.clone());
  const ground = new THREE.Mesh(new THREE.CircleGeometry(300, 32), new THREE.MeshBasicMaterial({ color: 0x8a7a48 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -3; env.add(ground);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(env, .02, .1, 1000).texture;
  scene.environmentIntensity = .4;
  pmrem.dispose();

  hemi.color.set(0xbfe0ff); hemi.groundColor.set(0xa8a078); hemi.intensity = .75;
  sun.color.set(0xffe9c4); sun.intensity = 3.1;
  scene.fog = new THREE.Fog(0xc4d8d8, 70, 230);

  // a tighter shadow area gives much finer detail; it travels with the player
  const HALF = 34, offset = new THREE.Vector3(28, 36, 18);
  Object.assign(sun.shadow.camera, { left: -HALF, right: HALF, top: HALF, bottom: -HALF, near: 1, far: 140 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -.0003; sun.shadow.normalBias = .035; sun.shadow.radius = 3;
  scene.add(sun.target);
  const dir = offset.clone().normalize();
  const right = new THREE.Vector3(0, 1, 0).cross(dir).normalize(), up = dir.clone().cross(right);

  // soft contact shadow that keeps the wanderer grounded
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d')!, fade = g.createRadialGradient(32, 32, 4, 32, 32, 32);
  fade.addColorStop(0, 'rgba(0,0,0,.55)'); fade.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = fade; g.fillRect(0, 0, 64, 64);
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.2),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
  blob.rotation.x = -Math.PI / 2; scene.add(blob);

  let frames = 0, time = 0;
  return (pos: { x: number; y: number; z: number }, floor: number, dt: number) => {
    const texel = HALF * 2 / sun.shadow.mapSize.x, p = new THREE.Vector3(pos.x, pos.y, pos.z);
    // snap to whole shadow pixels so edges do not crawl while walking
    for (const axis of [right, up]) { const d = p.dot(axis); p.addScaledVector(axis, Math.round(d / texel) * texel - d); }
    sun.target.position.copy(p); sun.position.copy(p).addScaledVector(dir, 60);
    blob.position.set(pos.x, floor + .03, pos.z);
    // no contact shadow on a bed that is under water
    const inPool = Math.abs(pos.x - W.C.x) < 8 && Math.abs(pos.z - W.C.z) < 8 && W.pool.visible && W.pool.position.y > floor + .1;
    blob.visible = floor > -.02 && !inPool;
    (blob.material as THREE.MeshBasicMaterial).opacity = THREE.MathUtils.clamp(1 - (pos.y - floor) / 2, 0, 1);

    // if the first seconds run slowly, lower the cost once
    if (frames < 240) {
      time += dt;
      if (++frames === 240 && time / frames > .025) {
        ratio = 1; renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight);
        sun.shadow.mapSize.set(1024, 1024); sun.shadow.map?.dispose(); sun.shadow.map = null;
      }
    }
  };
}
