// 3D 模型来源与许可署名（CC BY 4.0 要求保留作者署名与来源链接）
export const MODEL_CREDITS = {
  // 二战：经 animagus32/ww2-tank-battle (MIT) 优化打包的 Sketchfab CC BY 4.0 原创模型
  t34:      { vehicle: 'T-34-85', author: 'Federico Oviedo', license: 'CC BY 4.0', source: 'https://sketchfab.com/3d-models/t-34-85-soviet-tank-58d1ec1a786f4065a504da5ccf6fc7b5', pack: 'animagus32/ww2-tank-battle' },
  kv1:      { vehicle: 'KV-1E', author: 'Artieee', license: 'CC BY 4.0', source: 'https://sketchfab.com/3d-models/kv1-e-ww2-tank-a23d2ed121da474cb01dda6512c2fa9f', pack: 'animagus32/ww2-tank-battle' },
  kv2:      { vehicle: 'KV-2 Heavy Tank 1940', author: 'Comrade1280', license: 'CC BY 4.0', source: 'https://sketchfab.com/3d-models/kv-2-heavy-tank-1940-ba8b84d78c0a42038cf2eaa4210ef296', pack: 'animagus32/ww2-tank-battle' },
  tiger1:   { vehicle: 'German Armoured Division WWII Tiger Tank', author: 'drcrazrie', license: 'CC BY 4.0', source: 'https://sketchfab.com/3d-models/german-armoured-division-wwii-tiger-tank-a982b6e03db143a8aa299f59e30b0d1a', pack: 'animagus32/ww2-tank-battle' },
  tiger2:   { vehicle: 'Tank Tiger 2', author: 'panzer (maximus0075550)', license: 'CC BY 4.0', source: 'https://sketchfab.com/3d-models/tank-tiger-2-f23650309a294143a7811737ca314219', pack: 'animagus32/ww2-tank-battle' },
  panzer4:  { vehicle: 'Panzer IV', author: 'Greg McKechnie', license: 'CC BY 4.0', source: 'https://sketchfab.com/3d-models/panzer-iv-098195c920b645e3af7ae7a744caeda2', pack: 'animagus32/ww2-tank-battle' },
  sherman:  { vehicle: 'M4 Sherman', author: 'barking_dogo', license: 'CC BY 4.0', source: 'https://sketchfab.com/3d-models/m4-sherman-8766b7d04637437e884c511f89126a98', pack: 'animagus32/ww2-tank-battle' },
  pershing: { vehicle: 'M26 Pershing "Eagle 7" V2', author: 'Artemis03', license: 'CC BY 4.0', source: 'https://sketchfab.com/3d-models/m26-pershing-eagle-7-tank-model-v2-7a90f9f5250a4ab28c744684e7055558', pack: 'animagus32/ww2-tank-battle' },
  churchill7:{ vehicle: 'Low Poly Churchill VII Tank WW2', author: 'LowPolyCount', license: 'CC BY 4.0', source: 'https://sketchfab.com/3d-models/low-poly-churchill-vii-tank-ww2-bd140fe8aa32438ab712ce47762d968c', pack: 'animagus32/ww2-tank-battle' },
  chaffee:  { vehicle: 'M24 Chaffee', author: 'buffinbag', license: 'CC BY 4.0', source: 'https://sketchfab.com/3d-models/m24-chaffee-4f5e64590a514da2a6736fcac5c954e9', pack: 'animagus32/ww2-tank-battle' },

  // 现代：Sketchfab CC BY 4.0 原创 GLB（从公开镜像获取并压缩贴图）
  m1a2_sepv3: { vehicle: 'Abrams M1A2 SEPv3', author: 'dannzjs', license: 'CC BY 4.0', source: 'https://sketchfab.com/3d-models/abrams-m1a2-sepv3-eb6f5560198740269507e9948376414c', pack: 'DhruvBhargava007/Morv_AI mirror' },
  leopard2a7v:{ vehicle: 'Leopard 2A7V Main Battle Tank', author: 'Muhamad Mirza Arrafi', license: 'CC BY 4.0', source: 'https://sketchfab.com/3d-models/leopard-2a7v-main-battle-tank-659654c78dba4df1b80664afc42cbab2', pack: 'DhruvBhargava007/Morv_AI mirror' },

  // 现代补充车型：rtcoder/tanks-game 开源车型几何（按真实车型绘制的生成几何，非游戏拆包）
  rtc: { vehicle: 'Groundfire 车型几何库', author: 'rtcoder', license: '项目自有生成几何（MIT 仓库）', source: 'https://github.com/rtcoder/tanks-game', pack: 'public/battletanks/tanks/' }
};

export function creditForModel(path) {
  const file = path.split('/').pop().replace(/\.(glb|gltf)$/i, '');
  if (MODEL_CREDITS[file]) return MODEL_CREDITS[file];
  const base = file.replace(/-/g, '');
  const key = Object.keys(MODEL_CREDITS).find(k => k !== 'rtc' && base.includes(k.replace(/-/g, '')));
  return key ? MODEL_CREDITS[key] : MODEL_CREDITS.rtc;
}
