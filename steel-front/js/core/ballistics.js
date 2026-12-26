import * as THREE from 'three';
import { AMMO_TYPES, GRAVITY, PART_KEYS, MODULE_NAMES } from '../config.js';
import { terrainHeight } from './scene.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// 部位法线（坦克本地：+Z 车头，+X 右侧，+Y 上方）
function partNormal(partKey, armor, localPoint, length, width, height) {
  const ang = (armor.angle || 0) * Math.PI / 180;
  switch (partKey) {
    case 'glacis':      return new THREE.Vector3(0, Math.sin(ang), Math.cos(ang)).normalize();
    case 'lower':       return new THREE.Vector3(0, -0.12, 1).normalize();
    case 'side':        return new THREE.Vector3(Math.sign(localPoint.x) || 1, 0.12, 0).normalize();
    case 'rear':        return new THREE.Vector3(0, 0.08, -1).normalize();
    case 'roof':        return new THREE.Vector3(0, 1, 0);
    case 'turretFront': {
      const a = Math.atan2(localPoint.x, Math.max(0.1, localPoint.z));
      return new THREE.Vector3(Math.sin(a) * 0.75, 0.2, Math.cos(a) * 0.75).normalize();
    }
    case 'turretSide':  return new THREE.Vector3(Math.sign(localPoint.x) || 1, 0.1, 0).normalize();
    case 'turretRear':  return new THREE.Vector3(0, 0.1, -1).normalize();
    case 'turretRoof':  return new THREE.Vector3(0, 1, 0);
    case 'mantlet':     return new THREE.Vector3(0, 0.1, 1).normalize();
    case 'track':       return new THREE.Vector3(Math.sign(localPoint.x) || 1, 0.3, 0).normalize();
    default:            return new THREE.Vector3(0, 0, 1);
  }
}

export function identifyPart(local, spec) {
  const L = spec.length * 0.5, W = spec.length * 0.21, H = spec.length * 0.27;
  const nx = local.x / W, ny = local.y / H, nz = local.z / L;
  if (Math.abs(nx) > 0.92 && ny < 0.34) return 'track';
  if (ny < 0.16) return nz > 0.25 ? 'lower' : 'track';
  if (ny > 0.80) return Math.abs(nz) < 0.48 ? 'turretRoof' : 'roof';
  if (Math.abs(nz) < 0.46 && ny > 0.46) {
    if (ny > 0.76) return 'turretRoof';
    if (nz > 0.22) return Math.abs(nx) < 0.26 && ny > 0.56 ? 'mantlet' : 'turretFront';
    if (nz < -0.22) return 'turretRear';
    if (Math.abs(nx) > 0.58) return 'turretSide';
    return 'turretFront';
  }
  if (nz > 0.48) return ny > 0.44 ? 'glacis' : 'lower';
  if (nz < -0.52) return 'rear';
  if (Math.abs(nx) > 0.62) return 'side';
  return ny > 0.66 ? 'roof' : 'glacis';
}

// 计算一次弹丸命中结果（战争雷霆式：部位 / 等效 / 穿深 / 结果 / 模块）
export function resolveHit({ target, ammo, worldPoint, incomingDir, distance }) {
  const spec = target.spec;
  const mod = new THREE.Matrix4().copy(target.group.matrixWorld).invert();
  const local = worldPoint.clone().applyMatrix4(mod);
  const localDir = incomingDir.clone().transformDirection(mod).normalize();

  const partKey = identifyPart(local, spec);
  const armor = spec.armor[partKey] || spec.armor.glacis;
  const typeInfo = AMMO_TYPES[ammo.type] || AMMO_TYPES.AP;

  const normal = partNormal(partKey, armor, local, spec.length, spec.length * 0.21, spec.length * 0.27);
  const dot = Math.abs(localDir.dot(normal));
  const incidence = Math.acos(clamp(dot, 0, 1)) * 180 / Math.PI;
  const nominalAngle = armor.angle || 0;
  const cosNom = Math.max(0.25, Math.cos(nominalAngle * Math.PI / 180));
  const cosInc = Math.max(0.16, Math.cos(incidence * Math.PI / 180));
  const rawFactor = clamp(cosNom / cosInc, 0.85, 2.5);
  // 二战均质钢按余弦定律全额增幅；现代复合/反应装甲对斜射的等效增幅更平缓
  const angleFactor = spec.era === 'modern' ? 1 + (rawFactor - 1) * 0.35 : rawFactor;

  let baseEff;
  if (spec.era === 'modern') {
    baseEff = ammo.type === 'HEAT' ? (armor.heat ?? armor.e) : (armor.ke ?? armor.e);
  } else {
    baseEff = armor.e || armor.t / cosNom;
  }
  const effective = Math.round(baseEff * angleFactor);
  const penRoll = ammo.pen * rnd(0.94, 1.06);
  const ricochet = ammo.type !== 'HEAT' && ammo.type !== 'HE' && incidence > typeInfo.ricochetAngle;
  const penetrated = !ricochet && (ammo.type === 'HE' ? effective < ammo.pen * 2.2 : penRoll > effective);
  const overmatch = Math.max(0, penRoll - effective);

  let outcome = 'nonpen';
  let module = null;
  let damage = 0;
  let resultText = '';
  let statusEffects = [];

  const armorDesc = `${armor.t}mm${armor.angle ? '@' + armor.angle + '°' : ''} · 等效 ${effective}mm`;
  const head = `${spec.short} · ${armor.name}（${armorDesc}）`;

  if (ricochet) {
    outcome = 'ricochet';
    resultText = `${head}：入射角 ${incidence.toFixed(0)}° 过大，${ammo.name} 跳弹！未造成伤害`;
  } else if (!penetrated) {
    outcome = 'nonpen';
    // 非穿透也可能震伤/断履带（HE 或大口径近失）
    if (ammo.type === 'HE' && partKey === 'track') {
      module = 'track'; target.damageModule('track', 1);
      resultText = `${head}：未击穿，但高爆冲击震断了履带！机动丧失`;
      statusEffects.push('履带断裂');
    } else {
      resultText = `${head}：${ammo.name} 穿深 ${ammo.pen}mm < 等效 ${effective}mm，未击穿`;
    }
  } else {
    // 穿透：判定模块
    const ammoRackParts = {
      turretRear: ['turretRear', 'turretSide'],
      hullSide: ['side', 'lower', 'glacis'],
      hullFloor: ['lower', 'side', 'glacis'],
      hullRear: ['rear', 'side']
    }[spec.ammoRack] || ['turretRear'];

    const isAmmoHit = ammoRackParts.includes(partKey) && overmatch > 12 && Math.random() < 0.52;
    if (partKey === 'track') {
      module = 'track';
      damage = ammo.damage * 0.55;
      statusEffects.push('履带断裂');
      resultText = `${head}：击穿！履带/行走机构被摧毁，机动丧失（可长按 F 维修）`;
    } else if (isAmmoHit) {
      module = 'ammo';
      damage = 999;
      outcome = 'critical';
      statusEffects.push('弹药架殉爆');
      resultText = `${head}：击穿！炮弹引爆${spec.ammoRack.startsWith('turret') ? '炮塔' : '车体'}弹药架 → 弹药架殉爆，载具瞬间摧毁！`;
    } else if (partKey === 'turretFront' || partKey === 'mantlet') {
      const r = Math.random();
      if (r < 0.40) {
        module = 'gun'; damage = ammo.damage * 0.55;
        statusEffects.push('主炮受损 / 炮塔卡滞');
        resultText = `${head}：击穿！炮盾/炮耳受损，主炮精度下降，炮塔转动卡滞`;
      } else {
        module = 'crew'; damage = ammo.damage * 0.78 * typeInfo.spall;
        statusEffects.push('炮手/装填手伤亡');
        resultText = `${head}：穿透！破片杀伤炮塔乘员，装填与瞄准效率下降`;
      }
    } else if (partKey === 'turretSide' || partKey === 'turretRear' || partKey === 'turretRoof') {
      const r = Math.random();
      if (r < 0.30 && ammoRackParts.includes(partKey)) {
        module = 'ammo'; damage = 999; outcome = 'critical';
        statusEffects.push('弹药架殉爆');
        resultText = `${head}：穿透炮塔薄弱处 → 弹药架殉爆！`;
      } else {
        module = 'turret'; damage = ammo.damage * 0.72 * typeInfo.spall;
        statusEffects.push('炮塔乘员伤亡');
        resultText = `${head}：穿透！炮塔内部严重破坏，乘员伤亡，火控失效`;
      }
    } else if (partKey === 'roof') {
      module = 'crew'; damage = ammo.damage * 0.85 * typeInfo.spall;
      statusEffects.push('攻顶命中 · 乘员伤亡');
      resultText = `${head}：攻顶穿透！车顶薄甲无法抵抗，驾驶员与乘员遭到杀伤`;
    } else if (partKey === 'glacis' || partKey === 'lower') {
      const r = Math.random();
      if (r < 0.34) {
        module = 'engine'; damage = ammo.damage * 0.68 * typeInfo.spall;
        statusEffects.push('发动机受损 / 起火');
      } else if (r < 0.58) {
        module = 'fuel'; damage = ammo.damage * 0.72 * typeInfo.spall;
        statusEffects.push('燃油箱起火');
      } else {
        module = 'crew'; damage = ammo.damage * 0.75 * typeInfo.spall;
        statusEffects.push('驾驶员伤亡');
      }
      resultText = `${head}：穿透！${statusEffects[0]}，车体结构受损`;
    } else {
      const r = Math.random();
      if (r < 0.42) {
        module = 'engine'; damage = ammo.damage * 0.8 * typeInfo.spall;
        statusEffects.push('发动机损毁 / 起火');
      } else if (r < 0.70) {
        module = 'fuel'; damage = ammo.damage * 0.76 * typeInfo.spall;
        statusEffects.push('燃油箱起火');
      } else {
        module = 'crew'; damage = ammo.damage * 0.7 * typeInfo.spall;
        statusEffects.push('乘员伤亡');
      }
      resultText = `${head}：侧/后甲穿透！${statusEffects[0]}，威胁较大`;
    }
    outcome = 'penetration';
    damage = Math.round(damage);
  }

  return {
    hit: true, target,
    partKey, partName: armor.name,
    nominal: armor.t, angle: armor.angle, effective,
    incidence: Math.round(incidence),
    ammoName: ammo.name, ammoType: ammo.type, pen: ammo.pen,
    outcome, outcomeLabel: outcome === 'critical' ? '弹药架殉爆' : outcome === 'penetration' ? '穿透' : outcome === 'ricochet' ? '跳弹' : '未击穿',
    module, moduleName: module ? MODULE_NAMES[module] : null,
    damage, resultText, statusEffects,
    worldPoint: worldPoint.clone(), localPoint: local,
    distance: Math.round(distance)
  };
}

export class Projectile {
  constructor({ shooter, origin, direction, ammo, speed, scene, effects, onHit }) {
    this.shooter = shooter;
    this.ammo = ammo;
    this.scene = scene;
    this.effects = effects;
    this.onHit = onHit;
    this.pos = origin.clone();
    this.prev = origin.clone();
    this.vel = direction.clone().normalize().multiplyScalar(speed);
    this.life = 5.0;
    this.distance = 0;
    this.alive = true;

    const color = AMMO_TYPES[ammo.type]?.color || 0xffd27a;
    this.mesh = new THREE.Mesh(
      new THREE.SphereGeometry(ammo.type === 'APFSDS' ? 0.065 : 0.09, 6, 5),
      new THREE.MeshBasicMaterial({ color })
    );
    this.mesh.position.copy(origin);
    scene.add(this.mesh);

    this.trail = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([origin.clone(), origin.clone()]),
      new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.75 })
    );
    scene.add(this.trail);
  }

  update(dt, tanks, battlefield) {
    if (!this.alive) return;
    this.prev.copy(this.pos);
    this.vel.y -= GRAVITY * dt;
    this.pos.addScaledVector(this.vel, dt);
    this.distance += this.pos.distanceTo(this.prev);
    this.life -= dt;
    this.mesh.position.copy(this.pos);
    const arr = this.trail.geometry.attributes.position.array;
    arr[0] = this.prev.x; arr[1] = this.prev.y; arr[2] = this.prev.z;
    arr[3] = this.pos.x; arr[4] = this.pos.y; arr[5] = this.pos.z;
    this.trail.geometry.attributes.position.needsUpdate = true;

    const dir = this.vel.clone().normalize();
    const seg = this.pos.clone().sub(this.prev);
    const segLen = seg.length();

    // 1. 地形
    const groundY = terrainHeight(this.pos.x, this.pos.z, battlefield.era);
    if (this.pos.y <= groundY) {
      this.effects?.explosion(new THREE.Vector3(this.pos.x, groundY + 0.1, this.pos.z), 0.8, 'dust');
      this.destroy(); return;
    }

    // 2. 障碍物
    const obs = battlefield.raycastObstacles(this.prev, this.pos);
    if (obs) {
      this.effects?.explosion(obs.point, 0.7, 'spark');
      this.destroy(); return;
    }

    // 3. 坦克（线段-包围盒近似）
    let bestHit = null, bestT = 2;
    for (const t of tanks) {
      if (!t.alive || t === this.shooter) continue;
      const r = t.spec.length * 0.62;
      const center = t.group.position.clone().add(new THREE.Vector3(0, t.spec.length * 0.14, 0));
      // 点到线段最近距离
      const ap = this.prev.clone().sub(center);
      const tpar = clamp(-ap.dot(seg) / Math.max(0.0001, segLen * segLen), 0, 1);
      const closest = this.prev.clone().addScaledVector(seg, tpar);
      if (closest.distanceTo(center) < r && tpar < bestT) {
        bestT = tpar;
        bestHit = { tank: t, point: closest };
      }
    }
    if (bestHit) {
      const res = resolveHit({
        target: bestHit.tank, ammo: this.ammo,
        worldPoint: bestHit.point, incomingDir: dir, distance: this.distance
      });
      this.onHit?.(this.shooter, bestHit.tank, res);
      this.destroy(); return;
    }

    if (this.life <= 0) this.destroy();
  }

  destroy() {
    this.alive = false;
    this.scene.remove(this.mesh);
    this.scene.remove(this.trail);
    this.mesh.geometry.dispose(); this.mesh.material.dispose();
    this.trail.geometry.dispose(); this.trail.material.dispose();
  }
}
