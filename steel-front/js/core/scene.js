import * as THREE from 'three';
import { MAP_SIZE } from '../config.js';

const seedRand = (s) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };

export function terrainHeight(x, z, era) {
  const a = era === 'ww2' ? 0.55 : 0.38;
  return (Math.sin(x * 0.031) * Math.cos(z * 0.027) * a
        + Math.sin(x * 0.077 + z * 0.041) * a * 0.32
        + Math.cos(z * 0.11 - x * 0.06) * a * 0.12) - 0.45;
}

export class Battlefield {
  constructor(scene, era) {
    this.scene = scene;
    this.era = era;
    this.obstacles = []; // { x, z, r, h, type, mesh }
    this.group = new THREE.Group();
    this.group.name = 'Battlefield';
    scene.add(this.group);
    this.buildSky();
    this.buildLights();
    this.buildGround();
    this.buildProps();
  }

  buildSky() {
    const ww2 = this.era === 'ww2';
    const skyGeo = new THREE.SphereGeometry(700, 32, 20);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false,
      uniforms: {
        top: { value: new THREE.Color(ww2 ? 0x4a7fb5 : 0x465463) },
        mid: { value: new THREE.Color(ww2 ? 0x9dc3de : 0x8b8b84) },
        bot: { value: new THREE.Color(ww2 ? 0xe4d4b4 : 0xb9a88f) }
      },
      vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `
        uniform vec3 top; uniform vec3 mid; uniform vec3 bot; varying vec3 vP;
        void main(){ float h = normalize(vP).y;
          vec3 c = h > 0.0 ? mix(mid, top, pow(clamp(h,0.0,1.0),0.6))
                          : mix(mid, bot, pow(clamp(-h,0.0,1.0),0.55));
          gl_FragColor = vec4(c, 1.0); }`
    });
    this.group.add(new THREE.Mesh(skyGeo, skyMat));

    this.scene.fog = new THREE.FogExp2(ww2 ? 0xb9c8c9 : 0x9d9382, ww2 ? 0.0034 : 0.0052);

    const sun = new THREE.Mesh(
      new THREE.SphereGeometry(13, 16, 12),
      new THREE.MeshBasicMaterial({ color: ww2 ? 0xfff3d1 : 0xf4dfba, fog: false })
    );
    sun.position.set(-220, 230, -320);
    this.group.add(sun);
  }

  buildLights() {
    const ww2 = this.era === 'ww2';
    const hemi = new THREE.HemisphereLight(ww2 ? 0xcfe4ff : 0xb8c2cb, ww2 ? 0x6a7048 : 0x6b5c46, ww2 ? 0.85 : 0.72);
    this.scene.add(hemi);
    this.hemi = hemi;
    const sun = new THREE.DirectionalLight(ww2 ? 0xfff1d6 : 0xf6e4c8, ww2 ? 2.0 : 1.55);
    sun.position.set(-90, 120, -110);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 10;
    sun.shadow.camera.far = 420;
    const d = 150;
    sun.shadow.camera.left = -d; sun.shadow.camera.right = d;
    sun.shadow.camera.top = d; sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.03;
    this.scene.add(sun);
    this.sun = sun;
  }

  buildGround() {
    const ww2 = this.era === 'ww2';
    const seg = 96;
    const geo = new THREE.PlaneGeometry(MAP_SIZE * 1.6, MAP_SIZE * 1.6, seg, seg);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const colors = [];
    const cGrass = new THREE.Color(ww2 ? 0x67794a : 0x77694a);
    const cDry   = new THREE.Color(ww2 ? 0x8a8252 : 0x9a8358);
    const cDirt  = new THREE.Color(ww2 ? 0x6b5c43 : 0x70604a);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const y = terrainHeight(x, z, this.era);
      pos.setY(i, y);
      const n = Math.sin(x * 0.09 + z * 0.13) * 0.5 + 0.5;
      const c = cGrass.clone().lerp(cDry, n * 0.45);
      if (Math.abs(z) < 7 && Math.abs(x) < MAP_SIZE * 0.48) c.lerp(cDirt, 0.65); // 中央土路
      if (Math.abs(x) < 6 && Math.abs(z) < MAP_SIZE * 0.48) c.lerp(cDirt, 0.45);
      colors.push(c.r, c.g, c.b);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, metalness: 0.02 });
    const ground = new THREE.Mesh(geo, mat);
    ground.receiveShadow = true;
    this.group.add(ground);
    this.ground = ground;

    // 边界围栏/土堤
    const bMat = new THREE.MeshStandardMaterial({ color: ww2 ? 0x55603c : 0x5e5545, roughness: 1 });
    for (const [x, z, w, d] of [
      [0, -MAP_SIZE / 2, MAP_SIZE, 3], [0, MAP_SIZE / 2, MAP_SIZE, 3],
      [-MAP_SIZE / 2, 0, 3, MAP_SIZE], [MAP_SIZE / 2, 0, 3, MAP_SIZE]
    ]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, 3.2, d), bMat);
      m.position.set(x, terrainHeight(x, z, this.era) + 1.3, z);
      m.receiveShadow = true; m.castShadow = true;
      this.group.add(m);
    }
  }

  addBox(x, z, w, h, d, color, type = 'cover', rotY = 0, roughness = 0.9) {
    const y = terrainHeight(x, z, this.era);
    const mat = new THREE.MeshStandardMaterial({ color, roughness, metalness: type === 'metal' ? 0.45 : 0.05 });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y + h / 2, z);
    mesh.rotation.y = rotY;
    mesh.castShadow = true; mesh.receiveShadow = true;
    this.group.add(mesh);
    this.obstacles.push({ x, z, r: Math.max(w, d) * 0.48, h, type, mesh });
    return mesh;
  }

  addCylinder(x, z, r, h, color, type = 'cover') {
    const y = terrainHeight(x, z, this.era);
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(r, r, h, 12),
      new THREE.MeshStandardMaterial({ color, roughness: 0.9 })
    );
    mesh.position.set(x, y + h / 2, z);
    mesh.castShadow = true; mesh.receiveShadow = true;
    this.group.add(mesh);
    this.obstacles.push({ x, z, r, h, type, mesh });
    return mesh;
  }

  addTree(x, z, scale = 1) {
    const y = terrainHeight(x, z, this.era);
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22 * scale, 0.32 * scale, 2.4 * scale, 7),
      new THREE.MeshStandardMaterial({ color: 0x4a3b2c, roughness: 1 })
    );
    trunk.position.y = 1.2 * scale;
    const crown = new THREE.Mesh(
      new THREE.IcosahedronGeometry(2.1 * scale, 1),
      new THREE.MeshStandardMaterial({ color: this.era === 'ww2' ? 0x496632 : 0x5d6441, roughness: 1, flatShading: true })
    );
    crown.position.y = 3.5 * scale;
    crown.scale.set(1, 1.15, 1);
    trunk.castShadow = crown.castShadow = true; crown.receiveShadow = true;
    g.add(trunk, crown); g.position.set(x, y, z);
    this.group.add(g);
    this.obstacles.push({ x, z, r: 0.55 * scale, h: 2.4 * scale, type: 'tree', mesh: g });
  }

  addHouse(x, z, w, d, h, rotY = 0) {
    const ww2 = this.era === 'ww2';
    const y = terrainHeight(x, z, this.era);
    const g = new THREE.Group();
    const wall = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshStandardMaterial({ color: ww2 ? 0xb4a48c : 0x8b8578, roughness: 0.95 })
    );
    wall.position.y = h / 2; wall.castShadow = true; wall.receiveShadow = true;
    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(Math.max(w, d) * 0.78, h * 0.55, 4),
      new THREE.MeshStandardMaterial({ color: ww2 ? 0x7b4637 : 0x52534e, roughness: 0.95 })
    );
    roof.position.y = h + h * 0.27; roof.rotation.y = Math.PI / 4; roof.castShadow = true;
    g.add(wall, roof); g.position.set(x, y, z); g.rotation.y = rotY;
    this.group.add(g);
    this.obstacles.push({ x, z, r: Math.max(w, d) * 0.52, h: h * 1.4, type: 'building', mesh: g });
  }

  buildProps() {
    const rnd = seedRand(this.era === 'ww2' ? 19440606 : 20240509);
    const ww2 = this.era === 'ww2';

    // 双方出生点附近的掩体带（对称布局，保证公平）
    for (const side of [-1, 1]) {
      for (let i = 0; i < 6; i++) {
        const x = -70 + i * 28 + (rnd() - 0.5) * 8;
        const z = side * (72 + (rnd() - 0.5) * 12);
        if (ww2) {
          this.addBox(x, z, 7 + rnd() * 3, 1.5, 1.4, 0x8e8472, 'wall', (rnd() - 0.5) * 0.5);
        } else {
          this.addBox(x, z, 6 + rnd() * 4, 2.0, 1.8, 0x9a8d76, 'sandbag', (rnd() - 0.5) * 0.4);
        }
      }
    }

    // 中央争夺区：村落/检查点
    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI * 2 + rnd() * 0.3;
      const rad = 18 + rnd() * 24;
      const x = Math.cos(ang) * rad, z = Math.sin(ang) * rad;
      if (ww2) {
        if (i % 3 === 0) this.addHouse(x, z, 8 + rnd() * 4, 7 + rnd() * 3, 4.5 + rnd() * 2, rnd() * Math.PI);
        else this.addBox(x, z, 5 + rnd() * 4, 1.6, 1.2, 0x8b816d, 'hedge', rnd() * Math.PI);
      } else {
        if (i % 3 === 0) this.addBox(x, z, 8 + rnd() * 3, 3.2, 6 + rnd() * 2, 0x89867e, 'building', rnd() * Math.PI);
        else this.addBox(x, z, 6 + rnd() * 4, 2.2, 1.6, 0x877d6c, 'barrier', rnd() * Math.PI);
      }
    }

    // 散落掩体、树木、障碍物
    for (let i = 0; i < 48; i++) {
      const x = (rnd() - 0.5) * (MAP_SIZE - 30);
      const z = (rnd() - 0.5) * (MAP_SIZE - 30);
      if (Math.hypot(x, z) < 8) continue; // 留出中心空地
      const t = rnd();
      if (t < 0.42) {
        this.addTree(x, z, 0.8 + rnd() * 0.6);
      } else if (t < 0.72) {
        if (ww2) this.addBox(x, z, 4 + rnd() * 3, 1.3 + rnd(), 1.2, 0x7c705c, 'hedge', rnd() * Math.PI);
        else this.addCylinder(x, z, 1.1 + rnd() * 0.6, 1.4 + rnd(), 0x8f8570, 'sandbag');
      } else if (t < 0.86) {
        this.addBox(x, z, 2.4 + rnd() * 2, 1.1, 2.4 + rnd() * 2, ww2 ? 0x7f6f54 : 0x6f6a5f, 'crate', rnd() * Math.PI);
      } else {
        this.addBox(x, z, 0.9, 1.4, 0.9, ww2 ? 0x6b6a62 : 0x77746d, 'post');
      }
    }

    // 现代专属：雷达塔、油罐、混凝土检查点
    if (!ww2) {
      this.addCylinder(-40, -32, 3.5, 7, 0x8a8375, 'metal');
      this.addCylinder(42, 36, 3.5, 7, 0x8a8375, 'metal');
      this.addBox(0, -52, 14, 1.6, 2.2, 0x8c877d, 'barrier');
      this.addBox(0, 52, 14, 1.6, 2.2, 0x8c877d, 'barrier');
    } else {
      // 二战专属：干草堆与石墙
      for (let i = 0; i < 8; i++) {
        const x = (rnd() - 0.5) * 180, z = (rnd() - 0.5) * 180;
        this.addCylinder(x, z, 1.6, 1.8, 0xb9a05e, 'hay');
      }
    }
  }

  // 线段与障碍物遮挡检测（用于 AI 视线 / 弹道撞墙）
  raycastObstacles(from, to) {
    const dx = to.x - from.x, dz = to.z - from.z;
    const len2 = dx * dx + dz * dz;
    if (len2 < 0.001) return null;
    let best = null, bestT = 1;
    for (const o of this.obstacles) {
      if (o.h < 0.9) continue;
      const t = Math.max(0, Math.min(1, ((o.x - from.x) * dx + (o.z - from.z) * dz) / len2));
      const px = from.x + dx * t, pz = from.z + dz * t;
      if (Math.hypot(px - o.x, pz - o.z) < o.r) {
        const y = from.y + (to.y - from.y) * t;
        const ground = terrainHeight(o.x, o.z, this.era);
        if (y < ground + o.h && t < bestT) {
          bestT = t;
          best = { obstacle: o, point: new THREE.Vector3(px, y, pz), t };
        }
      }
    }
    return best;
  }

  resolveCollision(x, z, radius) {
    let nx = x, nz = z;
    const lim = MAP_SIZE / 2 - radius - 3;
    nx = Math.max(-lim, Math.min(lim, nx));
    nz = Math.max(-lim, Math.min(lim, nz));
    for (const o of this.obstacles) {
      if (o.h < 0.8) continue;
      const dx = nx - o.x, dz = nz - o.z;
      const minD = radius + o.r;
      const d2 = dx * dx + dz * dz;
      if (d2 < minD * minD && d2 > 0.0001) {
        const d = Math.sqrt(d2);
        nx = o.x + dx / d * minD;
        nz = o.z + dz / d * minD;
      }
    }
    return { x: nx, z: nz };
  }

  dispose() {
    this.scene.remove(this.group);
    this.group.traverse(o => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) { if (Array.isArray(o.material)) o.material.forEach(m => m.dispose()); else o.material.dispose(); }
    });
    if (this.sun) this.scene.remove(this.sun);
    if (this.hemi) this.scene.remove(this.hemi);
    this.obstacles = [];
  }
}
