import * as THREE from 'three';
import { SERVERS, TEAM_SIZE, MAP_SIZE } from '../config.js';
import { Battlefield, terrainHeight } from './scene.js';
import { Effects } from './effects.js';
import { Tank } from './tank.js';
import { Projectile } from './ballistics.js';
import { AIController } from './ai.js';
import { preloadModels, createTankVisual, loadModel } from './modelLoader.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class ServerManager {
  constructor({ renderer, scene, camera, ui, sound, input, hitDiagram }) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    this.ui = ui;
    this.sound = sound;
    this.input = input;
    this.hitDiagram = hitDiagram;

    this.serverId = 'ww2';
    this.selectedTank = 't34_85';
    this.battlefield = null;
    this.effects = null;
    this.tanks = [];
    this.ais = [];
    this.projectiles = [];
    this.scores = { a: 0, b: 0 };
    this.inBattle = false;
    this.ended = false;
    this.endTimer = 0;
    this.camPos = new THREE.Vector3();
    this.camLook = new THREE.Vector3();
    this.camInit = false;

    // 车库/菜单 3D 预览
    this.previewScene = new THREE.Scene();
    this.previewCam = new THREE.PerspectiveCamera(35, 2, 0.1, 100);
    const h = new THREE.HemisphereLight(0xe8f0ff, 0x555044, 1.3);
    const d = new THREE.DirectionalLight(0xfff0d6, 2.0);
    d.position.set(5, 9, 6);
    this.previewScene.add(h, d);
    const grid = new THREE.GridHelper(20, 20, 0x66727a, 0x384248);
    this.previewScene.add(grid);
    this.previewVisual = null;
    this.previewSpec = null;
    this.previewAngle = 0.6;
  }

  setServer(id) {
    if (!SERVERS[id]) return;
    const changed = this.serverId !== id;
    this.serverId = id;
    this.selectedTank = SERVERS[id].tanks[0].id;
    this.teardownBattle();
    if (changed) {
      this.ui.toast(`已切换至 ${SERVERS[id].name} · ${SERVERS[id].mapName}`, 2800, 'srv');
      this.sound.uiBeep(760);
    }
  }

  teardownBattle() {
    this.inBattle = false;
    this.ended = false;
    for (const p of this.projectiles) p.destroy();
    this.projectiles = [];
    for (const t of this.tanks) this.scene.remove(t.group);
    this.tanks = [];
    this.ais = [];
    this.effects?.dispose();
    this.effects = null;
    this.battlefield?.dispose();
    this.battlefield = null;
    this.camInit = false;
    this.ui.clearLogs();
    this.hitDiagram.visible = false;
    this.hitDiagram.el.classList.remove('active');
  }

  async selectGarageTank(id) {
    const s = SERVERS[this.serverId];
    const spec = s.tanks.find(t => t.id === id);
    if (!spec) return;
    this.selectedTank = id;
    try {
      await loadModel(spec.model);
      if (this.selectedTank !== id) return;
      if (this.previewVisual) this.previewScene.remove(this.previewVisual.holder);
      this.previewVisual = createTankVisual(spec);
      if (this.previewVisual.ring) this.previewVisual.ring.visible = false;
      this.previewVisual.holder.rotation.y = this.previewVisual.yawOffset || 0;
      this.previewScene.add(this.previewVisual.holder);
      this.previewSpec = spec;
    } catch (e) { console.warn('[Preview]', e); }
  }

  // 编队：玩家 + 3 AI 队友 vs 4 AI 敌人
  buildRoster() {
    const s = SERVERS[this.serverId];
    const all = s.tanks;
    const playerSpec = all.find(t => t.id === this.selectedTank) || all[0];
    const playerTeam = playerSpec.team; // ww2: allies/axis; modern: blue/red
    const otherTeam = playerTeam === 'a' || playerTeam === 'allies' || playerTeam === 'blue' ? 'b' : 'a';

    const inTeam = t => {
      if (this.serverId === 'ww2') return t.team === playerTeam;
      return t.team === playerTeam;
    };
    const allies = all.filter(inTeam);
    const enemies = all.filter(t => !inTeam(t));
    const allyPool = allies.length ? allies : all;
    const enemyPool = enemies.length ? enemies : all.filter(t => t !== playerSpec);

    const roster = [];
    roster.push({ spec: playerSpec, team: 'a', isPlayer: true });
    for (let i = 0; i < TEAM_SIZE - 1; i++) {
      roster.push({ spec: allyPool[(i + 1) % allyPool.length], team: 'a', isPlayer: false });
    }
    for (let i = 0; i < TEAM_SIZE; i++) {
      roster.push({ spec: enemyPool[i % enemyPool.length], team: 'b', isPlayer: false });
    }
    return roster;
  }

  async startBattle() {
    const s = SERVERS[this.serverId];
    const roster = this.buildRoster();
    this.ui.toast(`正在载入 ${s.name} · ${roster.length} 辆真实 3D 坦克…`, 2600);
    const paths = [...new Set(roster.map(r => r.spec.model))];
    await preloadModels(paths);

    this.teardownBattle();
    this.battlefield = new Battlefield(this.scene, this.serverId);
    this.effects = new Effects(this.scene);
    this.scores = { a: 0, b: 0 };

    roster.forEach((r, i) => {
      const isA = r.team === 'a';
      const indexInTeam = isA ? i : i - TEAM_SIZE;
      const side = isA ? -1 : 1; // A 队出生在 -Z，B 队在 +Z
      const x = (indexInTeam - (TEAM_SIZE - 1) / 2) * 26 + (Math.random() - 0.5) * 4;
      const z = side * (MAP_SIZE * 0.36);
      const tank = new Tank({
        spec: r.spec, team: r.team, isPlayer: r.isPlayer,
        scene: this.scene, id: i + 1
      });
      tank.setPosition(x, z, this.battlefield);
      tank.setHeading(isA ? 0 : Math.PI);
      tank.aimTurret(isA ? 0 : Math.PI, 0);
      this.tanks.push(tank);
      if (!r.isPlayer) this.ais.push(new AIController(tank, i, 'veteran'));
    });

    this.player = this.tanks.find(t => t.isPlayer);
    this.inBattle = true;
    this.camInit = false;
    this.ui.showScreen('battleHud');
    this.ui.renderScoreboard(this.tanks, this.serverId);
    this.hitDiagram.setTank(this.player.spec);
    this.ui.toast(`开战！${s.teamNames.a} vs ${s.teamNames.b}`, 3000, 'srv');
    this.sound.init(); this.sound.resume();
    this.ui.sound = this.sound;
  }

  onShot(shooter, target, dist) {
    if (target && target.ai) target.ai.onWasHit(shooter);
    if (shooter !== this.player && dist) {
      // 远处炮声由 fire() 中的 audio.cannon 处理
    }
  }

  onHit(shooter, target, res) {
    if (!target.alive) return;
    target.applyHit(res, this.effects, this.sound);
    shooter.hits++;
    if (res.outcome === 'penetration' || res.outcome === 'critical') shooter.penetrations++;
    shooter.damageDealt += Math.min(res.damage, target.maxHp);

    const isIncoming = target === this.player;
    const isOutgoing = shooter === this.player;
    if (isIncoming || isOutgoing) {
      this.ui.showHitResult(res, shooter, isIncoming);
      this.hitDiagram.show(res);
      this.sound.impact(res.outcome, isIncoming ? 0 : res.distance);
    }

    for (const ai of this.ais) {
      if (ai.tank === target) ai.onWasHit(shooter);
    }

    if (!target.alive) {
      shooter.kills++;
      this.scores[shooter.team]++;
      this.ui.addKillFeed(shooter, target, res.outcomeLabel === '弹药架殉爆' ? '弹药架殉爆' : res.partName);
      this.ui.renderScoreboard(this.tanks, this.serverId);
      if (isOutgoing) this.ui.toast(`击毁 ${target.spec.short}！${res.resultText}`, 4200, 'kill');
      if (isIncoming) this.ui.toast(`你的 ${this.player.spec.short} 被击毁！可长按 F 维修/等待结算`, 4200, 'danger');
      this.checkEnd();
    }
  }

  checkEnd() {
    const aAlive = this.tanks.some(t => t.team === 'a' && t.alive);
    const bAlive = this.tanks.some(t => t.team === 'b' && t.alive);
    if (!aAlive || !bAlive) {
      this.ended = true;
      this.endTimer = 9;
      this.winner = aAlive ? 'a' : 'b';
      const s = SERVERS[this.serverId];
      this.ui.toast(`${this.winner === 'a' ? s.teamNames.a : s.teamNames.b} 获胜！9 秒后自动开启下一局`, 8000, 'srv');
    }
  }

  update(dt) {
    if (!this.inBattle || !this.player) return;
    const input = this.input;
    const events = input.consumeEvents();
    for (const ev of events) {
      if (ev === 'smoke' && this.player.smokeCooldown <= 0) {
        this.player.smokeCooldown = 20;
        this.effects.smokeScreen(this.player.pos.clone());
        this.sound.uiBeep(420);
      } else if (ev === 'nextAmmo') {
        this.player.ammoIndex = (this.player.ammoIndex + 1) % this.player.spec.gun.ammo.length;
        this.sound.uiBeep(680);
      } else if (typeof ev === 'object' && ev.ammo !== undefined) {
        if (ev.ammo < this.player.spec.gun.ammo.length) this.player.ammoIndex = ev.ammo;
      } else if (ev === 'rangefinder') {
        // 测距：找到准星方向最近敌人
        let best = null, bestD = Infinity;
        for (const t of this.tanks) {
          if (!t.alive || t.team === 'a') continue;
          const d = this.player.pos.distanceTo(t.pos);
          if (d < bestD) { bestD = d; best = t; }
        }
        if (best) { input.range = Math.round(bestD); this.ui.toast(`测距：${best.spec.short} · ${Math.round(bestD)} m`, 1800); }
      } else if (ev === 'scoreboard' || ev === 'map') {
        this.ui.renderScoreboard(this.tanks, this.serverId);
        this.ui.toggleScoreboard();
      } else if (ev === 'pause') {
        this.ui.renderScoreboard(this.tanks, this.serverId);
        this.ui.toggleScoreboard();
      }
    }

    const pctrl = input.sample(dt, this.camera, this.player, this.tanks, this.battlefield);
    this.player.aimTurret(pctrl.aimYaw, pctrl.aimPitch);
    if (pctrl.fire) {
      const p = this.player.fire(Projectile, this.scene, this.effects, this.sound, this.tanks, (s, t, r) => this.onHit(s, t, r));
      if (p) this.projectiles.push(p);
    }
    if (pctrl.coax && Math.random() < dt * 10) {
      this.sound.impact('ricochet', 40);
    }
    this.player.update(dt, pctrl, this.battlefield, this.effects, this.sound);

    for (const ai of this.ais) {
      if (!ai.tank.alive) continue;
      const actrl = ai.update(dt, this.tanks, this.battlefield, this.effects, this.sound,
        Projectile, (s, t, d) => this.onShot(s, t, d), (s, t, r) => this.onHit(s, t, r),
        p => this.projectiles.push(p));
      if (actrl.smoke) this.effects.smokeScreen(ai.tank.pos.clone());
      ai.tank.update(dt, actrl, this.battlefield, this.effects, this.sound);
    }

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.update(dt, this.tanks, this.battlefield);
      if (!p.alive) this.projectiles.splice(i, 1);
    }
    this.effects.update(dt);
    this.updateCamera(dt, pctrl);
    this.ui.updateHUD(this.player, this.tanks, input, this.battlefield, this.serverId, this.scores);

    if (this.ended) {
      this.endTimer -= dt;
      if (this.endTimer <= 0) this.startBattle();
    }
  }

  updateCamera(dt, ctrl) {
    const p = this.player;
    const len = p.spec.length;
    const yaw = p.group.rotation.y;
    const tYaw = p.getTurretWorldYaw();
    let desiredPos, desiredLook, fov = 58;

    if (ctrl.viewMode === 'gunner') {
      const d = p.getAimDirection();
      desiredPos = p.pos.clone().add(new THREE.Vector3(0, len * 0.22, 0)).addScaledVector(d, len * 0.25);
      desiredLook = desiredPos.clone().addScaledVector(d, 60);
      fov = ctrl.zoom >= 4 ? 12 : ctrl.zoom >= 2 ? 22 : 34;
    } else if (ctrl.viewMode === 'cockpit') {
      desiredPos = p.pos.clone().add(new THREE.Vector3(Math.sin(yaw) * len * 0.18, len * 0.24, Math.cos(yaw) * len * 0.18));
      desiredLook = desiredPos.clone().add(new THREE.Vector3(Math.sin(yaw) * 40, -1, Math.cos(yaw) * 40));
      fov = 66;
    } else if (ctrl.freeLook) {
      const a = yaw + this.input.mouse.x * 1.4;
      desiredPos = p.pos.clone().add(new THREE.Vector3(-Math.sin(a) * len * 1.8, len * 0.95, -Math.cos(a) * len * 1.8));
      desiredLook = p.pos.clone().add(new THREE.Vector3(0, len * 0.16, 0));
      fov = 58;
    } else {
      const back = len * 1.85;
      desiredPos = p.pos.clone().add(new THREE.Vector3(-Math.sin(yaw) * back, len * 0.92, -Math.cos(yaw) * back));
      desiredLook = p.pos.clone().add(new THREE.Vector3(Math.sin(tYaw) * 12, len * 0.16, Math.cos(tYaw) * 12));
      fov = 58;
    }

    if (!this.camInit) {
      this.camPos.copy(desiredPos); this.camLook.copy(desiredLook); this.camInit = true;
    } else {
      const k = 1 - Math.exp(-dt * (ctrl.viewMode === 'gunner' ? 22 : 8));
      this.camPos.lerp(desiredPos, k);
      this.camLook.lerp(desiredLook, k);
    }
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
    if (Math.abs(this.camera.fov - fov) > 0.05) {
      this.camera.fov += (fov - this.camera.fov) * Math.min(1, dt * 10);
      this.camera.updateProjectionMatrix();
    }
    // 太阳阴影跟随玩家
    if (this.battlefield?.sun) {
      this.battlefield.sun.position.set(p.pos.x - 90, 120, p.pos.z - 110);
      this.battlefield.sun.target.position.set(p.pos.x, 0, p.pos.z);
      this.battlefield.sun.target.updateMatrixWorld();
    }
  }

  render(dt) {
    if (this.inBattle) {
      this.renderer.render(this.scene, this.camera);
      this.hitDiagram.render(this.renderer, dt);
    } else if (this.previewVisual) {
      this.previewAngle += dt * 0.25;
      const len = this.previewSpec.length;
      this.previewVisual.holder.rotation.y = (this.previewVisual.yawOffset || 0) + this.previewAngle;
      this.previewCam.position.set(Math.sin(this.previewAngle * 0.2 + 0.7) * len * 1.65, len * 0.72, Math.cos(this.previewAngle * 0.2 + 0.7) * len * 1.65);
      this.previewCam.lookAt(0, len * 0.13, 0);
      const rect = document.getElementById('garagePreview')?.getBoundingClientRect();
      if (rect && rect.width > 10) {
        const cr = this.renderer.domElement.getBoundingClientRect();
        const x = rect.left - cr.left, y = cr.bottom - rect.bottom;
        this.renderer.setScissorTest(true);
        this.renderer.setViewport(x, y, rect.width, rect.height);
        this.renderer.setScissor(x, y, rect.width, rect.height);
        this.renderer.setClearColor(0x1a242b, 1);
        this.renderer.clear(true, true, false);
        this.renderer.render(this.previewScene, this.previewCam);
        this.renderer.setScissorTest(false);
        this.renderer.setViewport(0, 0, cr.width, cr.height);
      }
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }
}
