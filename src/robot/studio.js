// Light and floor. The environment is a small photographic studio rendered once into a PMREM.
import * as THREE from 'three';

export function studioEnvironment(renderer) {
  const s = new THREE.Scene();
  const panel = (w, h, x, y, z, v, tint = 0xffffff) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(tint).multiplyScalar(v), side: THREE.DoubleSide }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  const room = new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec3 p;void main(){float t=smoothstep(-.35,.5,p.y);gl_FragColor=vec4(mix(vec3(.30,.31,.31),vec3(.085,.09,.095),t),1.);}',
  }));
  s.add(room);
  panel(9, 6, 1, 11, 2, 5.2); // overhead softbox
  panel(2.2, 10, 11, 3, 6, 5.5, 0xfffaf2); // key strip
  panel(1.6, 10, -11, 3, 7, 3.4, 0xf0f6ff); // fill strip
  panel(8, 1.4, 0, 4.5, -12, 6.5); // back rim
  panel(1.2, 7, 9, 2, -9, 5);
  const pm = new THREE.PMREMGenerator(renderer);
  const rt = pm.fromScene(s, 0.025, 0.1, 60);
  pm.dispose();
  s.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
  return rt;
}

const radial = (stops) => {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  stops.forEach(([o, col]) => r.addColorStop(o, col));
  g.fillStyle = r;
  g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
};

/** Contact shadows, a light pool for dark sections, and the directional key light. */
export function createStage(scene, { lite }) {
  const key = new THREE.DirectionalLight(0xfffaf3, 2.1);
  key.castShadow = true;
  const ms = lite ? 1024 : 2048;
  key.shadow.mapSize.set(ms, ms);
  Object.assign(key.shadow.camera, { left: -0.85, right: 0.85, top: 0.85, bottom: -0.85, near: 0.5, far: 5 });
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.0025;
  key.shadow.radius = 9;
  scene.add(key, key.target);

  const floor = new THREE.Group();
  scene.add(floor);
  const catcher = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.ShadowMaterial({ opacity: 0.26, color: 0x0d1012 }));
  catcher.rotation.x = -Math.PI / 2;
  catcher.receiveShadow = true;
  floor.add(catcher);

  const flat = (tex, size, blending) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(size[0], size[1]), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, blending: blending || THREE.NormalBlending, toneMapped: false }));
    m.rotation.x = -Math.PI / 2;
    return m;
  };
  const poolTex = radial([[0, 'rgba(214,220,222,.5)'], [0.35, 'rgba(190,198,202,.24)'], [0.7, 'rgba(150,160,165,.06)'], [1, 'rgba(120,130,135,0)']]);
  const pool = flat(poolTex, [2.6, 2.1]);
  pool.position.y = -0.002;
  pool.renderOrder = -2;
  floor.add(pool);

  const aoTex = radial([[0, 'rgba(8,10,12,.62)'], [0.4, 'rgba(8,10,12,.3)'], [1, 'rgba(8,10,12,0)']]);
  const body = flat(aoTex, [0.86, 0.52]);
  body.renderOrder = -1;
  scene.add(body);
  const feet = [0, 1, 2, 3].map(() => {
    const f = flat(aoTex, [0.115, 0.115]);
    scene.add(f);
    return f;
  });
  return {
    key, floor, pool, catcher, body, feet,
    follow(rig, ground, o) {
      const x = rig.p.x, z = rig.p.y, gy = rig.gy || 0;
      key.position.set(x + 0.9, gy + 2.6, z + 1.25);
      key.target.position.set(x, gy + 0.1, z);
      floor.position.set(x, 0, z);
      const lift = Math.max(0, rig.h.x - gy);
      body.position.set(x, gy + 0.0015, z);
      body.rotation.z = rig.yaw;
      body.material.opacity = o.shadow * o.flat * THREE.MathUtils.clamp(1.25 - lift * 2.2, 0.35, 1);
      rig.feet.forEach((f, i) => {
        const g = ground(f.pos.x, f.pos.z);
        const d = f.pos.y - 0.021 - g;
        feet[i].position.set(f.pos.x, g + 0.0022, f.pos.z);
        feet[i].material.opacity = o.shadow * (1 - o.explode) * Math.max(0, 1 - d * 14);
        feet[i].scale.setScalar(1 + d * 5);
      });
      catcher.material.opacity = 0.2 * o.shadow;
      pool.material.opacity = o.pool;
    },
    dispose() {
      [poolTex, aoTex].forEach((t) => t.dispose());
      key.dispose();
      scene.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); [].concat(o.material).forEach((m) => m.dispose()); } });
    },
  };
}
