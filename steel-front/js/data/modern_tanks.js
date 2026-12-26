// 现代载具数据 —— 取自《战争雷霆知名坦克图鉴》《名车真实装甲与等效厚度总表》《名车速度总表》
// ke = 对动能弹(APFSDS)等效 RHAe(mm)，heat = 对破甲弹(HEAT)等效 RHAe(mm)
// 区间值取表格中值并保留 sourceNote 说明；文档未收录车型采用公开史实参数并标注

export const MODERN_TANKS = [
  {
    id: 'm1a2', name: 'M1A2 SEP 艾布拉姆斯', short: 'M1A2 SEPv3', nation: '美系', team: 'blue',
    role: '主战坦克', br: 12.7, era: 'modern',
    model: 'assets/models/modern/m1a2_sepv3.glb', yawOffset: Math.PI, length: 9.77,
    speed: { forward: 72, reverse: 42 }, accel: 6.4, turnRate: 0.95,
    mass: 66, crew: 4, hp: 180,
    gun: { name: '120mm M256', caliber: 120, reload: 6.5, aimSpeed: 2.0,
      ammo: [
        { id: 'apfsds', name: 'M829A3 APFSDS', type: 'APFSDS', pen: 750, velocity: 1680, damage: 105 },
        { id: 'heat',   name: 'M830A1 HEAT',   type: 'HEAT',   pen: 650, velocity: 1140, damage: 75 },
        { id: 'he',     name: 'M908 HE-OR',    type: 'HE',     pen: 45,  velocity: 940,  damage: 42 }
      ] },
    armor: {
      glacis:      { name: '首上装甲(贫铀复合)', t: 620, angle: 72, e: 350, ke: 350, heat: 650, note: '300-400 动能' },
      lower:       { name: '首下装甲(薄弱)',    t: 120, angle: 0,  e: 120, ke: 120, heat: 200 },
      side:        { name: '车体侧面(+TUSK)',   t: 80,  angle: 0,  e: 80,  ke: 80,  heat: 260, note: '60-80 + TUSK ERA' },
      rear:        { name: '车体后部(动力舱)',  t: 70,  angle: 0,  e: 70,  ke: 70,  heat: 120 },
      roof:        { name: '车体顶盖',          t: 40,  angle: 0,  e: 40,  ke: 40,  heat: 60 },
      turretFront: { name: '炮塔正面(贫铀复合)',t: 700, angle: 0,  e: 730, ke: 730, heat: 1100, note: '680-780动能 / 1000-1200破甲' },
      mantlet:     { name: '炮盾/炮耳',         t: 400, angle: 0,  e: 400, ke: 400, heat: 550 },
      turretSide:  { name: '炮塔侧面',          t: 130, angle: 0,  e: 130, ke: 130, heat: 240 },
      turretRear:  { name: '炮塔尾舱(弹药架)',  t: 100, angle: 0,  e: 100, ke: 100, heat: 180, note: '尾舱 blowout 泄压' },
      turretRoof:  { name: '炮塔顶盖',          t: 45,  angle: 0,  e: 45,  ke: 45,  heat: 70 },
      track:       { name: '履带/行走机构',     t: 30,  angle: 0,  e: 30,  ke: 30,  heat: 50 }
    },
    ammoRack: 'turretRear', engine: 'rear', era: 'modern',
    note: '燃气轮机+贫铀装甲，顶级房全能王；倒车 40~45 km/h 伸缩炮极强，首下与尾舱薄弱环节需留意。'
  },
  {
    id: 'leo2a7v', name: '豹2A7V', short: 'Leopard 2A7V', nation: '德系', team: 'blue',
    role: '主战坦克', br: 12.7, era: 'modern',
    model: 'assets/models/modern/leopard2a7v.glb', yawOffset: Math.PI, length: 10.97,
    speed: { forward: 61, reverse: 31 }, accel: 5.8, turnRate: 0.88,
    mass: 66.5, crew: 4, hp: 175,
    gun: { name: '120mm L/55A1', caliber: 120, reload: 6.8, aimSpeed: 2.0,
      ammo: [
        { id: 'apfsds', name: 'DM63 APFSDS', type: 'APFSDS', pen: 720, velocity: 1750, damage: 102 },
        { id: 'heat',   name: 'DM12 HEAT',   type: 'HEAT',   pen: 620, velocity: 1140, damage: 74 },
        { id: 'he',     name: 'DM11 HE',     type: 'HE',     pen: 45,  velocity: 1000, damage: 44 }
      ] },
    armor: {
      glacis:      { name: '首上装甲(NERA)',    t: 450, angle: 68, e: 580, ke: 580, heat: 1200, note: '动能~580 / 破甲~1200' },
      lower:       { name: '首下装甲(薄)',      t: 140, angle: 0,  e: 140, ke: 140, heat: 220 },
      side:        { name: '车体侧面(侧裙100NERA)', t: 180, angle: 0, e: 180, ke: 180, heat: 420, note: '侧裙含 100 NERA' },
      rear:        { name: '车体后部',          t: 80,  angle: 0,  e: 80,  ke: 80,  heat: 140 },
      roof:        { name: '车体顶盖',          t: 50,  angle: 0,  e: 50,  ke: 50,  heat: 80, note: '30-70' },
      turretFront: { name: '炮塔正面颊部',      t: 450, angle: 49, e: 588, ke: 588, heat: 1050, note: '颊~588@49°' },
      mantlet:     { name: '炮盾',              t: 420, angle: 0,  e: 420, ke: 420, heat: 600 },
      turretSide:  { name: '炮塔侧面',          t: 160, angle: 0,  e: 160, ke: 160, heat: 300 },
      turretRear:  { name: '炮塔尾舱(弹药架)',  t: 120, angle: 0,  e: 120, ke: 120, heat: 200 },
      turretRoof:  { name: '炮塔顶盖',          t: 60,  angle: 0,  e: 60,  ke: 60,  heat: 90 },
      track:       { name: '履带/行走机构',     t: 30,  angle: 0,  e: 30,  ke: 30,  heat: 50 }
    },
    ammoRack: 'turretRear', engine: 'rear',
    note: '西方 MBT 标杆，2A7V 顶配；防破片衬层，破甲等效约 1200，首下为薄弱区。'
  },
  {
    id: 'leo2a6', name: '豹2A6', short: 'Leopard 2A6', nation: '德系', team: 'blue',
    role: '主战坦克', br: 11.7, era: 'modern',
    model: 'assets/models/modern_rtc/leopard-2a6.gltf', yawOffset: 0, length: 10.97,
    speed: { forward: 68, reverse: 35 }, accel: 6.0, turnRate: 0.9,
    mass: 62, crew: 4, hp: 165,
    gun: { name: '120mm L/55', caliber: 120, reload: 7.0, aimSpeed: 2.0,
      ammo: [
        { id: 'apfsds', name: 'DM53 APFSDS', type: 'APFSDS', pen: 700, velocity: 1750, damage: 100 },
        { id: 'heat',   name: 'DM12 HEAT',   type: 'HEAT',   pen: 620, velocity: 1140, damage: 72 },
        { id: 'he',     name: 'DM11 HE',     type: 'HE',     pen: 42,  velocity: 1000, damage: 40 }
      ] },
    armor: {
      glacis:      { name: '首上装甲(NERA)',    t: 380, angle: 68, e: 400, ke: 400, heat: 800, note: '豹2A4 NERA型参考' },
      lower:       { name: '首下装甲',          t: 120, angle: 0,  e: 120, ke: 120, heat: 200 },
      side:        { name: '车体侧面(间隔)',    t: 160, angle: 0,  e: 160, ke: 160, heat: 300, note: '间隔~300；侧下20-25' },
      rear:        { name: '车体后部',          t: 70,  angle: 0,  e: 70,  ke: 70,  heat: 120 },
      roof:        { name: '车体顶盖',          t: 40,  angle: 0,  e: 40,  ke: 40,  heat: 70, note: '30-70' },
      turretFront: { name: '炮塔正面(NERA)',    t: 400, angle: 45, e: 400, ke: 400, heat: 750, note: '350-450动能/700-800破甲' },
      mantlet:     { name: '炮盾',              t: 380, angle: 0,  e: 380, ke: 380, heat: 550 },
      turretSide:  { name: '炮塔侧面',          t: 140, angle: 0,  e: 140, ke: 140, heat: 260 },
      turretRear:  { name: '炮塔尾舱(弹药架)',  t: 110, angle: 0,  e: 110, ke: 110, heat: 190 },
      turretRoof:  { name: '炮塔顶盖',          t: 50,  angle: 0,  e: 50,  ke: 50,  heat: 80 },
      track:       { name: '履带/行走机构',     t: 28,  angle: 0,  e: 28,  ke: 28,  heat: 45 }
    },
    ammoRack: 'turretRear', engine: 'rear',
    note: '长身管 L/55 高初速动能弹；顶 30-70、侧下 20-25 为明显弱点。'
  },
  {
    id: 't72b', name: 'T-72B', short: 'T-72B', nation: '苏系', team: 'red',
    role: '主战坦克', br: 9.7, era: 'modern',
    model: 'assets/models/modern_rtc/t72b.gltf', yawOffset: 0, length: 9.53,
    speed: { forward: 55, reverse: 4.5 }, accel: 5.2, turnRate: 1.0,
    mass: 46, crew: 3, hp: 145,
    gun: { name: '125mm 2A46M', caliber: 125, reload: 7.8, aimSpeed: 1.5,
      ammo: [
        { id: 'apfsds', name: '3BM42 APFSDS', type: 'APFSDS', pen: 500, velocity: 1700, damage: 92 },
        { id: 'heat',   name: '9M120 ATGM',   type: 'HEAT',   pen: 650, velocity: 950,  damage: 86 },
        { id: 'he',     name: 'OF-26 HE',     type: 'HE',     pen: 48,  velocity: 850,  damage: 50 }
      ] },
    armor: {
      glacis:      { name: '首上装甲(接触-1/5 ERA)', t: 480, angle: 68, e: 450, ke: 450, heat: 750, note: '动能~400-500' },
      lower:       { name: '首下装甲',          t: 100, angle: 0,  e: 100, ke: 100, heat: 160 },
      side:        { name: '车体侧面(接触-1/5)',t: 100, angle: 0,  e: 120, ke: 120, heat: 280, note: '接触-1/5 ERA' },
      rear:        { name: '车体后部',          t: 70,  angle: 0,  e: 70,  ke: 70,  heat: 120 },
      roof:        { name: '车体顶盖',          t: 30,  angle: 0,  e: 30,  ke: 30,  heat: 50 },
      turretFront: { name: '炮塔正面(铸造)',    t: 450, angle: 0,  e: 450, ke: 450, heat: 650, note: '铸造~400-500' },
      mantlet:     { name: '炮盾',              t: 410, angle: 0,  e: 410, ke: 410, heat: 600 },
      turretSide:  { name: '炮塔侧面',          t: 130, angle: 0,  e: 130, ke: 130, heat: 240 },
      turretRear:  { name: '炮塔后部',          t: 100, angle: 0,  e: 100, ke: 100, heat: 180 },
      turretRoof:  { name: '炮塔顶盖',          t: 30,  angle: 0,  e: 30,  ke: 30,  heat: 50 },
      track:       { name: '履带/行走机构',     t: 25,  angle: 0,  e: 25,  ke: 25,  heat: 45 }
    },
    ammoRack: 'hullFloor', engine: 'rear',
    note: '自动装弹机+低矮外形；转盘弹仓一旦被穿透极易殉爆，倒车仅 4~5 km/h 切勿冲过掩体。'
  },
  {
    id: 'challenger2', name: '挑战者2', short: 'Challenger 2', nation: '英系', team: 'blue',
    role: '主战坦克', br: 11.7, era: 'modern',
    model: 'assets/models/modern_rtc/challenger-2.gltf', yawOffset: 0, length: 11.55,
    speed: { forward: 62, reverse: 40 }, accel: 5.0, turnRate: 0.8,
    mass: 62.5, crew: 4, hp: 185,
    gun: { name: '120mm L30A1 线膛炮', caliber: 120, reload: 7.2, aimSpeed: 1.8,
      ammo: [
        { id: 'apfsds', name: 'L27A1 APFSDS', type: 'APFSDS', pen: 700, velocity: 1570, damage: 104 },
        { id: 'heat',   name: 'L31 HEAT',     type: 'HEAT',   pen: 600, velocity: 1050, damage: 72 },
        { id: 'he',     name: 'L34 HE',       type: 'HE',     pen: 42,  velocity: 900,  damage: 42 }
      ] },
    armor: {
      glacis:      { name: '首上装甲(乔巴姆)',  t: 650, angle: 70, e: 650, ke: 650, heat: 1200, note: '乔巴姆~600-700' },
      lower:       { name: '首下装甲(弱点)',    t: 75,  angle: 0,  e: 75,  ke: 75,  heat: 130, note: '首下70-80弱点' },
      side:        { name: '车体侧面',          t: 70,  angle: 0,  e: 70,  ke: 70,  heat: 160, note: '38-80' },
      rear:        { name: '车体后部',          t: 80,  angle: 0,  e: 80,  ke: 80,  heat: 140 },
      roof:        { name: '车体顶盖',          t: 20,  angle: 0,  e: 20,  ke: 20,  heat: 35, note: '顶~20' },
      turretFront: { name: '炮塔正面(乔巴姆)',  t: 750, angle: 0,  e: 750, ke: 750, heat: 1800, note: '700-800/破甲~1800' },
      mantlet:     { name: '炮盾',              t: 500, angle: 0,  e: 500, ke: 500, heat: 800 },
      turretSide:  { name: '炮塔侧面',          t: 180, angle: 0,  e: 180, ke: 180, heat: 350 },
      turretRear:  { name: '炮塔后部',          t: 140, angle: 0,  e: 140, ke: 140, heat: 260 },
      turretRoof:  { name: '炮塔顶盖',          t: 25,  angle: 0,  e: 25,  ke: 25,  heat: 45 },
      track:       { name: '履带/行走机构',     t: 28,  angle: 0,  e: 28,  ke: 28,  heat: 50 }
    },
    ammoRack: 'turretRear', engine: 'rear',
    note: '乔巴姆装甲正面极难啃，破甲等效 ~1800；首下 70-80 与顶盖 ~20 是关键弱点。'
  },
  {
    id: 'leclerc', name: '勒克莱尔', short: 'Leclerc', nation: '法系', team: 'blue',
    role: '主战坦克', br: 11.7, era: 'modern',
    model: 'assets/models/modern_rtc/leclerc.gltf', yawOffset: 0, length: 9.87,
    speed: { forward: 70, reverse: 38 }, accel: 6.8, turnRate: 1.05,
    mass: 56, crew: 3, hp: 160,
    gun: { name: '120mm CN120-26', caliber: 120, reload: 6.2, aimSpeed: 2.2,
      ammo: [
        { id: 'apfsds', name: 'OFL 120 F1',  type: 'APFSDS', pen: 720, velocity: 1790, damage: 100 },
        { id: 'heat',   name: 'OCC 120 F1',  type: 'HEAT',   pen: 620, velocity: 1150, damage: 72 },
        { id: 'he',     name: 'OE 120 F1',   type: 'HE',     pen: 42,  velocity: 1000, damage: 42 }
      ] },
    armor: {
      glacis:      { name: '首上装甲(复合)',    t: 450, angle: 70, e: 450, ke: 450, heat: 850, note: '复合(保密)估计' },
      lower:       { name: '首下装甲',          t: 120, angle: 0,  e: 120, ke: 120, heat: 200 },
      side:        { name: '车体侧面',          t: 110, angle: 0,  e: 110, ke: 110, heat: 220 },
      rear:        { name: '车体后部',          t: 70,  angle: 0,  e: 70,  ke: 70,  heat: 120 },
      roof:        { name: '车体顶盖',          t: 35,  angle: 0,  e: 35,  ke: 35,  heat: 60 },
      turretFront: { name: '炮塔正面(SXXI)',    t: 530, angle: 0,  e: 530, ke: 530, heat: 900, note: 'SXXI套件~500-550+' },
      mantlet:     { name: '炮盾',              t: 420, angle: 0,  e: 420, ke: 420, heat: 650 },
      turretSide:  { name: '炮塔侧面',          t: 130, angle: 0,  e: 130, ke: 130, heat: 240 },
      turretRear:  { name: '炮塔尾舱(自动装弹)',t: 110, angle: 0, e: 110, ke: 110, heat: 190 },
      turretRoof:  { name: '炮塔顶盖',          t: 40,  angle: 0,  e: 40,  ke: 40,  heat: 70 },
      track:       { name: '履带/行走机构',     t: 28,  angle: 0,  e: 28,  ke: 28,  heat: 45 }
    },
    ammoRack: 'turretRear', engine: 'rear',
    note: '自动装弹+全电炮控+顶级热成像，70 km/h 高速与 38 km/h 倒车，机动强悍。'
  },
  {
    id: 'merkava4', name: '梅卡瓦 Mk.4', short: 'Merkava Mk.4', nation: '以系', team: 'blue',
    role: '主战坦克', br: 12.0, era: 'modern', sourceNote: '装甲等效参考《装甲总表》梅卡瓦行 + 公开史实',
    model: 'assets/models/modern_rtc/merkava-mk4.gltf', yawOffset: 0, length: 9.04,
    speed: { forward: 64, reverse: 25 }, accel: 5.4, turnRate: 0.92,
    mass: 65, crew: 4, hp: 190,
    gun: { name: '120mm MGS', caliber: 120, reload: 6.5, aimSpeed: 2.0,
      ammo: [
        { id: 'apfsds', name: 'M321 APFSDS', type: 'APFSDS', pen: 670, velocity: 1700, damage: 98 },
        { id: 'heat',   name: 'M329 HEAT',   type: 'HEAT',   pen: 600, velocity: 1100, damage: 74 },
        { id: 'he',     name: 'M324 HE',     type: 'HE',     pen: 42,  velocity: 950,  damage: 44 }
      ] },
    armor: {
      glacis:      { name: '首上装甲(后置动力+间隙)', t: 450, angle: 65, e: 450, ke: 450, heat: 800, note: '后置动力+间隙' },
      lower:       { name: '首下装甲',          t: 150, angle: 0,  e: 150, ke: 150, heat: 260 },
      side:        { name: '车体侧面(多重间隙/复合)', t: 160, angle: 0, e: 160, ke: 160, heat: 380, note: '多重间隙/复合' },
      rear:        { name: '车体后部(动力舱)',  t: 150, angle: 0,  e: 150, ke: 150, heat: 260 },
      roof:        { name: '车体顶盖',          t: 40,  angle: 0,  e: 40,  ke: 40,  heat: 70 },
      turretFront: { name: '炮塔正面(侧重乘员生存)', t: 550, angle: 0, e: 550, ke: 550, heat: 900, note: '侧重乘员生存' },
      mantlet:     { name: '炮盾',              t: 430, angle: 0,  e: 430, ke: 430, heat: 650 },
      turretSide:  { name: '炮塔侧面',          t: 150, angle: 0,  e: 150, ke: 150, heat: 300 },
      turretRear:  { name: '炮塔后部',          t: 130, angle: 0,  e: 130, ke: 130, heat: 240 },
      turretRoof:  { name: '炮塔顶盖',          t: 45,  angle: 0,  e: 45,  ke: 45,  heat: 75 },
      track:       { name: '履带/行走机构',     t: 35,  angle: 0,  e: 35,  ke: 35,  heat: 60 }
    },
    ammoRack: 'hullRear', engine: 'front',
    note: '独特后置动力与多重间隙复合装甲，侧重乘员生存；弹药架隔离储存在车体后部。'
  },
  {
    id: 'type10', name: '10式主战坦克', short: 'Type 10', nation: '日系', team: 'blue',
    role: '主战坦克', br: 11.3, era: 'modern', sourceNote: '公开史实参数（三菱 10 式，2012 服役）',
    model: 'assets/models/modern_rtc/type-10.gltf', yawOffset: 0, length: 9.48,
    speed: { forward: 70, reverse: 35 }, accel: 6.5, turnRate: 1.05,
    mass: 44, crew: 3, hp: 160,
    gun: { name: '120mm L44', caliber: 120, reload: 6.2, aimSpeed: 2.3,
      ammo: [
        { id: 'apfsds', name: 'JM33 APFSDS', type: 'APFSDS', pen: 650, velocity: 1650, damage: 96 },
        { id: 'heat',   name: 'JM12 HEAT',   type: 'HEAT',   pen: 580, velocity: 1100, damage: 70 },
        { id: 'he',     name: 'JM01 HE',     type: 'HE',     pen: 40,  velocity: 950,  damage: 40 }
      ] },
    armor: {
      glacis:      { name: '首上装甲(复合模块化)', t: 500, angle: 68, e: 500, ke: 500, heat: 900, note: '模块化复合装甲' },
      lower:       { name: '首下装甲',          t: 120, angle: 0,  e: 120, ke: 120, heat: 200 },
      side:        { name: '车体侧面',          t: 120, angle: 0,  e: 120, ke: 120, heat: 230 },
      rear:        { name: '车体后部',          t: 70,  angle: 0,  e: 70,  ke: 70,  heat: 120 },
      roof:        { name: '车体顶盖',          t: 35,  angle: 0,  e: 35,  ke: 35,  heat: 60 },
      turretFront: { name: '炮塔正面(复合)',    t: 550, angle: 0,  e: 550, ke: 550, heat: 900 },
      mantlet:     { name: '炮盾',              t: 400, angle: 0,  e: 400, ke: 400, heat: 600 },
      turretSide:  { name: '炮塔侧面',          t: 140, angle: 0,  e: 140, ke: 140, heat: 260 },
      turretRear:  { name: '炮塔尾舱(弹药架)',  t: 110, angle: 0,  e: 110, ke: 110, heat: 190 },
      turretRoof:  { name: '炮塔顶盖',          t: 40,  angle: 0,  e: 40,  ke: 40,  heat: 70 },
      track:       { name: '履带/行走机构',     t: 28,  angle: 0,  e: 28,  ke: 28,  heat: 45 }
    },
    ammoRack: 'turretRear', engine: 'front',
    note: '44 吨轻量化 + 1200 马力，机动与火控极灵敏；自动装弹机位于炮塔后部。'
  },
  {
    id: 'k2', name: 'K2 黑豹', short: 'K2 Black Panther', nation: '韩系', team: 'blue',
    role: '主战坦克', br: 12.0, era: 'modern', sourceNote: '公开史实参数（现代 Rotem K2, 2014 服役）',
    model: 'assets/models/modern_rtc/k2-black-panther.gltf', yawOffset: 0, length: 10.0,
    speed: { forward: 70, reverse: 32 }, accel: 6.6, turnRate: 1.0,
    mass: 55, crew: 3, hp: 170,
    gun: { name: '120mm L/55', caliber: 120, reload: 6.0, aimSpeed: 2.2,
      ammo: [
        { id: 'apfsds', name: 'K279 APFSDS', type: 'APFSDS', pen: 720, velocity: 1760, damage: 102 },
        { id: 'heat',   name: 'K177 HEAT',   type: 'HEAT',   pen: 620, velocity: 1140, damage: 74 },
        { id: 'he',     name: 'K168 HE',     type: 'HE',     pen: 42,  velocity: 1000, damage: 42 }
      ] },
    armor: {
      glacis:      { name: '首上装甲(复合+ERA)', t: 600, angle: 70, e: 600, ke: 600, heat: 1200, note: '复合+ERA' },
      lower:       { name: '首下装甲',          t: 130, angle: 0,  e: 130, ke: 130, heat: 220 },
      side:        { name: '车体侧面',          t: 140, angle: 0,  e: 140, ke: 140, heat: 280 },
      rear:        { name: '车体后部',          t: 80,  angle: 0,  e: 80,  ke: 80,  heat: 140 },
      roof:        { name: '车体顶盖',          t: 40,  angle: 0,  e: 40,  ke: 40,  heat: 70 },
      turretFront: { name: '炮塔正面',          t: 650, angle: 0,  e: 650, ke: 650, heat: 1150 },
      mantlet:     { name: '炮盾',              t: 460, angle: 0,  e: 460, ke: 460, heat: 700 },
      turretSide:  { name: '炮塔侧面',          t: 150, angle: 0,  e: 150, ke: 150, heat: 290 },
      turretRear:  { name: '炮塔尾舱(自动装弹)',t: 120, angle: 0, e: 120, ke: 120, heat: 210 },
      turretRoof:  { name: '炮塔顶盖',          t: 45,  angle: 0,  e: 45,  ke: 45,  heat: 75 },
      track:       { name: '履带/行走机构',     t: 30,  angle: 0,  e: 30,  ke: 30,  heat: 50 }
    },
    ammoRack: 'turretRear', engine: 'rear',
    note: '配备 APS 主动防护与猎-歼火控，自动装弹；高速机动配合优秀传感器。'
  },
  {
    id: 't55am1', name: 'T-55AM1', short: 'T-55AM1', nation: '苏系', team: 'red',
    role: '中型坦克', br: 8.3, era: 'modern', sourceNote: '冷战过渡 T-54/55 系列，装甲/速度参照史实公开数据',
    model: 'assets/models/modern_rtc/t55am1.gltf', yawOffset: 0, length: 9.0,
    speed: { forward: 50, reverse: 12 }, accel: 4.8, turnRate: 1.02,
    mass: 36, crew: 4, hp: 115,
    gun: { name: '100mm D-10T2S', caliber: 100, reload: 6.8, aimSpeed: 1.3,
      ammo: [
        { id: 'apfsds', name: '3BM25 APFSDS',  type: 'APFSDS', pen: 350, velocity: 1560, damage: 72 },
        { id: 'heat',   name: '9M116 炮射导弹',type: 'HEAT',   pen: 420, velocity: 900,  damage: 78 },
        { id: 'he',     name: 'OF-412 HE',     type: 'HE',     pen: 38,  velocity: 900,  damage: 42 }
      ] },
    armor: {
      glacis:      { name: '首上装甲(附加装甲)', t: 100, angle: 60, e: 200, ke: 250, heat: 380, note: '100@60° + BDD 附加' },
      lower:       { name: '首下装甲',          t: 100, angle: 0,  e: 100, ke: 100, heat: 160 },
      side:        { name: '车体侧面',          t: 80,  angle: 0,  e: 80,  ke: 80,  heat: 140 },
      rear:        { name: '车体后部',          t: 65,  angle: 0,  e: 65,  ke: 65,  heat: 110 },
      roof:        { name: '车体顶盖',          t: 30,  angle: 0,  e: 30,  ke: 30,  heat: 50 },
      turretFront: { name: '炮塔正面(铸造)',    t: 220, angle: 0,  e: 220, ke: 220, heat: 320 },
      mantlet:     { name: '炮盾',              t: 200, angle: 0,  e: 200, ke: 200, heat: 300 },
      turretSide:  { name: '炮塔侧面',          t: 130, angle: 0,  e: 130, ke: 130, heat: 200 },
      turretRear:  { name: '炮塔后部',          t: 110, angle: 0,  e: 110, ke: 110, heat: 180 },
      turretRoof:  { name: '炮塔顶盖',          t: 30,  angle: 0,  e: 30,  ke: 30,  heat: 50 },
      track:       { name: '履带/行走机构',     t: 20,  angle: 0,  e: 20,  ke: 20,  heat: 35 }
    },
    ammoRack: 'hullFloor', engine: 'rear',
    note: '冷战过渡「纸皮王」加装 BDD 与「卷云」ERA；100mm 炮可发射 9M116 炮射导弹，正向抗穿有限。'
  }
];

export const MODERN_BY_ID = Object.fromEntries(MODERN_TANKS.map(t => [t.id, t]));
