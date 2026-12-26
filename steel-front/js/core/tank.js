import * as THREE from 'three';
import { terrainHeight } from './scene.js';
import { createTankVisual, setTeamRing } from './modelLoader.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const KMH = 1 / 3.6;

export class Tank {
  constructor({ spec, team, isPlayer, scene, id, visual }) {
    this.id = id;
    this.spec = spec;
    this.team = team;
    this.isPlayer = isPlayer;
    this.scene = scene;
    this.alive = true;
    this.hp = spec.hp;
    this.maxHp = spec.hp;
    this.modules = { track: 0, engine: 0, gun: 0, turret: 0, fuel: 0, ammo: 0, crew: 0 };
    this.ammoIndex = 0;
    this.reload = 0;
    this.repair = 0;
    this.extinguish = 0;
    this.fireTimer = 0; // 车内起火
    this.smokeCooldown = 0;
    this.speed = 0;
    this.turretYaw = 0;      // 相对车体 (rad)
    this.turretPitch = 0;    // 仰角 (rad)
    this.desiredTurretYaw = 0;
    this.desiredTurretPitch = 0;
    this.hitFlash = 0;
    this.lastHit = null;
    this.kills = 0;
    this.damageDealt = 0;
    this.shots = 0;
    this.hits = 0;
    this.penetrations = 0;
    this.spawnProtection = 2.0;

    this.group = new THREE.Group();
    this.group.name = `Tank_${spec.id}_${id}`;
    this.visual = visual || createTankVisual(spec);
    if (this.visual) {
      this.group.add(this.visual.holder);
      // 朝向修正：视觉内部旋转
      this.visual.holder.rotation.y = this.visual.yawOffset || 0;
      setTeamRing(this.visual, team === 'a' ? 0x5dd87c : 0xff6b5b);
    }
    scene.add(this.group);
  }

  get ammo() { return this.spec.gun.ammo[this.ammoIndex] || this.spec.gun.ammo[0]; }
  get pos() { return this.group.position; }

  setPosition(x, z, battlefield) {
    this.group.position.set(x, terrainHeight(x, z, battlefield.era), z);
    this.group.updateMatrixWorld(true);
  }

  setHeading(yaw) { this.group.rotation.y = yaw; }

  // 世界坐标的炮塔朝向（车体朝向 + 相对炮塔角）
  getTurretWorldYaw() { return this.group.rotation.y + this.turretYaw; }

  aimTurret(worldYaw, pitch = 0) {
    let d = worldYaw - this.group.rotation.y;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    this.desiredTurretYaw = d;
    this.desiredTurretPitch = clamp(pitch, -0.10, 0.22);
  }

  getMuzzleWorld() {
    const yaw = this.getTurretWorldYaw();
    const dist = this.spec.length * 0.50;
    const h = this.spec.length * 0.20;
    return new THREE.Vector3(
      this.pos.x + Math.sin(yaw) * dist,
      this.pos.y + h + Math.sin(this.turretPitch) * dist,
      this.pos.z + Math.cos(yaw) * dist
    );
  }

  getAimDirection() {
    const yaw = this.getTurretWorldYaw();
    const p = this.turretPitch;
    return new THREE.Vector3(Math.sin(yaw) * Math.cos(p), Math.sin(p), Math.cos(yaw) * Math.cos(p)).normalize();
  }

  damageModule(name, level = 1) {
    this.modules[name] = Math.max(this.modules[name] || 0, level);
    if (name === 'track') this.speed = 0;
  }

  applyHit(res, effects, audio) {
    if (!this.alive) return;
    this.lastHit = res;
    this.hitFlash = 0.45;
    if (res.module && res.module !== 'ammo') this.damageModule(res.module, 1);
    if (res.damage > 0) {
      this.hp = Math.max(0, this.hp - res.damage);
      if (res.module === 'fuel' || (res.module === 'engine' && Math.random() < 0.45)) this.fireTimer = Math.max(this.fireTimer, 12);
    }
    if (res.outcome === 'critical' || this.hp <= 0) {
      this.destroy(effects, audio);
    } else if (res.outcome === 'penetration') {
      effects?.explosion(res.worldPoint, 1.1, 'blast');
    } else if (res.outcome === 'ricochet') {
      effects?.explosion(res.worldPoint, 0.6, 'spark');
    } else {
      effects?.explosion(res.worldPoint, 0.45, 'spark');
    }
  }

  destroy(effects, audio) {
    if (!this.alive) return;
    this.alive = false;
    this.hp = 0;
    effects?.explosion(this.pos.clone().add(new THREE.Vector3(0, 1.4, 0)), 3.4, 'blast');
    audio?.ammoDetonation(0);
    if (this.visual) {
      this.visual.meshes.forEach(m => {
        if (m.material) {
          m.material = m.material.clone();
          m.material.color?.multiplyScalar(0.28);
          m.material.roughness = 1;
        }
      });
      this.group.rotation.z = (Math.random() - 0.5) * 0.16;
      this.group.position.y -= 0.18;
      if (this.visual.ring) this.visual.ring.visible = false;
    }
  }

  canFire() {
    return this.alive && this.reload <= 0 && this.modules.gun < 2;
  }

  fire(ProjectileClass, scene, effects, audio, allTanks, onHit) {
    if (!this.canFire()) return false;
    this.reload = this.spec.gun.reload * (this.modules.crew > 0 ? 1.45 : 1.0);
    this.shots++;
    const ammo = this.ammo;
    const origin = this.getMuzzleWorld();
    const dir = this.getAimDirection();
    const dispersion = (this.modules.gun > 0 ? 0.018 : 0.0045) * (this.speed > 3 ? 1.4 : 1);
    dir.x += (Math.random() - 0.5) * dispersion;
    dir.y += (Math.random() - 0.5) * dispersion;
    dir.z += (Math.random() - 0.5) * dispersion;
    dir.normalize();

    const p = new ProjectileClass({
      shooter: this, origin, direction: dir, ammo,
      speed: ammo.velocity, scene, effects, onHit
    });
    effects?.muzzleFlash(origin, dir);
    audio?.cannon(this.spec.gun.caliber, 0);
    return p;
  }

  update(dt, ctrl, battlefield, effects, audio) {
    this.spawnProtection = Math.max(0, this.spawnProtection - dt);
    this.reload = Math.max(0, this.reload - dt);
    this.smokeCooldown = Math.max(0, this.smokeCooldown - dt);
    this.hitFlash = Math.max(0, this.hitFlash - dt);
    this.fireTimer = Math.max(0, this.fireTimer - dt * (this.extinguish > 0 ? 6 : 0.35));
    if (this.fireTimer > 0 && Math.random() < dt * 2.5) {
      effects?.explosion(this.pos.clone().add(new THREE.Vector3(0, 1.5, 0)), 0.5, 'dust');
    }
    if (this.fireTimer > 0) this.hp = Math.max(0, this.hp - dt * 2.2);

    if (!this.alive) return;

    // 维修 / 灭火
    if (ctrl.repair && this.modules.track > 0) {
      this.repair += dt;
      if (this.repair >= 4.5) {
        this.repair = 0;
        this.modules.track = 0;
        this.hp = Math.min(this.maxHp, this.hp + 12);
        audio?.uiBeep(880);
      }
    } else this.repair = 0;
    this.extinguish = ctrl.extinguish ? 1 : 0;

    // 车体纵向运动
    const fwdMax = (this.spec.speed.forward / 3.6) * (this.modules.engine > 0 ? 0.55 : 1);
    const revMax = (this.spec.speed.reverse / 3.6) * (this.modules.engine > 0 ? 0.6 : 1);
    let target = 0;
    if (ctrl.forward > 0) target = fwdMax * ctrl.forward;
    else if (ctrl.backward > 0) target = -revMax * ctrl.backward;
    if (this.modules.track > 0) target = 0;
    const accel = this.spec.accel * (this.modules.engine > 0 ? 0.5 : 1);
    const diff = target - this.speed;
    this.speed += clamp(diff, -accel * dt * 2.2, accel * dt);
    if (Math.abs(this.speed) < 0.03 && target === 0) this.speed = 0;

    // 转向（履带差速：倒车时反向）
    const turn = (ctrl.turn || 0) * this.spec.turnRate * (this.modules.track > 0 ? 0.35 : 1);
    const moveFactor = 0.35 + Math.min(1, Math.abs(this.speed) / 6) * 0.65;
    this.group.rotation.y += turn * moveFactor * dt * (this.speed < -0.2 ? -1 : 1);

    const nx = this.pos.x + Math.sin(this.group.rotation.y) * this.speed * dt;
    const nz = this.pos.z + Math.cos(this.group.rotation.y) * this.speed * dt;
    const resolved = battlefield.resolveCollision(nx, nz, this.spec.length * 0.36);
    this.pos.x = resolved.x;
    this.pos.z = resolved.z;
    this.pos.y = terrainHeight(this.pos.x, this.pos.z, battlefield.era);

    // 炮塔转动
    const rate = this.spec.gun.aimSpeed * (this.modules.turret > 0 ? 0.3 : 1) * 0.75;
    let d = this.desiredTurretYaw - this.turretYaw;
    this.turretYaw += clamp(d, -rate * dt, rate * dt);
    this.turretPitch += clamp(this.desiredTurretPitch - this.turretPitch, -0.35 * dt, 0.35 * dt);

    if (this.visual?.turretPivot) {
      this.visual.turretPivot.rotation.y = this.turretYaw;
    }
    if (this.visual) {
      this.visual.holder.position.y = Math.sin(performance.now() * 0.005 + this.id) * 0.006 * Math.min(1, Math.abs(this.speed));
    }
    this.group.updateMatrixWorld(true);
  }
}
