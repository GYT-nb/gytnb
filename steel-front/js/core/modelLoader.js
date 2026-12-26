import * as THREE from 'three';
import { GLTFLoader } from '../../vendor/GLTFLoader.js';
import { MeshoptDecoder } from '../../vendor/meshopt_decoder.module.js';
import { creditForModel } from '../data/credits.js';

const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);
const cache = new Map();
const loading = new Map();

export function loadModel(path) {
  if (cache.has(path)) return Promise.resolve(cache.get(path));
  if (loading.has(path)) return loading.get(path);
  const p = new Promise((resolve, reject) => {
    loader.load(path, gltf => {
      const template = normalize(gltf.scene, path);
      cache.set(path, template);
      loading.delete(path);
      resolve(template);
    }, undefined, err => {
      loading.delete(path);
      console.warn('[ModelLoader] 加载失败', path, err);
      reject(err);
    });
  });
  loading.set(path, p);
  return p;
}

// 统一归一化：车头朝 +Z，底部贴 y=0，长度匹配 spec.length，并解析炮塔/炮管枢轴
function normalize(rawScene, path) {
  // 节点名匹配（二战 animagus 版 / rtcoder 版）
  let turretNode = null, gunNode = null, trackL = null, trackR = null;
  rawScene.traverse(o => {
    const n = o.name || '';
    if (!turretNode && !n.startsWith('GEO-') && (
      /(^|\s|-)turret(\s+traverse)?$/i.test(n) || n === 'turret' || n.includes('Turret traverse')
    )) turretNode = o;
    if (!gunNode && !n.startsWith('GEO-') && (/\brecoil\b/i.test(n) || n === 'barrel' || n === 'mantlet')) gunNode = o;
    if (/\b(tread L|left_track|track L)\b/i.test(n)) trackL = o;
    if (/\b(tread R|right_track|track R)\b/i.test(n)) trackR = o;
  });

  // 先测量未旋转时的包围盒，决定是否需要 90° 旋转使车长沿 Z
  rawScene.updateMatrixWorld(true);
  const pre = new THREE.Box3().setFromObject(rawScene);
  const preSize = pre.getSize(new THREE.Vector3());

  const outer = new THREE.Group();
  outer.name = 'TankNormalized';
  const rot = new THREE.Group();
  rot.name = 'TankOrientation';
  // 若 X 明显长于 Z，绕 Y 转 90° 使长度沿 Z
  if (preSize.x > preSize.z * 1.12) rot.rotation.y = Math.PI / 2;
  rot.add(rawScene);
  outer.add(rot);

  // 旋转后重测，居中 + 缩放由调用方依据 spec.length 完成
  outer.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(outer);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const length = Math.max(size.x, size.z);

  // 包装炮塔枢轴（绕炮塔自身中心旋转）
  let turretPivot = null;
  if (turretNode) {
    rawScene.updateMatrixWorld(true);
    const tb = new THREE.Box3().setFromObject(turretNode);
    const tc = tb.getCenter(new THREE.Vector3());
    const parent = turretNode.parent;
    turretPivot = new THREE.Group();
    turretPivot.name = '__turretPivot';
    turretPivot.position.copy(tc);
    parent.add(turretPivot);
    turretPivot.updateMatrixWorld(true);
    turretPivot.attach(turretNode); // 保持炮塔节点世界变换不变，旋转枢轴位于炮塔中心
  }

  outer.userData = {
    rawLength: length,
    rawHeight: size.y,
    center: center.clone(),
    hasTurret: !!turretNode,
    hasGun: !!gunNode,
    credit: creditForModel(path)
  };
  return outer;
}

export function createTankVisual(spec) {
  const template = cache.get(spec.model);
  if (!template) return null;
  const root = template.clone(true);
  const ud = template.userData;
  const baseLen = ud.rawLength || 1;
  const s = spec.length / baseLen;
  root.scale.setScalar(s);

  // 归一化位置：使中心在 XZ 原点，底面 y=0
  const c = ud.center.clone().multiplyScalar(s);
  root.position.set(-c.x, - (ud.center.y - ud.rawHeight / 2) * s, -c.z);

  const holder = new THREE.Group();
  holder.name = `TankVisual_${spec.id}`;
  holder.add(root);

  // 炮塔节点位于 root 内部，缩放已生效
  let turretPivot = null;
  root.traverse(o => { if (o.name === '__turretPivot') turretPivot = o; });

  // 队标色环（便于识别队友/敌人，同时不影响真实模型涂装）
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(spec.length * 0.42, spec.length * 0.46, 32),
    new THREE.MeshBasicMaterial({ color: 0x66ccff, side: THREE.DoubleSide, transparent: true, opacity: 0.65, depthWrite: false })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.045;
  holder.add(ring);

  // 命中部位高亮材质覆盖（受击时短暂闪红）
  const meshes = [];
  root.traverse(o => { if (o.isMesh) meshes.push(o); });

  const yawOffset = spec.yawOffset || 0;
  return {
    holder, root, turretPivot, ring, meshes, yawOffset,
    muzzleOffset: new THREE.Vector3(0, spec.length * 0.19, spec.length * 0.55),
    credit: ud.credit,
    // 把命中点从坦克本地坐标映射到归一化模型坐标（用于左上角 3D 受击图）
    normalizeLocal(v) {
      const p = v.clone().multiplyScalar(s).add(root.position);
      if (yawOffset) p.applyAxisAngle(new THREE.Vector3(0, 1, 0), yawOffset);
      return p;
    }
  };
}

export function setTeamRing(visual, color) {
  if (visual?.ring) visual.ring.material.color.setHex(color);
}

export function preloadModels(paths, onProgress) {
  let done = 0;
  return Promise.all(paths.map(p => loadModel(p).then(v => {
    done++;
    onProgress?.(done, paths.length, p);
    return v;
  }).catch(() => null)));
}
