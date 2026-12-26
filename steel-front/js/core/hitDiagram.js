import * as THREE from 'three';
import { createTankVisual, loadModel } from './modelLoader.js';

// 左上角 3D 受击显示图：真实 GLB 坦克模型 + 命中点 3D 高亮 + 弹道入射指示
export class HitDiagram {
  constructor(panelEl) {
    this.el = panelEl;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(38, 280 / 210, 0.1, 120);
    this.spec = null;
    this.visual = null;
    this.marker = null;
    this.orbitYaw = 0.65;
    this.orbitPitch = 0.36;
    this.autoRotate = true;
    this.lastHit = null;
    this.dragging = false;
    this.visible = false;

    const hemi = new THREE.HemisphereLight(0xe8f2ff, 0x4a4438, 1.25);
    const key = new THREE.DirectionalLight(0xfff0d8, 2.1);
    key.position.set(6, 10, 7);
    const rim = new THREE.DirectionalLight(0x7eb8e8, 0.9);
    rim.position.set(-7, 5, -6);
    this.scene.add(hemi, key, rim);

    const grid = new THREE.GridHelper(20, 20, 0x4d5a62, 0x2c343a);
    grid.position.y = -0.01;
    this.scene.add(grid);

    this.bindDrag();
  }

  bindDrag() {
    let last = null;
    this.el.addEventListener('pointerdown', e => {
      this.dragging = true; this.autoRotate = false;
      last = { x: e.clientX, y: e.clientY };
      this.el.setPointerCapture?.(e.pointerId);
    });
    this.el.addEventListener('pointermove', e => {
      if (!this.dragging || !last) return;
      this.orbitYaw -= (e.clientX - last.x) * 0.012;
      this.orbitPitch = Math.max(0.05, Math.min(1.2, this.orbitPitch + (e.clientY - last.y) * 0.008));
      last = { x: e.clientX, y: e.clientY };
    });
    const end = () => { this.dragging = false; };
    this.el.addEventListener('pointerup', end);
    this.el.addEventListener('pointercancel', end);
  }

  async setTank(spec) {
    if (this.spec?.id === spec.id && this.visual) return;
    this.spec = spec;
    if (this.visual) this.scene.remove(this.visual.holder);
    this.visual = null;
    try {
      await loadModel(spec.model);
      // 防止异步期间切换了车型
      if (this.spec?.id !== spec.id) return;
      this.visual = createTankVisual(spec);
      this.visual.holder.rotation.y = this.visual.yawOffset || 0;
      if (this.visual.ring) this.visual.ring.visible = false;
      this.scene.add(this.visual.holder);
      if (this.lastHit) this.placeMarker(this.lastHit);
    } catch (e) { console.warn('[HitDiagram] 模型不可用', spec.model); }
  }

  show(res) {
    this.lastHit = res;
    this.visible = true;
    this.el.classList.add('active');
    this.setTank(res.target.spec).then(() => this.placeMarker(res));
    // 相机自动转向命中侧，便于观察弹着点
    const side = res.localPoint.x > 0 ? 1 : -1;
    const front = res.localPoint.z >= 0 ? 1 : -1;
    this.orbitYaw = Math.atan2(side * 0.8, front * 1.1) + (front > 0 ? 0 : Math.PI);
    this.orbitPitch = 0.32;
    this.autoRotate = true;
  }

  placeMarker(res) {
    if (this.marker) {
      this.scene.remove(this.marker);
      this.marker.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); });
      this.marker = null;
    }
    if (!this.visual) return;
    const p = this.visual.normalizeLocal(res.localPoint);
    const g = new THREE.Group();
    const color = res.outcome === 'ricochet' ? 0xffcf4d : res.outcome === 'critical' ? 0xff2b2b : res.outcome === 'penetration' ? 0xff5a36 : 0x8fd2ff;
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 12, 10),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95 })
    );
    core.position.copy(p);
    const halo = new THREE.Mesh(
      new THREE.RingGeometry(0.24, 0.36, 24),
      new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.85, depthTest: false })
    );
    halo.position.copy(p);
    halo.userData.isHalo = true;
    // 入射弹道指示线
    const dir = res.localPoint.clone().normalize();
    const from = p.clone().add(new THREE.Vector3(dir.x * 1.6, 0.9, dir.z * 1.6));
    const line = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([from, p]),
      new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.85 })
    );
    const tip = new THREE.Mesh(
      new THREE.ConeGeometry(0.11, 0.32, 8),
      new THREE.MeshBasicMaterial({ color })
    );
    tip.position.copy(p).lerp(from, 0.12);
    tip.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p.clone().sub(from).normalize());
    g.add(core, halo, line, tip);
    this.scene.add(g);
    this.marker = g;
    this.markerHalo = halo;
  }

  render(renderer, dt) {
    if (!this.visible || !this.visual) return;
    if (this.autoRotate) this.orbitYaw += dt * 0.16;
    if (this.markerHalo) {
      const s = 1 + Math.sin(performance.now() * 0.006) * 0.22;
      this.markerHalo.scale.setScalar(s);
      this.markerHalo.lookAt(this.camera.position);
    }
    const len = this.spec.length || 8;
    const dist = len * 1.55;
    this.camera.position.set(
      Math.sin(this.orbitYaw) * Math.cos(this.orbitPitch) * dist,
      Math.sin(this.orbitPitch) * dist + len * 0.08,
      Math.cos(this.orbitYaw) * Math.cos(this.orbitPitch) * dist
    );
    this.camera.lookAt(0, len * 0.13, 0);

    const rect = this.el.getBoundingClientRect();
    const canvas = renderer.domElement;
    const cr = canvas.getBoundingClientRect();
    const x = rect.left - cr.left;
    const y = cr.bottom - rect.bottom;
    const w = rect.width, h = rect.height;
    renderer.setScissorTest(true);
    renderer.setViewport(x, y, w, h);
    renderer.setScissor(x, y, w, h);
    renderer.setClearColor(0x141c22, 1);
    renderer.clear(true, true, false);
    renderer.render(this.scene, this.camera);
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, cr.width, cr.height);
  }
}
