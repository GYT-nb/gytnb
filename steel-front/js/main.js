import * as THREE from 'three';
import { SERVERS } from './config.js';
import { SoundEngine } from './core/audio.js';
import { UI } from './core/ui.js';
import { InputController } from './core/input.js';
import { HitDiagram } from './core/hitDiagram.js';
import { ServerManager } from './core/serverManager.js';

const canvas = document.getElementById('gameCanvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.autoClear = false; // 多视口：主画面 + 左上角 3D 受击图 + 车库预览

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9fb8c9);
const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.25, 900);

if (('ontouchstart' in window) || navigator.maxTouchPoints > 0) document.body.classList.add('touch-device');

const sound = new SoundEngine();
const ui = new UI(sound);
const input = new InputController(canvas, ui);
const hitDiagram = new HitDiagram(document.getElementById('hitDiagram'));
const manager = new ServerManager({ renderer, scene, camera, ui, sound, input, hitDiagram });

ui.sound = sound;
ui.onSelectServer = async id => {
  manager.setServer(id);
  ui.renderMenu(id);
  const pickTank = pick => {
    manager.selectGarageTank(pick);
    ui.renderGarage(manager.serverId, pick, pickTank);
  };
  ui.renderGarage(id, manager.selectedTank, pickTank);
  ui.showScreen('garageScreen');
  await manager.selectGarageTank(manager.selectedTank);
};
ui.onStartBattle = () => manager.startBattle();
ui.onBackMenu = () => {
  manager.teardownBattle();
  ui.renderMenu(manager.serverId);
  ui.showScreen('menuScreen');
};

// 顶部同界面双服务器切换
document.querySelectorAll('[data-srv]').forEach(btn => {
  btn.addEventListener('click', () => {
    const id = btn.dataset.srv;
    if (manager.inBattle) {
      manager.setServer(id);
      manager.startBattle();
    } else {
      ui.onSelectServer(id);
    }
  });
});

ui.renderMenu(manager.serverId);
ui.showScreen('menuScreen');

window.addEventListener('resize', () => {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
});

let last = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  renderer.clear(true, true, true);
  if (manager.inBattle) manager.update(dt);
  manager.render(dt);
}
requestAnimationFrame(loop);

window.__game = manager; // 调试入口

// 手动切换平板摇杆模式（便于电脑端体验双端操作）
document.getElementById('btnTouchMode')?.addEventListener('click', () => {
  const on = document.body.classList.toggle('touch-device');
  document.getElementById('touchControls')?.classList.toggle('hidden', !(on && manager.inBattle));
  ui.toast(on ? '已开启平板双摇杆模式' : '已切换回电脑键鼠模式', 2000);
});
