// PC 端键位 —— 严格取自《战争雷霆PC端键位设置指南》二、地面载具 + 四、通用 + 优化建议
export const PC_CONTROLS = [
  { group: '地面载具', action: '前进 / 倒车刹车', key: 'W / S', desc: 'S 兼具刹车与倒车' },
  { group: '地面载具', action: '左右转向', key: 'A / D', desc: '履带/轮式转向' },
  { group: '地面载具', action: '主炮开火', key: '鼠标左键', desc: '主炮/主炮武器' },
  { group: '地面载具', action: '同轴机枪', key: '鼠标右键', desc: '压制与断履带' },
  { group: '地面载具', action: '狙击/炮手缩放', key: '按住 Shift', desc: '放大瞄准' },
  { group: '地面载具', action: '瞄准镜缩放', key: 'Z / 小键盘 0', desc: '放大/缩小' },
  { group: '地面载具', action: '望远镜（测距）', key: 'B', desc: '带测距功能' },
  { group: '地面载具', action: '切换弹种', key: '1 ~ 4', desc: 'AP/APHE/APDS/APFSDS/HEAT/HE' },
  { group: '地面载具', action: '维修', key: '按住 F', desc: '修履带、火炮等' },
  { group: '地面载具', action: '灭火器', key: '按住 6', desc: '扑灭车内起火' },
  { group: '地面载具', action: '烟幕发射', key: 'H / G', desc: '发射烟幕/抛射烟幕弹' },
  { group: '地面载具', action: '测距仪 / 重置标尺', key: '鼠标中键 / O', desc: '部分载具；中键重置标尺' },
  { group: '地面载具', action: '观瞄标尺距离', key: '鼠标滚轮', desc: '优化建议：滚轮调标尺距离' },
  { group: '地面载具', action: '热成像/夜视', key: 'T', desc: '顶级车建议自行绑定（本作绑定 T）' },
  { group: '地面载具', action: '自由视角', key: '按住 C', desc: '环视四周' },
  { group: '地面载具', action: '切换视角', key: 'V', desc: '循环视角' },
  { group: '地面载具', action: '第三人称', key: 'F3', desc: '跟车视角' },
  { group: '地面载具', action: '虚拟驾驶舱', key: 'F4 / Shift+F1', desc: '炮手/驾驶员视角' },
  { group: '通用', action: '菜单 / 暂停', key: 'Esc', desc: '' },
  { group: '通用', action: '计分板 / 统计', key: 'Tab / N', desc: '' },
  { group: '通用', action: '战术地图', key: 'M', desc: '' }
];

export const TABLET_CONTROLS = [
  { action: '左侧摇杆', key: '移动 / 转向', desc: '上=前进，下=刹车/倒车，左右=履带转向' },
  { action: '右侧摇杆', key: '炮塔瞄准', desc: '拖动旋转炮塔与俯仰主炮' },
  { action: '主炮按钮', key: '右下大圆钮', desc: '按下开火' },
  { action: '功能按钮', key: '弹种 / 缩放 / 烟幕 / 维修 / 灭火 / 视角', desc: '触屏点按' }
];
