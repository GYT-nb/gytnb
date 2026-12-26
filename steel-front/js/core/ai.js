import * as THREE from 'three';
import { terrainHeight } from './scene.js';
import { GRAVITY } from '../config.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const wrap = a => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };

const ROLES = ['assault', 'flanker', 'sniper', 'support'];

export class AIController {
  constructor(tank, roleIndex, difficulty = 'veteran') {
    this.tank = tank;
    this.role = ROLES[roleIndex % ROLES.length];
    this.difficulty = difficulty;
    this.think = 0;
    this.target = null;
    this.waypoint = null;
    this.strafeDir = Math.random() < 0.5 ? 1 : -1;
    this.retreatTimer = 0;
    this.aggro = new Map();
    this.errorScale = difficulty === 'veteran' ? 0.25 : 0.5;
  }

  onWasHit(attacker) {
    if (attacker) this.aggro.set(attacker.id, (this.aggro.get(attacker.id) || 0) + 35);
    if (this.tank.hp < this.tank.maxHp * 0.35) this.retreatTimer = 5;
  }

  chooseTarget(tanks, battlefield, effects) {
    const me = this.tank;
    const maxRange = me.spec.era === 'modern' ? 230 : 175;
    let best = null, bestScore = -Infinity;
    for (const t of tanks) {
      if (!t.alive || t.team === me.team) continue;
      const dist = me.pos.distanceTo(t.pos);
      if (dist > maxRange) continue;
      const from = me.pos.clone().add(new THREE.Vector3(0, 1.8, 0));
      const to = t.pos.clone().add(new THREE.Vector3(0, 1.4, 0));
      if (battlefield.raycastObstacles(from, to) || effects.blocksSight(from, to)) continue;

      // 角度：目标正面朝向我 → 难打；目标侧面/背面暴露 → 高价值
      const toMe = Math.atan2(me.pos.x - t.pos.x, me.pos.z - t.pos.z);
      const rel = Math.abs(wrap(toMe - t.group.rotation.y));
      const flankBonus = rel > 0.9 ? 45 : rel > 0.45 ? 20 : 0;
      const lowHpBonus = (1 - t.hp / t.maxHp) * 38;
      const aggroBonus = (this.aggro.get(t.id) || 0) * Math.exp(-dist * 0.004);
      const distScore = Math.max(0, 60 - dist * 0.22);
      const score = distScore + flankBonus + lowHpBonus + aggroBonus + (t.isPlayer ? 8 : 0);
      for (const k of this.aggro.keys()) this.aggro.set(k, (this.aggro.get(k) || 0) * 0.99);
      if (score > bestScore) { bestScore = score; best = t; }
    }
    this.target = best;
    return best;
  }

  selectAmmo(target, dist) {
    const me = this.tank;
    const ammoList = me.spec.gun.ammo;
    if (ammoList.length < 2) return;
    // 依据弹种与距离：HEAT 远距速度慢，优先动能弹；对重甲目标选最高穿深动能弹
    const preferred = me.spec.era === 'modern'
      ? ammoList.findIndex(a => a.type === 'APFSDS')
      : ammoList.findIndex(a => a.type === 'AP' || a.type === 'APHE');
    const heIdx = ammoList.findIndex(a => a.type === 'HE');
    if (target && target.modules.track > 0 && heIdx >= 0 && dist < 90) me.ammoIndex = heIdx;
    else if (preferred >= 0) me.ammoIndex = preferred;
  }

  update(dt, tanks, battlefield, effects, audio, ProjectileClass, onShot, onHit, onProjectile) {
    const me = this.tank;
    const ctrl = { forward: 0, backward: 0, turn: 0, aimYaw: me.getTurretWorldYaw(), aimPitch: 0,
      fire: false, repair: false, extinguish: false, smoke: false };

    if (!me.alive) return ctrl;

    // 损管
    if (me.modules.track > 0) ctrl.repair = true;
    if (me.fireTimer > 0) ctrl.extinguish = true;
    if (me.hp < me.maxHp * 0.48 && me.smokeCooldown <= 0 && this.retreatTimer > 0) {
      ctrl.smoke = true; me.smokeCooldown = 22;
      effects?.smokeScreen(me.pos.clone());
    }
    if (ctrl.repair || ctrl.extinguish) return ctrl;

    this.think -= dt;
    this.retreatTimer = Math.max(0, this.retreatTimer - dt);
    let target = this.target;
    if (this.think <= 0 || !target || !target.alive) {
      target = this.chooseTarget(tanks, battlefield, effects);
      this.think = 0.22 + Math.random() * 0.15;
    }

    if (!target) {
      // 无目标：向地图中心推进，搜索敌人
      const toCenter = Math.atan2(-me.pos.x, -me.pos.z);
      const d = wrap(toCenter - me.group.rotation.y);
      ctrl.turn = clamp(d * 1.6, -1, 1);
      ctrl.forward = 0.55;
      me.aimTurret(me.group.rotation.y + d, 0);
      return ctrl;
    }

    const dist = me.pos.distanceTo(target.pos);
    const ammo = me.ammo;
    this.selectAmmo(target, dist);

    // 射击解算：提前量 + 重力下坠补偿 + 弱点选择
    const flight = dist / ammo.velocity;
    const lead = target.speed * flight * (this.difficulty === 'veteran' ? 0.95 : 0.72);
    const aimPoint = target.pos.clone().add(new THREE.Vector3(
      Math.sin(target.group.rotation.y) * lead,
      target.spec.length * 0.14,
      Math.cos(target.group.rotation.y) * lead
    ));
    // 优先瞄首下/侧面弱点
    const relAngle = Math.abs(wrap(Math.atan2(me.pos.x - target.pos.x, me.pos.z - target.pos.z) - target.group.rotation.y));
    if (relAngle > 0.65) aimPoint.y = target.spec.length * 0.11;
    else aimPoint.y = target.spec.length * 0.10;

    const muzzle = me.getMuzzleWorld();
    const d = aimPoint.clone().sub(muzzle);
    const horiz = Math.hypot(d.x, d.z);
    const yaw = Math.atan2(d.x, d.z);
    const drop = 0.5 * GRAVITY * flight * flight;
    const pitch = clamp(Math.atan2(d.y + drop, horiz), -0.08, 0.20);
    const err = (Math.random() - 0.5) * this.errorScale * (0.012 + dist * 0.00018);
    me.aimTurret(yaw + err, pitch + err * 0.6);

    const aimError = Math.abs(wrap(me.getTurretWorldYaw() - yaw));
    const hasLOS = !battlefield.raycastObstacles(
      me.pos.clone().add(new THREE.Vector3(0, 1.8, 0)),
      target.pos.clone().add(new THREE.Vector3(0, 1.3, 0))
    ) && !effects.blocksSight(me.pos, target.pos);

    if (hasLOS && aimError < 0.035 && dist < (me.spec.era === 'modern' ? 220 : 165) && me.canFire()) {
      const p = me.fire(ProjectileClass, me.scene, effects, null, tanks, onHit);
      if (p) {
        onProjectile?.(p);
        onShot?.(me, target, dist);
        audio?.cannon(me.spec.gun.caliber, dist);
      }
    }

    // 机动战术
    const ideal = this.role === 'sniper' ? 120 : this.role === 'flanker' ? 48 : this.role === 'support' ? 72 : 62;
    const toTarget = Math.atan2(target.pos.x - me.pos.x, target.pos.z - me.pos.z);
    let desiredHeading = toTarget;
    let throttle = 0;

    if (this.retreatTimer > 0 || me.hp < me.maxHp * 0.22) {
      desiredHeading = toTarget + Math.PI;
      throttle = 0.85;
    } else if (dist > ideal + 18) {
      throttle = 0.85;
    } else if (dist < ideal - 18) {
      // 对方倒车能力差时不要硬退，转向侧翼
      const reverseCap = me.spec.speed.reverse;
      if (reverseCap < 8) { desiredHeading = toTarget + this.strafeDir * 1.1; throttle = 0.65; }
      else { ctrl.backward = 0.75; ctrl.turn = clamp(wrap(me.group.rotation.y - toTarget) * 1.2, -1, 1); }
    } else {
      // 侧翼/卡角机动：围绕目标做弧线运动
      const flank = this.role === 'flanker' ? 0.75 : 0.35;
      desiredHeading = toTarget + this.strafeDir * flank;
      throttle = 0.45;
      if (Math.random() < dt * 0.12) this.strafeDir *= -1;
    }

    // 队友分离力 + 障碍规避
    let sepX = 0, sepZ = 0;
    for (const o of tanks) {
      if (o === me || !o.alive) continue;
      const dx = me.pos.x - o.pos.x, dz = me.pos.z - o.pos.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < 196 && d2 > 0.01) { sepX += dx / d2 * 28; sepZ += dz / d2 * 28; }
    }
    const ahead = new THREE.Vector3(
      me.pos.x + Math.sin(me.group.rotation.y) * 14,
      me.pos.y,
      me.pos.z + Math.cos(me.group.rotation.y) * 14
    );
    if (battlefield.raycastObstacles(me.pos.clone().add(new THREE.Vector3(0, 1, 0)), ahead.clone().add(new THREE.Vector3(0, 1, 0)))) {
      desiredHeading += this.strafeDir * 1.05;
      throttle = 0.55;
    }
    desiredHeading += Math.atan2(sepX, sepZ) * 0.25;
    const turnErr = wrap(desiredHeading - me.group.rotation.y);
    ctrl.turn = clamp(turnErr * 1.9, -1, 1);
    if (ctrl.backward === 0) ctrl.forward = throttle * (Math.abs(turnErr) > 1.3 ? 0.25 : 1);

    // 多角度分火：若多名队友已锁定同一目标且距离远，换目标
    if (this.role === 'flanker' && dist > 90 && Math.random() < dt * 0.08) {
      const alt = tanks.find(t => t.alive && t.team !== me.team && t !== target && me.pos.distanceTo(t.pos) < 90);
      if (alt) this.target = alt;
    }

    return ctrl;
  }
}
