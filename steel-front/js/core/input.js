import * as THREE from 'three';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class InputController {
  constructor(canvas, ui) {
    this.canvas = canvas;
    this.ui = ui;
    this.keys = new Set();
    this.mouse = { x: 0, y: 0, left: false, right: false, middle: false, active: false };
    this.isTouch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
    this.viewMode = 'chase'; // chase | gunner | cockpit
    this.zoomLevel = 1;
    this.range = 800;
    this.thermal = false;
    this.joyMove = { x: 0, y: 0 };
    this.joyAim = { x: 0, y: 0 };
    this.touchFire = false;
    this.touchRepair = false;
    this.touchExtinguish = false;
    this.aimOverride = null; // { yaw, pitch } for touch aim
    this.events = []; // 一次性动作队列
    this.bind();
  }

  bind() {
    window.addEventListener('keydown', e => {
      if (['Tab', ' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
      if (!this.keys.has(e.code)) {
        if (e.code === 'KeyV') this.cycleView();
        if (e.code === 'F3') this.viewMode = 'chase';
        if (e.code === 'F4') this.viewMode = 'cockpit';
        if (e.code === 'KeyB') this.events.push('rangefinder');
        if (e.code === 'KeyO') this.events.push('rangefinder');
        if (e.code === 'KeyT') { this.thermal = !this.thermal; this.events.push('thermal'); }
        if (/^Digit[1-4]$/.test(e.code)) this.events.push({ ammo: Number(e.code.slice(5)) - 1 });
        if (e.code === 'KeyH' || e.code === 'KeyG') this.events.push('smoke');
        if (e.code === 'KeyM') this.events.push('map');
        if (e.code === 'Tab' || e.code === 'KeyN') this.events.push('scoreboard');
        if (e.code === 'Escape') this.events.push('pause');
        if (e.code === 'KeyZ' || e.code === 'Numpad0') this.events.push('scopeZoom');
      }
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', e => this.keys.delete(e.code));
    window.addEventListener('blur', () => { this.keys.clear(); this.mouse.left = this.mouse.right = false; });

    this.canvas.addEventListener('pointermove', e => {
      if (e.pointerType === 'touch') return;
      const r = this.canvas.getBoundingClientRect();
      this.mouse.x = ((e.clientX - r.left) / r.width) * 2 - 1;
      this.mouse.y = -((e.clientY - r.top) / r.height) * 2 + 1;
      this.mouse.active = true;
    });
    this.canvas.addEventListener('pointerdown', e => {
      if (e.pointerType === 'touch') return;
      this.ui.sound?.init(); this.ui.sound?.resume();
      if (e.button === 0) this.mouse.left = true;
      if (e.button === 1) { this.mouse.middle = true; e.preventDefault(); this.range = 800; }
      if (e.button === 2) this.mouse.right = true;
    });
    window.addEventListener('pointerup', e => {
      if (e.pointerType === 'touch') return;
      if (e.button === 0) this.mouse.left = false;
      if (e.button === 1) this.mouse.middle = false;
      if (e.button === 2) this.mouse.right = false;
    });
    this.canvas.addEventListener('contextmenu', e => e.preventDefault());
    this.canvas.addEventListener('wheel', e => {
      e.preventDefault();
      this.range = clamp(this.range + Math.sign(e.deltaY) * 100, 200, 3000);
      this.events.push('rangeChanged');
    }, { passive: false });

    this.bindJoystick('joystickMove', 'joystickMoveKnob', (x, y) => { this.joyMove = { x, y }; });
    this.bindJoystick('joystickAim', 'joystickAimKnob', (x, y) => { this.joyAim = { x, y }; });

    const hold = (id, onDown, onUp) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); this.ui.sound?.init(); onDown(); });
      const up = e => { e.preventDefault(); onUp?.(); };
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
      el.addEventListener('pointerleave', up);
    };
    hold('btnFire', () => { this.touchFire = true; }, () => { this.touchFire = false; });
    hold('btnRepair', () => { this.touchRepair = true; }, () => { this.touchRepair = false; });
    hold('btnExtinguish', () => { this.touchExtinguish = true; }, () => { this.touchExtinguish = false; });
    hold('btnZoom', () => { this.cycleZoom(); });
    hold('btnSmoke', () => { this.events.push('smoke'); });
    hold('btnRange', () => { this.events.push('rangefinder'); });
    hold('btnView', () => { this.cycleView(); });
    hold('btnAmmo', () => { this.events.push('nextAmmo'); });
  }

  bindJoystick(baseId, knobId, onChange) {
    const base = document.getElementById(baseId);
    const knob = document.getElementById(knobId);
    if (!base || !knob) return;
    let active = null;
    const update = (e) => {
      const r = base.getBoundingClientRect();
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      const max = r.width * 0.38;
      let dx = e.clientX - cx, dy = e.clientY - cy;
      const d = Math.hypot(dx, dy);
      if (d > max) { dx = dx / d * max; dy = dy / d * max; }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      onChange(dx / max, dy / max);
    };
    base.addEventListener('pointerdown', e => {
      e.preventDefault(); active = e.pointerId;
      base.setPointerCapture(e.pointerId);
      this.ui.sound?.init(); this.ui.sound?.resume();
      update(e);
    });
    base.addEventListener('pointermove', e => { if (active === e.pointerId) update(e); });
    const end = e => {
      if (active !== e.pointerId) return;
      active = null; knob.style.transform = 'translate(0px,0px)';
      onChange(0, 0);
    };
    base.addEventListener('pointerup', end);
    base.addEventListener('pointercancel', end);
  }

  cycleView() {
    this.viewMode = this.viewMode === 'chase' ? 'gunner' : this.viewMode === 'gunner' ? 'cockpit' : 'chase';
    this.events.push('viewChanged');
  }

  cycleZoom() {
    this.zoomLevel = this.zoomLevel === 1 ? 2 : this.zoomLevel === 2 ? 4 : 1;
    this.events.push('zoomChanged');
  }

  consumeEvents() { const e = this.events; this.events = []; return e; }

  sample(dt, camera, player, tanks, battlefield) {
    const k = this.keys;
    const forward = (k.has('KeyW') || k.has('ArrowUp')) ? 1 : 0;
    const backward = (k.has('KeyS') || k.has('ArrowDown')) ? 1 : 0;
    const turn = (k.has('KeyD') ? 1 : 0) - (k.has('KeyA') ? 1 : 0) + this.joyMove.x;
    const moveFwd = Math.max(forward, Math.max(0, -this.joyMove.y));
    const moveBack = Math.max(backward, Math.max(0, this.joyMove.y));

    // 瞄准方向
    let aimYaw = player.turretYaw + player.group.rotation.y;
    let aimPitch = player.turretPitch;
    if (Math.hypot(this.joyAim.x, this.joyAim.y) > 0.12) {
      // 平板右摇杆：增量旋转炮塔
      aimYaw += this.joyAim.x * 1.9 * dt;
      aimPitch = clamp(aimPitch - this.joyAim.y * 0.55 * dt, -0.10, 0.22);
    } else if (this.mouse.active && !this.isTouch) {
      const ray = new THREE.Raycaster();
      ray.setFromCamera(new THREE.Vector2(this.mouse.x, this.mouse.y), camera);
      // 优先射线命中敌方坦克
      let bestT = Infinity, bestPoint = null;
      for (const t of tanks) {
        if (!t.alive || t.team === player.team) continue;
        const sphere = new THREE.Sphere(t.pos.clone().add(new THREE.Vector3(0, t.spec.length * 0.14, 0)), t.spec.length * 0.55);
        const p = ray.ray.intersectSphere(sphere, new THREE.Vector3());
        if (p) {
          const d = p.distanceTo(camera.position);
          if (d < bestT) { bestT = d; bestPoint = p; }
        }
      }
      if (!bestPoint) {
        const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -(player.pos.y + 1.4));
        bestPoint = ray.ray.intersectPlane(plane, new THREE.Vector3());
      }
      if (bestPoint && bestPoint.distanceTo(player.pos) > 2) {
        const muzzle = player.getMuzzleWorld();
        const d = bestPoint.clone().sub(muzzle);
        const dist = Math.hypot(d.x, d.z);
        aimYaw = Math.atan2(d.x, d.z);
        aimPitch = clamp(Math.atan2(d.y, dist), -0.10, 0.22);
      }
    }

    return {
      forward: moveFwd,
      backward: moveBack,
      turn,
      aimYaw, aimPitch,
      fire: this.mouse.left || this.touchFire,
      coax: this.mouse.right,
      repair: k.has('KeyF') || this.touchRepair,
      extinguish: k.has('Digit6') || this.touchExtinguish,
      smoke: false,
      zoom: k.has('ShiftLeft') || k.has('ShiftRight') ? 4 : this.zoomLevel,
      freeLook: k.has('KeyC'),
      viewMode: this.viewMode,
      range: this.range,
      thermal: this.thermal
    };
  }
}
