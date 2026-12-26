import * as THREE from 'three';

export class Effects {
  constructor(scene) {
    this.scene = scene;
    this.items = [];
    this.smokes = [];
    this.craters = [];
  }

  add(obj, life, update) {
    this.scene.add(obj);
    this.items.push({ obj, life, maxLife: life, update });
  }

  explosion(pos, scale = 1, type = 'blast') {
    const isDust = type === 'dust';
    const isSpark = type === 'spark';
    const color = isDust ? 0xa89776 : isSpark ? 0xffcc66 : 0xff8b32;
    const fire = new THREE.Mesh(
      new THREE.SphereGeometry(0.55 * scale, 10, 8),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95, depthWrite: false })
    );
    fire.position.copy(pos);
    this.add(fire, isDust ? 0.55 : 0.42, (o, k) => {
      o.scale.setScalar(1 + k * (isDust ? 3.2 : 2.6));
      o.material.opacity = (1 - k) * 0.9;
    });

    if (!isSpark) {
      const light = new THREE.PointLight(isDust ? 0xc9b48b : 0xffa040, 5 * scale, 16 * scale);
      light.position.copy(pos);
      this.add(light, 0.25, (o, k) => { o.intensity = (1 - k) * 5 * scale; });
    }

    // 烟尘碎片
    const count = isSpark ? 5 : 10;
    for (let i = 0; i < count; i++) {
      const p = new THREE.Mesh(
        new THREE.SphereGeometry((0.16 + Math.random() * 0.2) * scale, 6, 5),
        new THREE.MeshBasicMaterial({ color: isDust ? 0x9b8d73 : 0x4c463f, transparent: true, opacity: 0.65, depthWrite: false })
      );
      p.position.copy(pos);
      const v = new THREE.Vector3(
        (Math.random() - 0.5) * 6 * scale,
        (1.2 + Math.random() * 4) * scale,
        (Math.random() - 0.5) * 6 * scale
      );
      this.add(p, 0.9 + Math.random() * 0.6, (o, k, dt) => {
        o.position.addScaledVector(v, dt);
        v.y -= 2.5 * dt;
        o.material.opacity = (1 - k) * 0.6;
        o.scale.setScalar(1 + k * 1.4);
      });
    }

    if (type === 'blast' && scale > 1.2) {
      const crater = new THREE.Mesh(
        new THREE.CircleGeometry(0.9 * scale, 12),
        new THREE.MeshBasicMaterial({ color: 0x2e2820, transparent: true, opacity: 0.45, depthWrite: false })
      );
      crater.rotation.x = -Math.PI / 2;
      crater.position.set(pos.x, pos.y - 0.05, pos.z);
      this.scene.add(crater);
      this.craters.push(crater);
      if (this.craters.length > 40) {
        const old = this.craters.shift();
        this.scene.remove(old); old.geometry.dispose(); old.material.dispose();
      }
    }
  }

  muzzleFlash(pos, dir) {
    const flash = new THREE.Mesh(
      new THREE.ConeGeometry(0.55, 2.2, 8),
      new THREE.MeshBasicMaterial({ color: 0xffd17a, transparent: true, opacity: 0.95, depthWrite: false })
    );
    flash.position.copy(pos).addScaledVector(dir, 1.0);
    flash.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    this.add(flash, 0.14, (o, k) => {
      o.scale.set(1 + k * 0.5, 1 + k * 1.2, 1 + k * 0.5);
      o.material.opacity = 1 - k;
    });
    this.explosion(pos, 0.7, 'dust');
  }

  smokeScreen(pos) {
    for (let i = 0; i < 12; i++) {
      const s = new THREE.Mesh(
        new THREE.SphereGeometry(2.2 + Math.random() * 1.6, 8, 6),
        new THREE.MeshBasicMaterial({ color: 0x8f918c, transparent: true, opacity: 0.55, depthWrite: false })
      );
      s.position.copy(pos).add(new THREE.Vector3((Math.random() - 0.5) * 8, 1 + Math.random() * 3, (Math.random() - 0.5) * 8));
      const entry = { obj: s, life: 14, maxLife: 14, update: (o, k, dt) => {
        o.position.y += 0.08 * dt;
        o.scale.setScalar(1 + k * 0.8);
        o.material.opacity = 0.55 * (k < 0.75 ? 1 : (1 - k) / 0.25);
      }};
      this.scene.add(s);
      this.items.push(entry);
      this.smokes.push({ pos: s.position.clone(), r: 6.5, life: 14 });
    }
  }

  blocksSight(from, to) {
    const dx = to.x - from.x, dz = to.z - from.z;
    const len2 = dx * dx + dz * dz;
    if (len2 < 0.001) return false;
    for (const s of this.smokes) {
      if (s.life <= 0) continue;
      const t = Math.max(0, Math.min(1, ((s.pos.x - from.x) * dx + (s.pos.z - from.z) * dz) / len2));
      const px = from.x + dx * t, pz = from.z + dz * t;
      if (Math.hypot(px - s.pos.x, pz - s.pos.z) < s.r) return true;
    }
    return false;
  }

  update(dt) {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      it.life -= dt;
      const k = 1 - Math.max(0, it.life) / it.maxLife;
      it.update?.(it.obj, k, dt);
      if (it.life <= 0) {
        this.scene.remove(it.obj);
        if (it.obj.geometry) it.obj.geometry.dispose();
        if (it.obj.material) it.obj.material.dispose();
        this.items.splice(i, 1);
      }
    }
    for (let i = this.smokes.length - 1; i >= 0; i--) {
      this.smokes[i].life -= dt;
      if (this.smokes[i].life <= 0) this.smokes.splice(i, 1);
    }
  }

  dispose() {
    for (const it of this.items) {
      this.scene.remove(it.obj);
      it.obj.geometry?.dispose(); it.obj.material?.dispose();
    }
    for (const c of this.craters) { this.scene.remove(c); c.geometry.dispose(); c.material.dispose(); }
    this.items = []; this.smokes = []; this.craters = [];
  }
}
