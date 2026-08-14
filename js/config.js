// ============================================================================
// 全局配置：布料/风力/光照预设 与 布料物理参数
// 单位：米 (m)；Y 轴向上。走秀台台面在 y=0.5，模特脚底 y=0.5。
// ============================================================================

// —— 布料预设：外观(PBR) + 物理(刚度/阻尼/质量/受风) ——
export const FABRICS = [
  { id: 'redfloral', zh: '暗花红裙', en: 'Red Damask', color: 0xb02a42, pattern: 'floral', roughness: 0.5, metalness: 0.05, opacity: 1.0, sheen: 0.7, iterations: 4, damping: 0.983, windScale: 0.85, weight: 1.0 },
  { id: 'silk',     zh: '丝绸',   en: 'Silk',     color: 0xd94f8a, roughness: 0.32, metalness: 0.05, opacity: 1.0, sheen: 1.0, iterations: 3, damping: 0.978, windScale: 1.35, weight: 0.8 },
  { id: 'chiffon',  zh: '薄纱',   en: 'Chiffon',  color: 0xd9c6ec, roughness: 0.45, metalness: 0.00, opacity: 0.55, sheen: 0.6, iterations: 2, damping: 0.966, windScale: 1.60, weight: 0.55 },
  { id: 'cotton',   zh: '棉布',   en: 'Cotton',   color: 0x4f7fb8, roughness: 0.85, metalness: 0.00, opacity: 1.0, sheen: 0.2, iterations: 3, damping: 0.982, windScale: 0.90, weight: 1.0 },
  { id: 'velvet',   zh: '天鹅绒', en: 'Velvet',   color: 0x7a2b4a, roughness: 0.92, metalness: 0.00, opacity: 1.0, sheen: 0.55, iterations: 4, damping: 0.985, windScale: 0.70, weight: 1.2 },
  { id: 'leather',  zh: '皮革',   en: 'Leather',  color: 0x4a352a, roughness: 0.55, metalness: 0.10, opacity: 1.0, sheen: 0.3, iterations: 5, damping: 0.988, windScale: 0.45, weight: 1.55 },
  { id: 'metallic', zh: '金属织锦', en: 'Brocade', color: 0xc9a83a, roughness: 0.24, metalness: 1.00, opacity: 1.0, sheen: 0.4, iterations: 4, damping: 0.982, windScale: 0.80, weight: 1.1 },
];

// —— 风力预设 ——
export const WIND_PRESETS = [
  { id: 'calm',   zh: '无风',   en: 'Calm',   strength: 0.0,  gust: 0.0,  azimuth: 0 },
  { id: 'breeze', zh: '微风',   en: 'Breeze', strength: 0.5,  gust: 0.20, azimuth: 40 },
  { id: 'gusty',  zh: '阵风',   en: 'Gusty',  strength: 0.9,  gust: 0.75, azimuth: 40 },
  { id: 'strong', zh: '强风',   en: 'Strong', strength: 1.6,  gust: 0.40, azimuth: 40 },
  { id: 'storm',  zh: '风暴',   en: 'Storm',  strength: 2.6,  gust: 0.60, azimuth: 40 },
];

// —— 光照预设 ——
export const LIGHTING = [
  {
    id: 'studio', zh: '工作室', en: 'Studio',
    bg: 0x14171d, fog: { color: 0x14171d, near: 18, far: 80 },
    exposure: 1.05, envIntensity: 0.9,
    hemi: { sky: 0xbfd4ff, ground: 0x22262c, intensity: 0.6 },
    key:  { color: 0xffffff, intensity: 2.0, pos: [4, 7, 5] },
    fill: { color: 0x88aaff, intensity: 0.5, pos: [-4, 3, 2] },
    rim:  { color: 0xffffff, intensity: 1.0, pos: [0, 4, -6] },
    spots: [],
  },
  {
    id: 'stage', zh: '舞台聚光', en: 'Stage Spot',
    bg: 0x05070c, fog: { color: 0x05070c, near: 10, far: 60 },
    exposure: 1.2, envIntensity: 0.25,
    hemi: { sky: 0x223044, ground: 0x080a10, intensity: 0.25 },
    key:  null,
    fill: null,
    rim:  { color: 0x9db8ff, intensity: 0.9, pos: [-2, 4, -4] },
    spots: [
      { color: 0xffffff, intensity: 3200, pos: [0, 9, 2], target: [0, 1, -2], angle: 0.6, penumbra: 0.5 },
      { color: 0xffe0a0, intensity: 1800, pos: [3, 7, 4], target: [0, 1, 0], angle: 0.55, penumbra: 0.6 },
    ],
  },
  {
    id: 'warm', zh: '暖色黄昏', en: 'Warm Dusk',
    bg: 0x1a1410, fog: { color: 0x1a1410, near: 14, far: 70 },
    exposure: 1.0, envIntensity: 0.7,
    hemi: { sky: 0xffb47a, ground: 0x201510, intensity: 0.45 },
    key:  { color: 0xffa060, intensity: 2.2, pos: [-6, 5, 3] },
    fill: { color: 0x4a5a8a, intensity: 0.35, pos: [4, 2, 3] },
    rim:  { color: 0xff7a4a, intensity: 1.3, pos: [0, 5, -6] },
    spots: [],
  },
  {
    id: 'cool', zh: '冷色夜景', en: 'Cool Night',
    bg: 0x060a14, fog: { color: 0x060a14, near: 12, far: 65 },
    exposure: 1.05, envIntensity: 0.5,
    hemi: { sky: 0x3a5a9a, ground: 0x080a12, intensity: 0.4 },
    key:  { color: 0xaac8ff, intensity: 1.8, pos: [3, 6, 4] },
    fill: { color: 0x203048, intensity: 0.4, pos: [-3, 2, 2] },
    rim:  { color: 0x66aaff, intensity: 1.4, pos: [0, 4, -6] },
    spots: [],
  },
  {
    id: 'neon', zh: '霓虹', en: 'Neon',
    bg: 0x0b0b14, fog: { color: 0x0b0b14, near: 12, far: 70 },
    exposure: 1.15, envIntensity: 0.4,
    hemi: { sky: 0x2a2a4a, ground: 0x0a0a14, intensity: 0.35 },
    key:  { color: 0xffffff, intensity: 1.0, pos: [0, 8, 2] },
    fill: null,
    rim:  null,
    spots: [
      { color: 0xff3bd6, intensity: 2800, pos: [-4, 5, 3], target: [0, 1.2, 0], angle: 0.5, penumbra: 0.7 },
      { color: 0x2be2ff, intensity: 2800, pos: [4, 5, 3], target: [0, 1.2, 0], angle: 0.5, penumbra: 0.7 },
      { color: 0xffe24b, intensity: 2000, pos: [0, 6, -4], target: [0, 1, 0], angle: 0.6, penumbra: 0.6 },
    ],
  },
];

// —— 裙摆布料（A 字长裙：曳地拖尾，越过髋部防穿模，高密度网格褶皱更细腻） ——
export const CLOTH = {
  cols: 48,           // 裙摆圆周粒子数（更高 → 褶皱更细腻）
  rows: 32,           // 下垂方向粒子数
  topRadius: 0.140,   // 腰围半径 (m)
  bottomRadius: 0.300,// 裙摆底边半径 (m)（A 字外扩）
  length: 0.90,       // 前摆长度（腰 → 前裙边，约至脚踝）(m)
  train: 0.38,        // 拖尾量（后摆更长，曳地拖尾）(m 比例)
  gravity: 9.8,
  substeps: 2,
  grabRadius: 0.16,   // 鼠标抓取影响半径 (m)
  blowRadius: 0.55,   // 吹动影响半径 (m)
};

// —— 裙身（bodice）布料：胸 → 腰的贴合圆筒，上下边缘固定 ——
export const BODICE = {
  cols: 36,           // 胸围圆周粒子数
  rows: 8,            // 胸 → 腰 的纵向粒子数
  topRadius: 0.165,   // 胸围半径 (m)
  bottomRadius: 0.125,// 腰围半径 (m)
  length: 0.38,       // 胸 → 腰 长度 (m)
};

// —— 走秀循环 ——
export const WALK = {
  runwayHalf: 5.0,   // 台面中线半长（模特行走范围）
  walkTime: 3.6,     // 单程行走秒数
  turnTime: 0.9,     // 转身秒数
  legSwing: 0.55,    // 步幅（腿摆角弧度）
  armSwing: 0.35,
};
