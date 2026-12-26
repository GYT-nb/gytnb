// 二战载具数据 —— 严格取自《战争雷霆知名坦克图鉴》《名车真实装甲与等效厚度总表》《名车速度总表》
// 装甲口径：t=名义厚度(mm)，angle=与垂直方向夹角(°)，e=RHAe 等效垂直厚度(mm)
// 四号坦克 F2 的文档中未列装甲/速度，采用史实公开数据（Panzer IV Ausf.F2, 1942）并标注 sourceNote

export const WW2_TANKS = [
  {
    id: 't34_85', name: 'T-34-85', short: 'T-34-85', nation: '苏系', team: 'allies',
    role: '中型坦克', br: 5.7, era: 'ww2',
    model: 'assets/models/ww2/t34.glb', yawOffset: 0, length: 8.1,
    speed: { forward: 55, reverse: 8.5 }, accel: 5.4, turnRate: 1.05,
    mass: 32, crew: 5, hp: 100,
    gun: { name: '85mm D-5T', caliber: 85, reload: 4.5, aimSpeed: 1.6,
      ammo: [
        { id: 'aphe', name: 'BR-365 APHE', type: 'APHE', pen: 138, velocity: 792, damage: 62 },
        { id: 'ap',   name: 'BR-365P AP',  type: 'AP',   pen: 165, velocity: 1020, damage: 44 },
        { id: 'he',   name: 'OF-365 HE',   type: 'HE',   pen: 33,  velocity: 760, damage: 28 }
      ] },
    armor: {
      glacis:      { name: '首上装甲', t: 45, angle: 60, e: 90 },
      lower:       { name: '首下装甲', t: 45, angle: 0,  e: 45 },
      side:        { name: '车体侧面', t: 45, angle: 0,  e: 45 },
      rear:        { name: '车体后部', t: 45, angle: 0,  e: 45 },
      roof:        { name: '车体顶盖', t: 20, angle: 0,  e: 20 },
      turretFront: { name: '炮塔正面', t: 90, angle: 0,  e: 100, note: '铸造圆弧' },
      mantlet:     { name: '炮盾',     t: 90, angle: 0,  e: 90 },
      turretSide:  { name: '炮塔侧面', t: 75, angle: 0,  e: 75 },
      turretRear:  { name: '炮塔后部', t: 60, angle: 0,  e: 60 },
      turretRoof:  { name: '炮塔顶盖', t: 20, angle: 0,  e: 20 },
      track:       { name: '履带/行走机构', t: 15, angle: 0, e: 15 }
    },
    ammoRack: 'turretRear', engine: 'rear',
    note: '二战传奇中坦，产量最大；45mm@60° 首上配合铸造炮塔，55 km/h 机动优秀。'
  },
  {
    id: 'kv1', name: 'KV-1', short: 'KV-1', nation: '苏系', team: 'allies',
    role: '重型坦克', br: 4.3, era: 'ww2',
    model: 'assets/models/ww2/kv1.glb', yawOffset: 0, length: 6.9,
    speed: { forward: 33, reverse: 5 }, accel: 3.0, turnRate: 0.72,
    mass: 45, crew: 5, hp: 120,
    gun: { name: '76mm ZiS-5', caliber: 76, reload: 6.0, aimSpeed: 1.3,
      ammo: [
        { id: 'aphe', name: 'BR-350B APHE', type: 'APHE', pen: 125, velocity: 658, damage: 55 },
        { id: 'he',   name: 'OF-350 HE',    type: 'HE',   pen: 24,  velocity: 680, damage: 26 }
      ] },
    armor: {
      glacis:      { name: '首上装甲', t: 75, angle: 30, e: 87 },
      lower:       { name: '首下装甲', t: 75, angle: 0,  e: 75 },
      side:        { name: '车体侧面', t: 75, angle: 0,  e: 75, note: '后段 60-70' },
      rear:        { name: '车体后部', t: 65, angle: 0,  e: 65 },
      roof:        { name: '车体顶盖', t: 40, angle: 0,  e: 40 },
      turretFront: { name: '炮塔正面', t: 90, angle: 0,  e: 90, note: '早期75→中期90→后期120' },
      mantlet:     { name: '炮盾',     t: 90, angle: 0,  e: 90 },
      turretSide:  { name: '炮塔侧面', t: 75, angle: 0,  e: 75 },
      turretRear:  { name: '炮塔后部', t: 70, angle: 0,  e: 70 },
      turretRoof:  { name: '炮塔顶盖', t: 35, angle: 0,  e: 35 },
      track:       { name: '履带/行走机构', t: 20, angle: 0, e: 20 }
    },
    ammoRack: 'turretRear', engine: 'rear',
    note: '早期「装甲墙」，75@30° 与厚实炮塔，速度慢且倒车仅约 5 km/h。'
  },
  {
    id: 'kv2', name: 'KV-2', short: 'KV-2', nation: '苏系', team: 'allies',
    role: '重型坦克', br: 5.3, era: 'ww2',
    model: 'assets/models/ww2/kv2.glb', yawOffset: 0, length: 7.3,
    speed: { forward: 30, reverse: 5 }, accel: 2.5, turnRate: 0.62,
    mass: 52, crew: 6, hp: 130,
    gun: { name: '152mm M-10', caliber: 152, reload: 15.0, aimSpeed: 0.85,
      ammo: [
        { id: 'aphe', name: 'BR-540 APHE', type: 'APHE', pen: 95,  velocity: 508, damage: 95 },
        { id: 'he',   name: 'OF-530 HE',   type: 'HE',   pen: 35,  velocity: 508, damage: 70 }
      ] },
    armor: {
      glacis:      { name: '首上装甲', t: 75, angle: 30, e: 87 },
      lower:       { name: '首下装甲', t: 75, angle: 0,  e: 75 },
      side:        { name: '车体侧面', t: 110, angle: 0, e: 110, note: '75 + 35 加挂' },
      rear:        { name: '车体后部', t: 70, angle: 0,  e: 70 },
      roof:        { name: '车体顶盖', t: 40, angle: 0,  e: 40 },
      turretFront: { name: '炮塔正面', t: 100, angle: 0, e: 100, note: 'KV-2 炮塔 35-100' },
      mantlet:     { name: '炮盾',     t: 100, angle: 0, e: 100 },
      turretSide:  { name: '炮塔侧面', t: 100, angle: 0, e: 100, note: '含 +35 加挂' },
      turretRear:  { name: '炮塔后部', t: 80, angle: 0,  e: 80 },
      turretRoof:  { name: '炮塔顶盖', t: 35, angle: 0,  e: 35 },
      track:       { name: '履带/行走机构', t: 20, angle: 0, e: 20 }
    },
    ammoRack: 'turretRear', engine: 'rear',
    note: '152mm 巨炮塔经典画面；正面厚实但机动极差，巨炮塔极易被断履带。'
  },
  {
    id: 'tiger1', name: '虎式 H1', short: 'Tiger H1', nation: '德系', team: 'axis',
    role: '重型坦克', br: 5.7, era: 'ww2',
    model: 'assets/models/ww2/tiger1.glb', yawOffset: 0, length: 8.45,
    speed: { forward: 46, reverse: 9 }, accel: 3.6, turnRate: 0.75,
    mass: 57, crew: 5, hp: 135,
    gun: { name: '88mm KwK36 L/56', caliber: 88, reload: 5.0, aimSpeed: 1.4,
      ammo: [
        { id: 'aphe', name: 'PzGr.39 APHE', type: 'APHE', pen: 165, velocity: 810, damage: 78 },
        { id: 'ap',   name: 'PzGr.40 APCR', type: 'AP',   pen: 205, velocity: 930, damage: 52 },
        { id: 'he',   name: 'SprGr.34 HE',  type: 'HE',   pen: 30,  velocity: 760, damage: 32 }
      ] },
    armor: {
      glacis:      { name: '首上装甲', t: 100, angle: 10, e: 102 },
      lower:       { name: '首下装甲', t: 100, angle: 0,  e: 100 },
      side:        { name: '车体侧面', t: 80, angle: 0,   e: 80 },
      rear:        { name: '车体后部', t: 80, angle: 0,   e: 80 },
      roof:        { name: '车体顶盖', t: 40, angle: 0,   e: 40, note: '25-40' },
      turretFront: { name: '炮塔正面', t: 100, angle: 0,  e: 100 },
      mantlet:     { name: '炮盾',     t: 110, angle: 0,  e: 110 },
      turretSide:  { name: '炮塔侧面', t: 80, angle: 0,   e: 80 },
      turretRear:  { name: '炮塔后部', t: 80, angle: 0,   e: 80 },
      turretRoof:  { name: '炮塔顶盖', t: 25, angle: 0,   e: 25 },
      track:       { name: '履带/行走机构', t: 20, angle: 0, e: 20 }
    },
    ammoRack: 'hullSide', engine: 'rear',
    note: '88mm 传奇，100mm 垂直首上 + 110mm 炮盾；侧后相对薄弱，需防止被绕侧。'
  },
  {
    id: 'tiger2', name: '虎王', short: 'Tiger II', nation: '德系', team: 'axis',
    role: '重型坦克', br: 6.7, era: 'ww2',
    model: 'assets/models/ww2/tiger2.glb', yawOffset: 0, length: 10.3,
    speed: { forward: 43, reverse: 11.5 }, accel: 3.1, turnRate: 0.62,
    mass: 69, crew: 5, hp: 150,
    gun: { name: '88mm KwK43 L/71', caliber: 88, reload: 5.5, aimSpeed: 1.25,
      ammo: [
        { id: 'aphe', name: 'PzGr.39/43 APHE', type: 'APHE', pen: 203, velocity: 1000, damage: 84 },
        { id: 'ap',   name: 'PzGr.40/43 APCR', type: 'AP',   pen: 250, velocity: 1130, damage: 58 },
        { id: 'he',   name: 'SprGr.43 HE',     type: 'HE',   pen: 30,  velocity: 900,  damage: 34 }
      ] },
    armor: {
      glacis:      { name: '首上装甲', t: 150, angle: 45, e: 212, note: '150@40-50°' },
      lower:       { name: '首下装甲', t: 100, angle: 50, e: 156 },
      side:        { name: '车体侧面', t: 80, angle: 0,  e: 80, note: '侧上/下 80' },
      rear:        { name: '车体后部', t: 80, angle: 0,  e: 80 },
      roof:        { name: '车体顶盖', t: 40, angle: 0,  e: 40 },
      turretFront: { name: '炮塔正面', t: 185, angle: 10, e: 188 },
      mantlet:     { name: '炮盾',     t: 200, angle: 0,  e: 200, note: '弧形' },
      turretSide:  { name: '炮塔侧面', t: 80, angle: 0,  e: 80 },
      turretRear:  { name: '炮塔后部', t: 80, angle: 0,  e: 80 },
      turretRoof:  { name: '炮塔顶盖', t: 40, angle: 0,  e: 40 },
      track:       { name: '履带/行走机构', t: 25, angle: 0, e: 25 }
    },
    ammoRack: 'turretRear', engine: 'rear',
    note: '150mm@40-50° 斜首上 + 185mm 炮塔正面，88mm L/71 穿深 203mm，二战顶级重坦之一。'
  },
  {
    id: 'panzer4', name: '四号 F2', short: 'Panzer IV F2', nation: '德系', team: 'axis',
    role: '中型坦克', br: 3.7, era: 'ww2', sourceNote: '史实公开数据（Panzer IV Ausf.F2, 1942）',
    model: 'assets/models/ww2/panzer4.glb', yawOffset: 0, length: 6.6,
    speed: { forward: 40, reverse: 5 }, accel: 4.3, turnRate: 0.95,
    mass: 23, crew: 5, hp: 95,
    gun: { name: '75mm KwK40 L/43', caliber: 75, reload: 4.0, aimSpeed: 1.7,
      ammo: [
        { id: 'aphe', name: 'PzGr.39 APHE', type: 'APHE', pen: 112, velocity: 740, damage: 55 },
        { id: 'ap',   name: 'PzGr.40 APCR', type: 'AP',   pen: 145, velocity: 930, damage: 38 },
        { id: 'he',   name: 'SprGr.34 HE',  type: 'HE',   pen: 22,  velocity: 690, damage: 24 }
      ] },
    armor: {
      glacis:      { name: '首上装甲', t: 80, angle: 0,  e: 80, note: '50+30 附加' },
      lower:       { name: '首下装甲', t: 50, angle: 0,  e: 50 },
      side:        { name: '车体侧面', t: 30, angle: 0,  e: 30 },
      rear:        { name: '车体后部', t: 30, angle: 0,  e: 30 },
      roof:        { name: '车体顶盖', t: 20, angle: 0,  e: 20 },
      turretFront: { name: '炮塔正面', t: 50, angle: 0,  e: 50 },
      mantlet:     { name: '炮盾',     t: 80, angle: 0,  e: 80 },
      turretSide:  { name: '炮塔侧面', t: 30, angle: 0,  e: 30 },
      turretRear:  { name: '炮塔后部', t: 30, angle: 0,  e: 30 },
      turretRoof:  { name: '炮塔顶盖', t: 20, angle: 0,  e: 20 },
      track:       { name: '履带/行走机构', t: 12, angle: 0, e: 12 }
    },
    ammoRack: 'hullRear', engine: 'rear',
    note: '「德意志军马」，长 75mm 炮，新手神车；80mm 附加首上，侧面 30mm 需注意角度。'
  },
  {
    id: 'sherman', name: 'M4A3E8 谢尔曼', short: 'M4A3E8', nation: '美系', team: 'allies',
    role: '中型坦克', br: 5.3, era: 'ww2',
    model: 'assets/models/ww2/sherman.glb', yawOffset: 0, length: 7.5,
    speed: { forward: 42, reverse: 5 }, accel: 5.2, turnRate: 1.02,
    mass: 33, crew: 5, hp: 100,
    gun: { name: '76mm M1A2', caliber: 76, reload: 4.2, aimSpeed: 1.8,
      ammo: [
        { id: 'aphe', name: 'M62 APHE', type: 'APHE', pen: 148, velocity: 792, damage: 58 },
        { id: 'ap',   name: 'M93 APCR', type: 'AP',   pen: 196, velocity: 1036, damage: 40 },
        { id: 'he',   name: 'M42 HE',   type: 'HE',   pen: 25,  velocity: 732, damage: 26 }
      ] },
    armor: {
      glacis:      { name: '首上装甲', t: 51, angle: 47, e: 75 },
      lower:       { name: '首下装甲', t: 51, angle: 0,  e: 51 },
      side:        { name: '车体侧面', t: 38, angle: 0,  e: 38 },
      rear:        { name: '车体后部', t: 38, angle: 0,  e: 38 },
      roof:        { name: '车体顶盖', t: 19, angle: 0,  e: 19 },
      turretFront: { name: '炮塔正面', t: 76, angle: 0,  e: 76 },
      mantlet:     { name: '炮盾',     t: 89, angle: 0,  e: 89 },
      turretSide:  { name: '炮塔侧面', t: 51, angle: 0,  e: 51 },
      turretRear:  { name: '炮塔后部', t: 51, angle: 0,  e: 51 },
      turretRoof:  { name: '炮塔顶盖', t: 19, angle: 0,  e: 19 },
      track:       { name: '履带/行走机构', t: 14, angle: 0, e: 14 }
    },
    ammoRack: 'hullSide', engine: 'rear',
    note: '万金油「馒头」，51@47° 首上与稳定器，弹药架位于车体侧面，侧穿易殉爆。'
  },
  {
    id: 'pershing', name: 'M26 潘兴', short: 'M26 Pershing', nation: '美系', team: 'allies',
    role: '中型坦克', br: 6.7, era: 'ww2',
    model: 'assets/models/ww2/pershing.glb', yawOffset: 0, length: 8.6,
    speed: { forward: 40, reverse: 8 }, accel: 4.2, turnRate: 0.85,
    mass: 42, crew: 5, hp: 120,
    gun: { name: '90mm M3', caliber: 90, reload: 5.0, aimSpeed: 1.5,
      ammo: [
        { id: 'aphe', name: 'M82 APHE', type: 'APHE', pen: 178, velocity: 808, damage: 72 },
        { id: 'ap',   name: 'M304 APCR',type: 'AP',   pen: 232, velocity: 1020, damage: 48 },
        { id: 'he',   name: 'M71 HE',   type: 'HE',   pen: 28,  velocity: 824, damage: 30 }
      ] },
    armor: {
      glacis:      { name: '首上装甲', t: 102, angle: 46, e: 147 },
      lower:       { name: '首下装甲', t: 76, angle: 0,  e: 76 },
      side:        { name: '车体侧面', t: 76, angle: 0,  e: 76 },
      rear:        { name: '车体后部', t: 51, angle: 0,  e: 51 },
      roof:        { name: '车体顶盖', t: 22, angle: 0,  e: 22 },
      turretFront: { name: '炮塔正面', t: 102, angle: 0, e: 102 },
      mantlet:     { name: '炮盾',     t: 114, angle: 0, e: 114 },
      turretSide:  { name: '炮塔侧面', t: 76, angle: 0,  e: 76 },
      turretRear:  { name: '炮塔后部', t: 76, angle: 0,  e: 76 },
      turretRoof:  { name: '炮塔顶盖', t: 25, angle: 0,  e: 25 },
      track:       { name: '履带/行走机构', t: 18, angle: 0, e: 18 }
    },
    ammoRack: 'turretRear', engine: 'rear',
    note: '90mm 炮 + 102@46° 首上，战后过渡代表，综合防护与火力均衡。'
  },
  {
    id: 'churchill', name: '丘吉尔 Mk.VII', short: 'Churchill VII', nation: '英系', team: 'allies',
    role: '重型坦克', br: 4.7, era: 'ww2',
    model: 'assets/models/ww2/churchill7.glb', yawOffset: 0, length: 7.4,
    speed: { forward: 25, reverse: 8 }, accel: 2.8, turnRate: 0.82,
    mass: 40, crew: 5, hp: 115,
    gun: { name: '75mm OQF Mk.V', caliber: 75, reload: 4.0, aimSpeed: 1.6,
      ammo: [
        { id: 'aphe', name: 'AP Mk.1', type: 'APHE', pen: 112, velocity: 610, damage: 52 },
        { id: 'he',   name: 'HE Mk.1', type: 'HE',   pen: 22,  velocity: 610, damage: 28 }
      ] },
    armor: {
      glacis:      { name: '首上装甲', t: 102, angle: 0, e: 102, note: '102+附加' },
      lower:       { name: '首下装甲', t: 102, angle: 0, e: 102 },
      side:        { name: '车体侧面', t: 76, angle: 0,  e: 76 },
      rear:        { name: '车体后部', t: 64, angle: 0,  e: 64 },
      roof:        { name: '车体顶盖', t: 20, angle: 0,  e: 20 },
      turretFront: { name: '炮塔正面', t: 102, angle: 0, e: 102 },
      mantlet:     { name: '炮盾',     t: 89, angle: 0,  e: 89 },
      turretSide:  { name: '炮塔侧面', t: 89, angle: 0,  e: 89 },
      turretRear:  { name: '炮塔后部', t: 89, angle: 0,  e: 89 },
      turretRoof:  { name: '炮塔顶盖', t: 20, angle: 0,  e: 20 },
      track:       { name: '履带/行走机构', t: 20, angle: 0, e: 20 }
    },
    ammoRack: 'hullRear', engine: 'rear',
    note: '「傻邱」纯结构抗，正面卡位王，102mm 正面配合低射速。'
  }
];

export const WW2_BY_ID = Object.fromEntries(WW2_TANKS.map(t => [t.id, t]));
