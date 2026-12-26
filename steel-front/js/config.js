import { WW2_TANKS } from './data/ww2_tanks.js';
import { MODERN_TANKS } from './data/modern_tanks.js';

export const MAP_SIZE = 260;
export const TEAM_SIZE = 4; // 每队 4 辆：玩家 + 3 队友 vs 4 敌人
export const GRAVITY = 9.81;

export const AMMO_TYPES = {
  APHE:   { ricochetAngle: 62, spall: 1.30, eraEffect: 0.00, color: 0xffd27a, label: '被帽穿甲榴弹' },
  AP:     { ricochetAngle: 65, spall: 1.05, eraEffect: 0.00, color: 0xffd27a, label: '穿甲弹' },
  APDS:   { ricochetAngle: 70, spall: 0.95, eraEffect: 0.00, color: 0xffe6a8, label: '脱壳穿甲弹' },
  APFSDS: { ricochetAngle: 78, spall: 1.15, eraEffect: 0.00, color: 0xfff0b8, label: '尾翼稳定脱壳穿甲弹' },
  HEAT:   { ricochetAngle: 90, spall: 0.75, eraEffect: 0.30, color: 0xff9a52, label: '空心装药破甲弹' },
  HE:     { ricochetAngle: 90, spall: 0.55, eraEffect: 0.00, color: 0xff7043, label: '高爆弹' }
};

export const SERVERS = {
  ww2: {
    id: 'ww2', name: '二战服务器', en: 'WWII · 1939–1945',
    br: 'BR 3.7 – 6.7', mapName: '诺曼底果园', weather: '晴 · 微风',
    online: 128, accent: '#d9a441', tanks: WW2_TANKS,
    teamNames: { a: '盟军 · ALLIES', b: '轴心国 · AXIS' }
  },
  modern: {
    id: 'modern', name: '现代战争服务器', en: 'MODERN · 1980–2025',
    br: 'BR 8.3 – 12.7', mapName: '铁幕边界 · 东欧训练场', weather: '阴 · 尘霾',
    online: 96, accent: '#5fb3d9', tanks: MODERN_TANKS,
    teamNames: { a: '蓝军 · BLUEFOR', b: '红军 · REDFOR' }
  }
};

export const PART_KEYS = [
  'glacis', 'lower', 'side', 'rear', 'roof',
  'turretFront', 'mantlet', 'turretSide', 'turretRear', 'turretRoof', 'track'
];

export const MODULE_NAMES = {
  hull: '车体结构', turret: '炮塔', gun: '主炮',
  track: '履带/行走机构', engine: '发动机', ammo: '弹药架',
  crew: '乘员', fuel: '燃油箱'
};
