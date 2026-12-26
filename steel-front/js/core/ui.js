import { SERVERS } from '../config.js';
import { PC_CONTROLS, TABLET_CONTROLS } from '../data/controls.js';
import { MODEL_CREDITS, creditForModel } from '../data/credits.js';

const $ = id => document.getElementById(id);

export class UI {
  constructor(sound) {
    this.sound = sound;
    this.hitLog = [];
    this.killFeed = [];
    this.toastTimer = null;
    this.mapCanvas = $('minimap');
    this.mapCtx = this.mapCanvas?.getContext('2d');
    this.bindStatic();
  }

  bindStatic() {
    document.querySelectorAll('[data-close]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-close');
        $(id)?.classList.add('hidden');
      });
    });
    $('btnControls')?.addEventListener('click', () => this.openControls());
    $('btnCredits')?.addEventListener('click', () => this.openCredits());
    $('btnBackMenu')?.addEventListener('click', () => this.onBackMenu?.());
    $('btnStartBattle')?.addEventListener('click', () => this.onStartBattle?.());
    $('btnScoreboard')?.addEventListener('click', () => this.toggleScoreboard());
  }

  clearLogs() {
    this.hitLog = [];
    this.killFeed = [];
    const log = $('hitLog'); if (log) log.innerHTML = '';
    const kf = $('killFeed'); if (kf) kf.innerHTML = '';
    const fb = $('hitFeedback'); if (fb) { fb.classList.remove('show'); fb.style.opacity = ''; }
  }

  toast(text, ms = 2600, cls = '') {
    const el = $('toast');
    if (!el) return;
    el.textContent = text;
    el.className = `toast show ${cls}`;
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => el.classList.remove('show'), ms);
  }

  showScreen(name) {
    ['menuScreen', 'garageScreen', 'battleHud'].forEach(id => {
      $(id)?.classList.toggle('hidden', id !== name);
    });
    $('hitPanel')?.classList.toggle('hidden', name !== 'battleHud');
    $('touchControls')?.classList.toggle('hidden', name !== 'battleHud' || !document.body.classList.contains('touch-device'));
  }

  renderMenu(currentServer) {
    const wrap = $('serverCards');
    if (!wrap) return;
    wrap.innerHTML = Object.values(SERVERS).map(s => `
      <button class="server-card ${s.id === currentServer ? 'selected' : ''}" data-server="${s.id}">
        <div class="server-card-top">
          <span class="server-tag">${s.en}</span>
          <span class="online"><i></i> ${s.online} 在线</span>
        </div>
        <div class="server-name">${s.name}</div>
        <div class="server-meta">${s.mapName} · ${s.br} · ${s.weather}</div>
        <div class="server-cta">进入服务器 →</div>
      </button>
    `).join('');
    wrap.querySelectorAll('[data-server]').forEach(b => {
      b.addEventListener('click', () => this.onSelectServer?.(b.dataset.server));
    });
    $('menuServerSwitch')?.querySelectorAll('[data-srv]').forEach(b => {
      b.classList.toggle('active', b.dataset.srv === currentServer);
    });
  }

  renderGarage(serverId, selectedId, onPick) {
    const s = SERVERS[serverId];
    $('garageTitle').textContent = `${s.name} · 车库选车`;
    $('garageSub').textContent = `${s.mapName} · ${s.br} · 每队 ${4} 辆（玩家 + 3 AI 队友 vs 4 AI 敌人）`;
    const list = $('garageList');
    list.innerHTML = s.tanks.map(t => `
      <button class="tank-card ${t.id === selectedId ? 'selected' : ''}" data-tank="${t.id}">
        <div class="tank-card-head"><span>${t.short}</span><em>${t.nation}</em></div>
        <div class="tank-card-role">${t.role} · BR ${t.br}</div>
        <div class="tank-card-stats">速度 ${t.speed.forward}/${t.speed.reverse} km/h · 主炮 ${t.gun.name}</div>
      </button>
    `).join('');
    list.querySelectorAll('[data-tank]').forEach(b => {
      b.addEventListener('click', () => onPick?.(b.dataset.tank));
    });

    const t = s.tanks.find(x => x.id === selectedId) || s.tanks[0];
    if (!t) return;
    const credit = creditForModel(t.model);
    $('garageDetail').innerHTML = `
      <div class="gd-title"><h3>${t.name}</h3><span>${t.nation} · ${t.role} · BR ${t.br}</span></div>
      <p class="gd-note">${t.note}</p>
      ${t.sourceNote ? `<p class="gd-source">数据补充：${t.sourceNote}</p>` : ''}
      <div class="gd-grid">
        <div><label>最大前进 / 倒车</label><b>${t.speed.forward} / ${t.speed.reverse} km/h</b></div>
        <div><label>主炮 / 装填</label><b>${t.gun.name} · ${t.gun.reload}s</b></div>
        <div><label>弹药</label><b>${t.gun.ammo.map(a => `${a.name.split(' ')[0]}(${a.pen}mm)`).join(' / ')}</b></div>
        <div><label>车体首上等效</label><b>${t.armor.glacis.e}mm ${t.armor.glacis.angle ? '@' + t.armor.glacis.angle + '°' : ''}</b></div>
        <div><label>炮塔正面等效</label><b>${t.armor.turretFront.ke ?? t.armor.turretFront.e}mm ${t.armor.turretFront.heat ? '/ 破甲 ' + t.armor.turretFront.heat + 'mm' : ''}</b></div>
        <div><label>侧面 / 顶盖</label><b>${t.armor.side.e}mm / ${t.armor.roof.e}mm</b></div>
      </div>
      <div class="gd-credit">3D 模型：${credit.vehicle} · ${credit.author} · ${credit.license} · <a href="${credit.source}" target="_blank" rel="noopener">Sketchfab / 来源</a></div>
    `;
    $('garageModelTag').textContent = `${t.model.split('/').pop()} · ${credit.license}`;
  }

  updateServerBar(serverId, teamA, teamB) {
    document.querySelectorAll('[data-srv]').forEach(b => {
      b.classList.toggle('active', b.dataset.srv === serverId);
    });
    const s = SERVERS[serverId];
    $('srvMapName').textContent = s.mapName;
    $('hudTeamA').textContent = s.teamNames.a;
    $('hudTeamB').textContent = s.teamNames.b;
    $('hudScoreA').textContent = teamA ?? 0;
    $('hudScoreB').textContent = teamB ?? 0;
  }

  openControls() {
    const rows = PC_CONTROLS.map(c => `<tr><td>${c.group}</td><td>${c.action}</td><td><kbd>${c.key}</kbd></td><td>${c.desc}</td></tr>`).join('');
    const trows = TABLET_CONTROLS.map(c => `<tr><td>${c.action}</td><td>${c.key}</td><td>${c.desc}</td></tr>`).join('');
    $('controlsBody').innerHTML = `
      <h4>电脑端 · 战争雷霆默认键位</h4>
      <table><thead><tr><th>分类</th><th>动作</th><th>键位</th><th>说明</th></tr></thead><tbody>${rows}</tbody></table>
      <h4>平板 / 触屏 · 双摇杆</h4>
      <table><thead><tr><th>区域</th><th>功能</th><th>说明</th></tr></thead><tbody>${trows}</tbody></table>
    `;
    $('controlsModal').classList.remove('hidden');
    this.sound?.uiBeep();
  }

  openCredits() {
    const rows = Object.entries(MODEL_CREDITS).map(([k, c]) => `
      <tr><td>${c.vehicle}</td><td>${c.author}</td><td>${c.license}</td><td><a href="${c.source}" target="_blank" rel="noopener">来源</a></td></tr>
    `).join('');
    $('creditsBody').innerHTML = `
      <p>本作所有坦克外观均使用网上真实可信的 3D 模型，不含游戏拆包资产。二战车型源自 Sketchfab 原创作品（经 animagus32/ww2-tank-battle 做游戏化优化），现代车型源自 Sketchfab 原创 GLB 与开源车型几何库。</p>
      <p>装甲等效、名义厚度、倾角与速度数据取自用户提供的四份《战争雷霆》资料文档；文档未收录条目已在车库中标注史实来源。</p>
      <table><thead><tr><th>模型</th><th>作者</th><th>许可</th><th>原始链接</th></tr></thead><tbody>${rows}</tbody></table>
    `;
    $('creditsModal').classList.remove('hidden');
    this.sound?.uiBeep();
  }

  toggleScoreboard() { $('scoreboardModal')?.classList.toggle('hidden'); }

  renderScoreboard(tanks, server) {
    const s = SERVERS[server];
    const row = t => `<tr class="${t.team === 'a' ? 'ta' : 'tb'} ${t.isPlayer ? 'me' : ''}">
      <td>${t.spec.short}</td><td>${t.isPlayer ? '你' : 'AI'}</td><td>${t.alive ? '在役' : '已摧毁'}</td>
      <td>${t.kills}</td><td>${t.shots ? Math.round(t.hits / t.shots * 100) : 0}%</td><td>${t.damageDealt}</td>
    </tr>`;
    $('scoreboardBody').innerHTML = `
      <h4>${s.teamNames.a}</h4>
      <table><thead><tr><th>载具</th><th>操控</th><th>状态</th><th>击毁</th><th>命中率</th><th>伤害</th></tr></thead>
      <tbody>${tanks.filter(t => t.team === 'a').map(row).join('')}</tbody></table>
      <h4>${s.teamNames.b}</h4>
      <table><thead><tr><th>载具</th><th>操控</th><th>状态</th><th>击毁</th><th>命中率</th><th>伤害</th></tr></thead>
      <tbody>${tanks.filter(t => t.team === 'b').map(row).join('')}</tbody></table>
    `;
  }

  // 战争雷霆式命中 / 受击反馈
  showHitResult(res, shooter, isIncoming) {
    const panel = $('hitFeedback');
    if (!panel) return;
    const cls = res.outcome === 'critical' ? 'critical' : res.outcome === 'penetration' ? 'pen' : res.outcome === 'ricochet' ? 'ricochet' : 'nonpen';
    const dir = shooter ? Math.atan2(shooter.pos.x - res.target.pos.x, shooter.pos.z - res.target.pos.z) : 0;
    const rel = (dir - res.target.group.rotation.y) * 180 / Math.PI;
    const dirLabel = Math.abs(rel) < 45 ? '正前方' : Math.abs(rel) > 135 ? '正后方' : rel > 0 ? '右翼' : '左翼';

    panel.className = `hit-feedback show ${cls} ${isIncoming ? 'incoming' : ''}`;
    panel.style.opacity = '1';
    panel.innerHTML = `
      <div class="hf-head">
        <span class="hf-tag">${isIncoming ? '⚠ 遭到攻击' : '◈ 命中确认'}</span>
        <span class="hf-outcome">${res.outcomeLabel}</span>
      </div>
      <div class="hf-target">${res.target.spec.short} · ${res.partName}</div>
      <div class="hf-line">${res.resultText}</div>
      <div class="hf-metrics">
        <span>弹种 <b>${res.ammoName}</b></span>
        <span>穿深 <b>${res.pen}mm</b></span>
        <span>等效 <b>${res.effective}mm</b></span>
        <span>入射 <b>${res.incidence}°</b></span>
        <span>来向 <b>${dirLabel} · ${res.distance}m</b></span>
      </div>
      ${res.statusEffects?.length ? `<div class="hf-effects">${res.statusEffects.map(e => `<em>${e}</em>`).join('')}</div>` : ''}
    `;
    clearTimeout(this._hitTimer);
    this._hitTimer = setTimeout(() => { panel.classList.remove('show'); panel.style.opacity = ''; }, 6500);

    // 左上角 3D 受击显示图内容
    const hd = $('hitDiagramInfo');
    if (hd) {
      hd.innerHTML = `
        <div class="hd-title">${res.target.spec.short} · <b>${res.partName}</b></div>
        <div class="hd-row"><span>${res.ammoName}</span><span class="hd-${cls}">${res.outcomeLabel}</span></div>
        <div class="hd-sub">穿深 ${res.pen}mm / 等效 ${res.effective}mm · 入射 ${res.incidence}°</div>
      `;
    }
    // 受击方向指示
    const arrow = $('damageArrow');
    if (isIncoming && arrow) {
      arrow.style.transform = `translate(-50%,-50%) rotate(${rel}deg)`;
      arrow.classList.add('show');
      clearTimeout(this._arrowTimer);
      this._arrowTimer = setTimeout(() => arrow.classList.remove('show'), 1400);
    }

    this.hitLog.unshift({ text: res.resultText, cls, time: Date.now() });
    if (this.hitLog.length > 6) this.hitLog.pop();
    const log = $('hitLog');
    if (log) log.innerHTML = this.hitLog.map(h => `<div class="hl-${h.cls}">${h.text}</div>`).join('');
  }

  addKillFeed(killer, victim, cause) {
    this.killFeed.unshift(`<div><b class="${killer.team === 'a' ? 'ta' : 'tb'}">${killer.spec.short}</b> 击毁 <b class="${victim.team === 'a' ? 'ta' : 'tb'}">${victim.spec.short}</b> <span>${cause}</span></div>`);
    if (this.killFeed.length > 5) this.killFeed.pop();
    const el = $('killFeed');
    if (el) el.innerHTML = this.killFeed.join('');
  }

  updateHUD(player, tanks, input, battlefield, serverId, scores) {
    if (!player) return;
    const kmh = Math.round(Math.abs(player.speed) * 3.6);
    $('hudSpeed').textContent = kmh;
    $('hudGear').textContent = player.speed < -0.2 ? 'R' : kmh > 1 ? 'D' : 'N';
    $('hudHp').textContent = `${Math.max(0, Math.round(player.hp))} / ${player.maxHp}`;
    $('hudHpBar').style.width = `${Math.max(0, player.hp / player.maxHp * 100)}%`;
    $('hudReload').textContent = player.reload > 0 ? `${player.reload.toFixed(1)}s` : '就绪';
    $('hudReload').classList.toggle('ready', player.reload <= 0);
    $('hudAmmo').innerHTML = player.spec.gun.ammo.map((a, i) =>
      `<div class="ammo-item ${i === player.ammoIndex ? 'active' : ''}"><kbd>${i + 1}</kbd> ${a.name} <em>${a.pen}mm</em></div>`
    ).join('');
    $('hudRange').textContent = `${input.range} m`;
    $('hudZoom').textContent = `${input.zoomLevel}×`;
    $('hudView').textContent = { chase: '第三人称', gunner: '炮手瞄准镜', cockpit: '虚拟驾驶舱' }[input.viewMode] || '第三人称';
    $('hudStatus').innerHTML = [
      player.modules.track ? '履带断裂 · 按住 F 维修' : '',
      player.fireTimer > 0 ? '车内起火 · 按住 6 灭火' : '',
      player.modules.engine ? '发动机受损' : '',
      player.modules.gun ? '主炮精度下降' : ''
    ].filter(Boolean).map(s => `<span class="warn">${s}</span>`).join('') || '<span class="ok">系统正常</span>';

    this.updateServerBar(serverId, scores.a, scores.b);
    this.drawMinimap(player, tanks, battlefield, input, serverId);

    const scope = $('scopeOverlay');
    if (scope) scope.classList.toggle('hidden', input.viewMode !== 'gunner');
  }

  drawMinimap(player, tanks, battlefield, input, serverId) {
    const ctx = this.mapCtx;
    if (!ctx) return;
    const c = this.mapCanvas, W = c.width, H = c.height;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = serverId === 'ww2' ? 'rgba(40,52,36,0.82)' : 'rgba(48,44,36,0.82)';
    ctx.fillRect(0, 0, W, H);
    const S = W / 260;
    const tx = x => W / 2 + x * S;
    const tz = z => H / 2 + z * S;

    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1;
    for (let g = -100; g <= 100; g += 50) {
      ctx.beginPath(); ctx.moveTo(tx(g), 0); ctx.lineTo(tx(g), H); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, tz(g)); ctx.lineTo(W, tz(g)); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(180,170,140,0.25)';
    for (const o of battlefield.obstacles) {
      if (o.h < 1.2) continue;
      ctx.fillRect(tx(o.x) - o.r * S, tz(o.z) - o.r * S, o.r * S * 2, o.r * S * 2);
    }
    // 敌人（视野内）
    for (const t of tanks) {
      if (!t.alive || t === player) continue;
      const dist = player.pos.distanceTo(t.pos);
      const visible = t.team === player.team || dist < 185;
      if (!visible) continue;
      ctx.beginPath();
      ctx.arc(tx(t.pos.x), tz(t.pos.z), t.isPlayer ? 0 : 3.8, 0, Math.PI * 2);
      ctx.fillStyle = t.team === player.team ? '#5dd87c' : '#ff5b4d';
      ctx.fill();
      ctx.strokeStyle = '#0008'; ctx.lineWidth = 1; ctx.stroke();
    }
    // 玩家朝向
    const px = tx(player.pos.x), pz = tz(player.pos.z);
    const yaw = player.getTurretWorldYaw();
    ctx.save();
    ctx.translate(px, pz); ctx.rotate(-yaw + Math.PI);
    ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(-4.5, 5); ctx.lineTo(4.5, 5); ctx.closePath();
    ctx.fillStyle = '#ffe27a'; ctx.fill();
    ctx.restore();
  }
}
