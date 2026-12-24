/* 蓝星人生模拟 · 放置版人物档案样机 v0.24.0
   验证：属性面板、八装备位、库存/详情/换装对比、智库、叠格概率预览、
   副本·第九区直线关卡与关卡战斗、双货币钱包/资产账簿、
   五部门职阶图谱（通关进度 + 属性门槛晋升）、战前道具背包与副本装备掉落。
   所有数值、装备名与槽位名均是演示占位。 */
(() => {
  'use strict';

  /* ============================================================
     数据
     ============================================================ */

  const ATTRS = [
    {
      id: 'hp', code: '01', name: '生命稳态', short: '单场战斗中可承受的损耗',
      base: 720, unit: '',
      description: '个体在关卡战斗中能承受的损耗余量。创伤、过载或长期失衡都会削弱生命稳态；在战斗中耗尽时，本场挑战失败。休养、医疗和部分外设可以恢复它。',
      effect: '顶部直接显示当前生命稳态值，没有固定上限；只在本场战斗中作为损耗余量，耗尽则本场挑战失败。',
      note: '跨关卡损耗与疗养尚未接入；当前每场战斗从满生命独立结算。',
      related: ['buffer']
    },
    {
      id: 'output', code: '02', name: '输出载荷', short: '单次出力的上限',
      base: 20, unit: '',
      description: '一次动作、器械或外接装置能够施加的有效载荷。它决定单次出力，越高的输出载荷越容易突破对方的缓冲基线，造成更多的生命稳态损耗。',
      effect: '决定一次动作或外设的出力上限。',
      related: ['buffer', 'hp']
    },
    {
      id: 'buffer', code: '03', name: '缓冲基线', short: '先替你承受冲击的基底',
      base: 10, unit: '',
      description: '个体承受外来作用时的默认缓冲量。每次冲击先由缓冲基线承担，剩余部分才进入生命稳态；基线越高，真正落到稳态上的损耗越少。',
      effect: '在冲击进入生命稳态之前先承担损耗。',
      related: ['hp', 'output']
    },
    {
      id: 'mobility', code: '04', name: '机动幅值', short: '行动节奏与位移幅度',
      base: 8, unit: '',
      description: '单位行动周期内可完成的动作幅度与位移能力。它决定行动节奏、出手先后，以及一次移动能够抵达的范围。',
      effect: '决定行动节奏、结算先后与位移范围。',
      related: ['calibration', 'evasion']
    },
    {
      id: 'calibration', code: '05', name: '校准精度', short: '决定有效作用能否命中',
      base: 60, unit: '',
      description: '动作、器械或外设对目标的校准程度。它决定有效作用命中目标的可能；对方的偏移余量会抵消其中一部分。',
      effect: '与对方偏移余量共同决定命中率：40% + (校准精度 − 偏移余量) ÷ 2。',
      related: ['evasion', 'output']
    },
    {
      id: 'evasion', code: '06', name: '偏移余量', short: '让来袭校准落空的余量',
      base: 5, unit: '',
      description: '在作用抵达之前改变姿态、位置或轨迹的余量。它用于让来袭的校准落空；余量越充足，越容易避开被锁定的结果。',
      effect: '与对方的校准精度对抗，影响被命中的可能。',
      related: ['calibration', 'mobility']
    },
    {
      id: 'tolerance', code: '07', name: '概率容差', short: '提高暴击率',
      base: 0, unit: '',
      description: '个体对随机偏差的容许范围。概率容差只决定暴击率：暴击率 = 基础 5% + 概率容差 × 2%，不再增加命中率。',
      effect: '每 1 点提高 2% 暴击率（基础 5%）；普通攻击命中后独立判定，暴击伤害 ×1.5。',
      related: ['calibration']
    }
  ];

  const ATTR_BY_ID = Object.fromEntries(ATTRS.map((item) => [item.id, item]));
  const ATTR_ORDER = ATTRS.map((item) => item.id);

  /* 易懂模式只改写「显示出来的字」，不改数据键、公式与存档。 */
  const PLAIN_TERM_MAP = Object.freeze({
    '生命稳态': '生命',
    '输出载荷': '攻击',
    '缓冲基线': '防御',
    '机动幅值': '速度',
    '校准精度': '命中',
    '偏移余量': '闪避',
    '概率容差': '暴击率',
    '命中阈值': '命中率',
    '精准命中': '暴击',
    '稳态损耗': '伤害',
    '蓄势重击': '蓄力重击',
    '蓄势': '蓄力',
    '稳态': '生命'
  });
  const PLAIN_TERM_RE = new RegExp(
    Object.keys(PLAIN_TERM_MAP).sort((a, b) => b.length - a.length).join('|'),
    'g'
  );

  const TIERS = [
    {
      id: 'baseline', order: 1, name: '基准级', en: 'Baseline',
      short: '民用量产，随处可购。',
      body: '民用与量产装备的等阶，在普通安保与工装中最常见。本阶不设型，只按大阶与具体装备区分。'
    },
    {
      id: 'augment', order: 2, name: '扩增级', en: 'Augment',
      short: '专业模块化装备。',
      body: '专业模块化装备，企业技术岗与基层公职的标配。本阶不设型，只按大阶与具体装备区分。'
    },
    {
      id: 'synergy', order: 3, name: '协合级', en: 'Synergy',
      short: '接入公共数据链路的制式装备。',
      body: '接入蓝星公共数据链路的制式装备，常见于部队与科研中层。本阶不设型，只按大阶与具体装备区分。'
    },
    {
      id: 'vanguard', order: 4, name: '锐锋级', en: 'Vanguard',
      short: '前线特化、专项副本装备。',
      body: '前线特化、专项副本装备，并开始带有专属权限。从这一阶开始才分Ⅰ/Ⅱ/Ⅲ型：Ⅰ型专项改造；Ⅱ型动态调参；Ⅲ型任务环境自适应。'
    },
    {
      id: 'pivot', order: 5, name: '枢核级', en: 'Pivot',
      short: '实验室限量、非流水线成果。',
      body: '实验室限量、非流水线的成果。能力强，但自带风险，多为秘密项目产出。本阶保留Ⅰ/Ⅱ/Ⅲ型：Ⅰ型初代原型；Ⅱ型稳态修正；Ⅲ型启明改型。'
    },
    {
      id: 'reorder', order: 6, name: '归序级', en: 'Reorder',
      short: '与追忆体系绑定的最高规格。',
      body: '与追忆体系绑定的最高规格，存量极少。本阶保留Ⅰ/Ⅱ/Ⅲ型：Ⅰ型溯痕；Ⅱ型统御；Ⅲ型归一。多为指挥部顶层与秘藏高阶路线奖励。'
    }
  ];

  const TIER_BY_ID = Object.fromEntries(TIERS.map((item) => [item.id, item]));

  const TYPES = {
    1: { label: 'Ⅰ型', points: 1 },
    2: { label: 'Ⅱ型', points: 3 },
    3: { label: 'Ⅲ型', points: 5 }
  };

  /* ============================================================
     职阶：通关进度 + 属性门槛（v0.19 样机）
     不显示“几级”数字，职衔各自独立。
     tier 只用于内部排序与“只能升到下一职”的判断。
     ============================================================ */

  const CAREER_DEPARTMENTS = [
    { id: 'order', name: '衡序总署', focus: ['calibration'], brief: '负责职阶评定、任免与衔级档案。' },
    { id: 'archive', name: '静渊档案厅', focus: ['evasion'], brief: '负责情报、历史档案与追忆晶格登记。' },
    { id: 'research', name: '穹理研院', focus: ['calibration'], brief: '研究前沿科技与装备回路。' },
    { id: 'foreign', name: '异务通联署', focus: ['tolerance'], brief: '负责外星物种事务、通译与跨文明谈判。' },
    { id: 'fleet', name: '穹卫舰队', focus: ['output', 'mobility'], brief: '联合指挥部下属的太空防务力量。' }
  ];
  const CAREER_DEPARTMENT_BY_ID = Object.fromEntries([
    ...CAREER_DEPARTMENTS,
    { id: 'central', name: '联合指挥部直属', focus: [], brief: '入档后的共同起点，尚未选择部门。' }
  ].map((dept) => [dept.id, dept]));

  const CAREER_START_POSITION_ID = 'entry';
  /* 职等还要求已经打过对应副本里程碑，避免只靠属性一口气连升三职。 */
  const CAREER_TIER_CLEAR = { 1: 'N03', 2: 'N06', 3: 'N10' };
  const CAREER_POSITIONS = [
    { id: 'entry', department: 'central', title: '初序官', tier: 0, attrs: {} },
    { id: 'order-record', department: 'order', title: '录序员', tier: 1, attrs: {calibration: 76} },
    { id: 'order-examine', department: 'order', title: '核序官', tier: 2, attrs: {calibration: 76} },
    { id: 'order-review', department: 'order', title: '衡序审议官', tier: 3, attrs: {calibration: 76} },
    { id: 'archive-record', department: 'archive', title: '渊录员', tier: 1, attrs: {evasion: 8} },
    { id: 'archive-secret', department: 'archive', title: '密档官', tier: 2, attrs: {evasion: 8} },
    { id: 'archive-counsel', department: 'archive', title: '静渊参事', tier: 3, attrs: {evasion: 8} },
    { id: 'research-study', department: 'research', title: '研术员', tier: 1, attrs: {calibration: 76} },
    { id: 'research-observe', department: 'research', title: '观理师', tier: 2, attrs: {calibration: 76} },
    { id: 'research-chief', department: 'research', title: '穹理首席', tier: 3, attrs: {calibration: 73} },
    { id: 'foreign-translate', department: 'foreign', title: '通译员', tier: 1, attrs: {tolerance: 4} },
    { id: 'foreign-envoy', department: 'foreign', title: '异译官', tier: 2, attrs: {tolerance: 5} },
    { id: 'foreign-counsel', department: 'foreign', title: '异务参事', tier: 3, attrs: {tolerance: 5} },
    { id: 'fleet-service', department: 'fleet', title: '舰务员', tier: 1, attrs: {output: 34, mobility: 12} },
    { id: 'fleet-captain', department: 'fleet', title: '分舰长', tier: 2, attrs: {output: 36, mobility: 12} },
    { id: 'fleet-command', department: 'fleet', title: '星域指挥', tier: 3, attrs: {output: 38, mobility: 12} }
  ];
  const CAREER_POSITION_BY_ID = Object.fromEntries(CAREER_POSITIONS.map((position) => [position.id, position]));

  /* ============================================================
     背包与道具（v0.7 样机）
     已接：战前道具、副本关卡确认后的随机装备掉落。
     未接：真正副本战斗、次数重置、材料、道具制造。
     ============================================================ */

  const CONSUMABLES = [
    {
      id: 'steady_ampoule', name: '余息针剂', glyph: '息', tier: 'baseline', type: null,
      effectText: '下一场关卡战斗：生命稳态 +120',
      desc: '压缩余息封在针管里，开战前压进颈侧，补上稳态缺口。',
      bonus: { hp: 120 }
    },
    {
      id: 'calibration_patch', name: '折光贴片', glyph: '光', tier: 'baseline', type: null,
      effectText: '下一场关卡战斗：校准精度 +5',
      desc: '贴在目镜上的微型折光片，让下一场交手的校准更稳。',
      bonus: { calibration: 5 }
    },
    {
      id: 'buffer_gel', name: '回环凝胶', glyph: '环', tier: 'augment', type: null,
      effectText: '下一场关卡战斗：缓冲基线 +4',
      desc: '涂在受力点内侧的缓冲凝胶，形成一层临时护层。',
      bonus: { buffer: 4 }
    }
  ];
  const CONSUMABLE_BY_ID = Object.fromEntries(CONSUMABLES.map((item) => [item.id, item]));
  const INITIAL_CONSUMABLES = {
    steady_ampoule: 2,
    calibration_patch: 2,
    buffer_gel: 1
  };
  /* v0.19.1：第一章每次通关必掉 1 件，但类型是随机：
     基准级 80% / 扩增级 20%，同级内等概率，可重复。协合级及以上不进入第一章常驻掉落。
     只有 N10 首通额外给 1 件随机的协合级（第三级）。 */
  const GEAR_DROP_BASE_CHANCE = 80;
  const CHAPTER1_DROP_TIERS = ['baseline', 'augment'];
  const CHAPTER1_FINAL_FIRST_CLEAR_BONUS_TIER = 'synergy';

  const TUTORIAL_STEPS = [
    {
      id: 'equipment', order: '01', title: '先看装备', action: '去装备', view: 'equipment',
      desc: '打开「装备」页看看槽位。开局没有任何装备，先打副本拿第一件；装备会改变七项属性。'
    },
    {
      id: 'item', order: '02', title: '用好道具', action: '去背包', view: 'bag',
      desc: '到「背包」打开一件道具卡，在详情里点「使用」。它会让下一场关卡战斗更好打。'
    },
    {
      id: 'node', order: '03', title: '打一个副本关卡', action: '去副本', view: 'expedition',
      desc: '到「副本」选一个入口，交手、胜利，再点「确认战果」。星筹和装备掉落都在这里拿到。'
    },
    {
      id: 'career', order: '04', title: '查看晋升门槛', action: '去职阶', view: 'career',
      desc: '到「职阶」选一个目标职位，看看晋升需要的通关进度与属性门槛；装备和强化会提升属性。'
    }
  ];

  const SLOTS = [
    { id: 'core', code: '01', name: '主核', threshold: 0 },
    { id: 'aux', code: '02', name: '副核', threshold: 0 },
    { id: 'guard', code: '03', name: '护件', threshold: 0 },
    { id: 'sense', code: '04', name: '感件', threshold: 0 },
    { id: 'move', code: '05', name: '动件', threshold: 0 },
    { id: 'sigil', code: '06', name: '证章', threshold: 0 },
    { id: 'memory1', code: '07', name: '追忆位 Ⅰ', threshold: 20 },
    { id: 'memory2', code: '08', name: '追忆位 Ⅱ', threshold: 60 }
  ];

  const SLOT_BY_ID = Object.fromEntries(SLOTS.map((item) => [item.id, item]));
  const SLOT_ORDER = Object.fromEntries(SLOTS.map((item, index) => [item.id, index]));

  const ITEMS = [
    {
      id: 'core_firefly', name: '萤火微核', slot: 'core', tier: 'baseline', type: null,
      effects: { output: 2, hp: 20 },
      desc: '设计它的人没打算让它上战场。这是一种低功率的入门主核，出厂额定只够维持机架最低限度的时序连续 —— 光从壳体缝隙里透出来，薄得像隔着一层纸的灯。'
    },
    {
      id: 'core_resonance', name: '共鸣核', slot: 'core', tier: 'augment', type: null,
      effects: { calibration: 5, tolerance: 1 },
      desc: '一件几乎不做功的主核，只把各自跑时序的部件拉进同一个拍子。早期屏蔽不足，隔壁机架的拍子会从外壳透进来，于是它给出的第一条指令常常是 “先跟着响，再分清是谁”。'
    },
    {
      id: 'core_late_duet', name: '迟鸣双腔', slot: 'core', tier: 'synergy', type: null,
      effects: { output: 9, tolerance: 2 },
      desc: '两块腔体上下叠着。上面那块是延迟腔，下面那块负责输出。灰蓝外壳，协合级刻线绕接缝一圈；线束要顺刻线方向走，反接也能通电，只是读数会跳。'
    },
    {
      id: 'core_carrier', name: '载序芯', slot: 'core', tier: 'synergy', type: null,
      effects: { output: 12, calibration: 4 },
      desc: '把外载出力与神经反馈压进同一条时序的主核心。'
    },
    {
      id: 'aux_shituo', name: '识拓片组', slot: 'aux', tier: 'augment', type: null,
      effects: { calibration: 9 },
      desc: '一组用于长期挂载的识拓片，为推演留出余量。'
    },
    {
      id: 'guard_layer', name: '余息缓冲层', slot: 'guard', tier: 'augment', type: null,
      effects: { buffer: 6, hp: 60 },
      desc: '在冲击抵达生命稳态之前，多出一道会先被消耗的缓冲层。'
    },
    {
      id: 'sense_ring', name: '折光校准环', slot: 'sense', tier: 'synergy', type: null,
      effects: { calibration: 9, tolerance: 2 },
      desc: '以微小的折光误差，换回一次更可靠的校准。'
    },
    {
      id: 'move_joint', name: '轻旋骨节', slot: 'move', tier: 'augment', type: null,
      effects: { mobility: 4, evasion: 3 },
      desc: '轻量化的关节驱动，让每一次转向都少一点迟滞。'
    },
    {
      id: 'sigil_badge', name: '序阶徽记', slot: 'sigil', tier: 'augment', type: null,
      effects: { tolerance: 2 },
      desc: '记录身份与资历的徽记。它不改变你的能力，只改变概率站在哪一边。'
    },
    {
      id: 'memory_echo', name: '旧声坠片', slot: 'memory1', tier: 'pivot', type: 2,
      effects: { hp: 64, output: 6 },
      desc: '从旧日余音里析出的坠片，只在追忆位中生效。'
    },
    {
      id: 'core_load', name: '初版载荷架', slot: 'core', tier: 'augment', type: null,
      effects: { output: 9, calibration: 1 },
      desc: '第一批流水线的载荷架，没有冗余，但足够直接。'
    },
    {
      id: 'core_steady', name: '静流回环', slot: 'core', tier: 'synergy', type: null,
      effects: { tolerance: 1, output: 5 },
      desc: '把回流压成稳定的输出节奏，适合更长的战斗。'
    },
    {
      id: 'aux_fold', name: '折叠辅片', slot: 'aux', tier: 'augment', type: null,
      effects: { calibration: 2, buffer: 1 },
      desc: '可折叠的结构单元，以少量稳定性换取额外校准。'
    },
    {
      id: 'guard_mesh', name: '粗构缓冲衬', slot: 'guard', tier: 'baseline', type: null,
      effects: { buffer: 2, hp: 20 },
      desc: '粗制但可靠，适合作为第一层缓冲。'
    },
    {
      id: 'sense_lens', name: '微光校准镜', slot: 'sense', tier: 'baseline', type: null,
      effects: { calibration: 4 },
      desc: '把低强度信号聚焦成可读的方位。'
    },
    {
      id: 'move_stride', name: '试制步进架', slot: 'move', tier: 'augment', type: null,
      effects: { mobility: 3 },
      desc: '尚未定型的步进骨架，适合短促的位移。'
    },
    {
      id: 'sigil_noise', name: '白噪徽记', slot: 'sigil', tier: 'baseline', type: null,
      effects: { tolerance: 2 },
      desc: '廉价的概率标记，会替你在关键时刻多留一点容错。'
    },
    {
      id: 'memory_tide', name: '静潮记忆核', slot: 'memory1', tier: 'pivot', type: 1,
      effects: { hp: 48 },
      desc: '把潮汐般的旧日记忆压进记录核，撑住更长的战斗。'
    },
    {
      id: 'memory_lattice', name: '微星记录片', slot: 'memory2', tier: 'pivot', type: 3,
      effects: { calibration: 5, tolerance: 2 },
      desc: '一枚记录着微光轨迹的旧片，尚未找到它的位置。'
    },
    {
      id: 'van_core', name: '前哨载荷核', slot: 'core', tier: 'vanguard', type: 1,
      effects: { output: 12, tolerance: 1 },
      desc: '为专项副本准备的载荷核，开始带有自己的使用边界。'
    },
    {
      id: 'b_sense', name: '校序微镜', slot: 'sense', tier: 'baseline', type: null,
      effects: { calibration: 2 },
      desc: '用来检查序列偏差的微型镜组。'
    },
    {
      id: 'b_guard', name: '轻载护环', slot: 'guard', tier: 'baseline', type: null,
      effects: { buffer: 1, hp: 10 },
      desc: '第一道轻质缓冲，能挡住最开始的一点冲击。'
    },
    {
      id: 'b_move', name: '折向节', slot: 'move', tier: 'baseline', type: null,
      effects: { mobility: 1 },
      desc: '让轨迹折向别处的关节件。'
    },
    {
      id: 'b_sigil', name: '回声徽记', slot: 'sigil', tier: 'baseline', type: null,
      effects: { tolerance: 1 },
      desc: '每次触发都会留下回声，勉强算一点概率容差。'
    },
    {
      id: 'b_aux', name: '初构辅片', slot: 'aux', tier: 'baseline', type: null,
      effects: { calibration: 1 },
      desc: '基础适配单元，为其他模块留出接口。'
    },
    {
      id: 'shadow_of_yore', name: '昔日之影', slot: 'core', tier: 'reorder', type: 2,
      effects: { output: 28, calibration: 10, tolerance: 2, hp: 100 },
      desc: '一枚没有登记来源的影核。它的前任使用者已从档案中除名，只留下这种先于判断的余响。'
    },
    {
      id: 'fading_light_balance', name: '逝光之衡', slot: 'aux', tier: 'reorder', type: 1,
      effects: { output: 10, calibration: 23, tolerance: 4 },
      desc: '那些随岁月消散的光，并未真正湮灭。它拾取时序里淡去的辉痕，以此为尺，审阅追忆、校准整条世界链路。所有游离、错位的痕迹，都将在这片余晖下接受归序的终审。'
    },
    {
      id: 'core_synergy_iii', name: '群序共鸣核', slot: 'core', tier: 'synergy', type: null,
      effects: { output: 13, calibration: 5, tolerance: 2 },
      desc: '把多组回路耦合在一起的主核。它不抢先，只让同一台机架上的所有部件一起响应。'
    },
    {
      id: 'sense_focus', name: '聚光校准镜', slot: 'sense', tier: 'augment', type: null,
      effects: { calibration: 5, tolerance: 1 },
      desc: '把多枚校序镜的读数压进同一束光里，用于补全感件从基准级往上的升阶对应。'
    },
    {
      id: 'syn_aux', name: '合识辅片', slot: 'aux', tier: 'synergy', type: null,
      effects: { calibration: 12, output: 2 },
      desc: '多组识拓回路叠合后的辅片，先想清，再让外设一起动手。'
    },
    {
      id: 'syn_guard', name: '合流护层', slot: 'guard', tier: 'synergy', type: null,
      effects: { buffer: 8, hp: 80, tolerance: 1 },
      desc: '彼此串联的缓冲层，把同一次冲击分散到多个回路里。'
    },
    {
      id: 'syn_move', name: '流序跃节', slot: 'move', tier: 'synergy', type: null,
      effects: { mobility: 6, evasion: 4 },
      desc: '带自适应时序的步进节，先让方向对，再让位移发生。'
    },
    {
      id: 'syn_sigil', name: '合序徽记', slot: 'sigil', tier: 'synergy', type: null,
      effects: { tolerance: 3, calibration: 2 },
      desc: '把几次结果记录压进同一枚徽记，让下一次偏向不再孤立。'
    },
    {
      id: 'van_aux', name: '统识辅片', slot: 'aux', tier: 'vanguard', type: 3,
      effects: { calibration: 15, output: 3 },
      desc: '锐锋级的辅片。它替你先一步整理杂乱回路，把整台机架推向同一个判断。'
    },
    {
      id: 'van_guard', name: '先固护层', slot: 'guard', tier: 'vanguard', type: 3,
      effects: { buffer: 10, hp: 100, tolerance: 2 },
      desc: '锐锋级的护层。它不等待冲击发生，而是先把承受位置固定下来。'
    },
    {
      id: 'van_sense', name: '先觉校准镜', slot: 'sense', tier: 'vanguard', type: 1,
      effects: { calibration: 12, tolerance: 3 },
      desc: '锐锋级的校准镜。镜面里先出现目标，动作才追上去。'
    },
    {
      id: 'van_move', name: '先登跃节', slot: 'move', tier: 'vanguard', type: 2,
      effects: { mobility: 9, evasion: 5 },
      desc: '锐锋级的步进节。它把路线提前压短，只留下起跳时的那一下。'
    },
    {
      id: 'van_sigil', name: '定序徽记', slot: 'sigil', tier: 'vanguard', type: 1,
      effects: { tolerance: 4, calibration: 3 },
      desc: '锐锋级的徽记。它不再记录过去，只把下一次判定明确地写向有利的一侧。'
    }
  ];

  /* 装备特效：逐件绑定，不再从槽位、大阶或词条池继承。
     只有同一个 item.id 的多份副本共享同一条特效。不同 id 的 mods 与文本都必须不同。 */
  const GEAR_TRAIT_BY_ITEM = {
    core_firefly: { mods: { hpBonus: 18, firstRoundHit: 2 }, text: '战斗中生命 +18，第 1 回合命中率 +2%。' },
    core_resonance: { mods: { hitChanceBonus: 3, critChanceBonus: 2 }, text: '命中率 +3%，暴击率 +2%。' },
    core_late_duet: { mods: { attackBonus: 7, firstCritDamageBonus: 0.18 }, text: '战斗中攻击 +7；每场第一次暴击倍率 +18%。' },
    core_carrier: { mods: { attackBonus: 4, firstRoundHit: 4 }, text: '战斗中攻击 +4，第 1 回合命中率 +4%。' },
    aux_shituo: { mods: { hitChanceBonus: 5 }, text: '命中率 +5%。' },
    guard_layer: { mods: { guardReductionBonus: 0.08, hpBonus: 40 }, text: '守势减伤 +8%，战斗中生命 +40。' },
    sense_ring: { mods: { critChanceBonus: 5, firstCritDamageBonus: 0.10 }, text: '暴击率 +5%；每场第一次暴击倍率 +10%。' },
    move_joint: { mods: { firstRoundHit: 5, firstRoundCrit: 3 }, text: '第 1 回合命中率 +5%，第 1 回合暴击率 +3%。' },
    sigil_badge: { mods: { firstRoundCrit: 4, firstCritDamageBonus: 0.15 }, text: '第 1 回合暴击率 +4%；每场第一次暴击倍率 +15%。' },
    memory_echo: { mods: { hpBonus: 80, attackBonus: 3 }, text: '战斗中生命 +80，攻击 +3。' },
    core_load: { mods: { attackBonus: 5, hitChanceBonus: 2 }, text: '战斗中攻击 +5，命中率 +2%。' },
    core_steady: { mods: { hpBonus: 60, guardReductionBonus: 0.04 }, text: '战斗中生命 +60，守势减伤 +4%。' },
    aux_fold: { mods: { guardReductionBonus: 0.03, firstRoundHit: 3 }, text: '守势减伤 +3%，第 1 回合命中率 +3%。' },
    guard_mesh: { mods: { guardReductionBonus: 0.02, hpBonus: 20 }, text: '守势减伤 +2%，战斗中生命 +20。' },
    sense_lens: { mods: { hitChanceBonus: 2 }, text: '命中率 +2%。' },
    move_stride: { mods: { firstRoundHit: 3, firstRoundCrit: 1 }, text: '第 1 回合命中率 +3%，第 1 回合暴击率 +1%。' },
    sigil_noise: { mods: { firstCritDamageBonus: 0.06 }, text: '每场第一次暴击倍率 +6%。' },
    memory_tide: { mods: { hpBonus: 100, critChanceBonus: 2 }, text: '战斗中生命 +100，暴击率 +2%。' },
    memory_lattice: { mods: { attackBonus: 6, hitChanceBonus: 3 }, text: '战斗中攻击 +6，命中率 +3%。' },
    van_core: { mods: { attackBonus: 14 }, text: '战斗中攻击 +14。' },
    b_sense: { mods: { critChanceBonus: 1 }, text: '暴击率 +1%。' },
    b_guard: { mods: { hpBonus: 15 }, text: '战斗中生命 +15。' },
    b_move: { mods: { firstRoundHit: 1 }, text: '第 1 回合命中率 +1%。' },
    b_sigil: { mods: { firstRoundCrit: 1 }, text: '第 1 回合暴击率 +1%。' },
    b_aux: { mods: { hitChanceBonus: 1 }, text: '命中率 +1%。' },
    shadow_of_yore: { mods: { firstPrecogFree: 1 }, text: '每场第一次预判不消耗预判次数。' },
    fading_light_balance: { mods: { missRecoveryHitBonus: 25 }, text: '每场第一次攻击落空后，下一次玩家攻击命中率 +25%。' },
    core_synergy_iii: { mods: { attackBonus: 10, firstRoundHit: 4 }, text: '战斗中攻击 +10，第 1 回合命中率 +4%。' },
    sense_focus: { mods: { critChanceBonus: 4 }, text: '暴击率 +4%。' },
    syn_aux: { mods: { hitChanceBonus: 6, critChanceBonus: 2 }, text: '命中率 +6%，暴击率 +2%。' },
    syn_guard: { mods: { guardReductionBonus: 0.12, hpBonus: 60 }, text: '守势减伤 +12%，战斗中生命 +60。' },
    syn_move: { mods: { firstRoundHit: 8, firstRoundCrit: 4 }, text: '第 1 回合命中率 +8%，第 1 回合暴击率 +4%。' },
    syn_sigil: { mods: { firstCritDamageBonus: 0.24, critChanceBonus: 4 }, text: '每场第一次暴击倍率 +24%，暴击率 +4%。' },
    van_aux: { mods: { hitChanceBonus: 12, attackBonus: 4 }, text: '命中率 +12%，战斗中攻击 +4。' },
    van_guard: { mods: { guardReductionBonus: 0.20, hpBonus: 150 }, text: '守势减伤 +20%，战斗中生命 +150。' },
    van_sense: { mods: { critChanceBonus: 10, firstCritDamageBonus: 0.30 }, text: '暴击率 +10%；每场第一次暴击倍率 +30%。' },
    van_move: { mods: { firstRoundHit: 10, firstRoundCrit: 6 }, text: '第 1 回合命中率 +10%，第 1 回合暴击率 +6%。' },
    van_sigil: { mods: { attackBonus: 8, critChanceBonus: 6 }, text: '战斗中攻击 +8，暴击率 +6%。' }
  };

  const GEAR_MOD_KEYS = [
    'attackBonus', 'hpBonus', 'hitChanceBonus', 'critChanceBonus',
    'firstRoundHit', 'firstRoundCrit', 'firstCritDamageBonus',
    'guardReductionBonus', 'firstPrecogFree', 'missRecoveryHitBonus'
  ];

  function emptyGearMods() {
    return Object.fromEntries(GEAR_MOD_KEYS.map((key) => [key, 0]));
  }

  function addGearMods(target, source) {
    for (const [key, value] of Object.entries(source || {})) {
      if (key in target && typeof value === 'number') target[key] += value;
    }
  }

  function gearTraitFor(item) {
    const def = GEAR_TRAIT_BY_ITEM[item.id];
    if (!def) return null;
    return { id: `trait:${item.id}`, itemId: item.id, text: def.text, mods: { ...def.mods } };
  }

  function equippedBattleGear(equipped = state.equipped) {
    const mods = emptyGearMods();
    const specials = [];
    for (const slot of SLOTS) {
      const itemId = equipped[slot.id];
      const item = itemId ? ITEM_BY_ID[itemId] : null;
      if (!item) continue;
      const special = gearTraitFor(item);
      if (!special) continue;
      specials.push({ ...special, slot: slot.id, slotName: slot.name, itemId: item.id, itemName: item.name });
      addGearMods(mods, special.mods);
    }
    return { specials, mods, firstCritUsed: false, firstPrecogFreeUsed: false, missRecoveryUsed: false, missRecoveryReady: false };
  }

  const ITEM_BY_ID = Object.fromEntries(ITEMS.map((item) => [item.id, item]));
  /* v0.19 起空装开局：初始装备和库存全部为 0。
     第一关与之后各关的掉落由 STAGE_DROPS 控制，空装也有路可走。 */
  const INITIAL_ITEM_COUNTS = Object.fromEntries(ITEMS.map((item) => [item.id, 0]));
  const INITIAL_EXTRA_GEAR = Object.fromEntries(
    Object.entries(INITIAL_ITEM_COUNTS)
      .filter(([, count]) => count > 1)
      .map(([itemId, count]) => [itemId, count - 1])
  );

  const INITIAL_EQUIPPED = {
    core: null,
    aux: null,
    guard: null,
    sense: null,
    move: null,
    sigil: null,
    memory1: null,
    memory2: null
  };

  const INITIAL_MEMORY_TOTAL = 32;
  const INITIAL_MEMORY_AVAILABLE = 18;
  const INITIAL_STAR_COINS = 12840;
  const AGE = 27;
  const GUIDE_SEEN_STORAGE_KEY = 'blueStarLifeSim.guideSeen.v1';
  const TERM_MODE_STORAGE_KEY = 'blueStarLifeSim.termMode.v1';

  /* 叠格：同一件装备都有固定的下一大阶对应。
     同一件投入几件，就占几个 20% 权重；对应物相同的权重合并。 */
  const MERGE_UPGRADES = {
    core_firefly: 'core_resonance',
    core_resonance: 'core_late_duet',
    core_late_duet: 'van_core',
    guard_mesh: 'guard_layer',
    sense_lens: 'sense_focus',
    sigil_noise: 'sigil_badge',
    b_sense: 'sense_focus',
    b_guard: 'guard_layer',
    b_move: 'move_stride',
    b_sigil: 'sigil_badge',
    b_aux: 'aux_fold',
    aux_shituo: 'syn_aux',
    guard_layer: 'syn_guard',
    move_joint: 'syn_move',
    sigil_badge: 'syn_sigil',
    core_load: 'core_synergy_iii',
    aux_fold: 'syn_aux',
    move_stride: 'syn_move',
    sense_focus: 'sense_ring',
    core_carrier: 'van_core',
    sense_ring: 'van_sense',
    core_steady: 'van_core',
    core_synergy_iii: 'van_core',
    syn_aux: 'van_aux',
    syn_guard: 'van_guard',
    syn_move: 'van_move',
    syn_sigil: 'van_sigil'
  };

  const MERGE_TIERS = ['baseline', 'augment', 'synergy'];
  const NEXT_TIER = { baseline: 'augment', augment: 'synergy', synergy: 'vanguard' };
  const MERGE_SUCCESS_RATE = { baseline: 100, augment: 75, synergy: 50 };
  const MERGE_BASE_COST = { baseline: 120, augment: 300, synergy: 800 };
  const MERGE_RESIDUE_RANGE = { baseline: [1, 2], augment: [4, 6], synergy: [8, 12] };

  /* 装备培养：+强化上限按六阶顺序，升星消耗同名装备。
     强化/突破都只放大这件装备自身的基础效果。 */
  const ENHANCE_CAP_BY_ORDER = { 1: 3, 2: 5, 3: 7, 4: 10, 5: 15, 6: 20 };
  const ENHANCE_PLUS_BONUS = 0.03;
  const ENHANCE_STAR_BONUS = 0.15;
  const STAR_UP_COSTS = [1, 2, 4, 7, 10];
  const SHOP_SHARD_PRICE = 2;
  const SHOP_GEAR_PRICE = { baseline: 12, augment: 36 };
  const SHOP_LIMITED_ITEM_ID = 'memory_tide';
  const SHOP_LIMITED_PRICE = 180;
  const DISMANTLE_BASE_REWARDS = {
    baseline: { residue: 2, star: 80 },
    augment: { residue: 5, star: 220 },
    synergy: { residue: 12, star: 560 },
    vanguard: { residue: 25, star: 1200 },
    pivot: { memory: 4 },
    reorder: { memory: 12 }
  };

  /* ============================================================
     智库数据
     ============================================================ */

  const CODEX_CATEGORIES = [
    { id: 'all', label: '全部' },
    { id: 'attributes', label: '属性' },
    { id: 'equipment', label: '装备与叠格' },
    { id: 'career', label: '职阶' },
    { id: 'bag', label: '背包与道具' },
    { id: 'expedition', label: '副本与货币' },
    { id: 'guide', label: '入职指引' },
    { id: 'world', label: '世界术语' }
  ];
  const CATEGORY_LABEL = Object.fromEntries(CODEX_CATEGORIES.map((category) => [category.id, category.label]));

  const CODEX_ENTRIES = [
    ...ATTRS.map((attr) => ({
      id: attr.id,
      category: 'attributes',
      no: attr.code,
      title: attr.name,
      short: attr.short,
      body: attr.description,
      uses: [attr.effect],
      note: attr.note,
      related: attr.related
    })),
    ...TIERS.map((tier) => ({
      id: `tier_${tier.id}`,
      category: 'equipment',
      no: `E${tier.order}`,
      title: tier.name,
      short: tier.short,
      body: tier.body,
      uses: [],
      note: tier.id === 'baseline'
        ? '初始可用的大阶；不能由普通叠格产出，是五合一的第一步。'
        : tier.id === 'augment'
          ? '可由五件基准级装备以 100% 成功率叠格产出。'
          : tier.id === 'synergy'
            ? '可由五件扩增级装备以 75% 成功率叠格产出。'
            : tier.id === 'vanguard'
              ? '普通叠格能到达的最高大阶；由五件协合级装备以 50% 成功率叠格产出。'
              : '不能由普通叠格产出；需特殊道具或特殊事件。',
      related: ['merge_ge']
    })),
    {
      id: 'merge_ge', category: 'equipment', no: 'G1', title: '叠格',
      short: '五件同大阶装备合一件下一大阶装备。',
      body: '五件同大阶装备的晶格结构叠合为一件下一大阶装备。五件不分主次，必须同属一个大阶；基准级、扩增级、协合级不设型，从锐锋级起才分Ⅰ/Ⅱ/Ⅲ型。每件素材都有自己的升阶对应，投入的同种越多，它的升阶对应越可能被抽中。',
      uses: [
        '成功概率：基准→扩增 100%，扩增→协合 75%，协合→锐锋 50%；普通叠格的最高大阶是锐锋级。',
        '装备种类按投入件数加权：同种 5 件 = 100%；4+1 = 80% / 20%；3+2 = 60% / 40%；3+1+1 = 60% / 20% / 20%；2+2+1 = 40% / 40% / 20%。相同升阶目标的权重合并。',
        '每次消耗五件素材与星筹。三个可叠格大阶的基础价是基准→扩增 120、扩增→协合 300、协合→锐锋 800；素材不设型，不再按Ⅰ/Ⅱ/Ⅲ型加权。',
        '失败时五件素材与星筹同样消耗，并按阶位获得随机残晶：扩增→协合 4–6，协合→锐锋 8–12。'
      ],
      note: '样机已实际结算成功、失败与残晶。锁序片与快照匣尚未接入。作为素材用尽后，该种装备的强化与升星进度归零，产物不继承。',
      related: ['tier_baseline', 'tier_augment', 'item_group_core', 'merge_instability', 'item_lockseq', 'item_snapshot', 'item_residue', 'gear_growth']
    },
    {
      id: 'merge_instability', category: 'equipment', no: 'G2', title: '叠格失稳',
      short: '叠格失败。',
      body: '叠格时晶格结构无法稳定成型。它是结构故障，不是玄学上的失败。',
      uses: ['失败判定在成功概率之后；失败时五件素材与星筹消耗，获得随机残晶。', '样机失败返还：扩增→协合 4–6 枚，协合→锐锋 8–12 枚；基础→扩增 100% 成功，不会失稳。'],
      related: ['merge_ge', 'item_snapshot', 'item_residue']
    },
    {
      id: 'item_lockseq', category: 'equipment', no: 'G3', title: '锁序片',
      short: '令本次叠格必定成功。',
      body: '叠格辅件。锁定本次叠格的产物序列，使本次必定成功。',
      uses: ['获取方式、消耗规则与适用阶位待定。'],
      related: ['merge_ge', 'item_snapshot']
    },
    {
      id: 'item_snapshot', category: 'equipment', no: 'G4', title: '快照匣',
      short: '失稳时返还五件装备。',
      body: '叠格辅件。叠格前保存装备快照；叠格失稳时按照快照还原五件原料。',
      uses: ['返还范围与消耗规则待定。'],
      related: ['merge_ge', 'item_lockseq']
    },
    {
      id: 'item_residue', category: 'equipment', no: 'G5', title: '残晶',
      short: '叠格失稳后的回收物。',
      body: '叠格失稳后回收的残余晶格材料。它是失败后的补偿，数量会随阶位和当次失稳情况变化。',
      uses: ['获得：扩增→协合失败得 4–6 枚；协合→锐锋失败得 8–12 枚。', '用途：在残晶工坊兑换淬光晶屑、低阶装备，以及一次性五阶Ⅰ型限定。'],
      related: ['merge_ge', 'merge_instability', 'residue_workshop', 'gear_growth']
    },
    {
      id: 'gear_growth', category: 'equipment', no: 'G6', title: '装备培养',
      short: '用淬光晶屑做 + 强化，用同名装备突破升星。',
      body: '每件装备初始为 +0、零星。强化与突破都会提高这件装备自身的基础效果；强化提升较小，升星提升较大。同种装备共享一套培养进度；强化与升星不会改变大阶，锐锋级及以上的型别也不会改变。',
      uses: [
        '强化上限按大阶：基准 +3、扩增 +5、协合 +7、锐锋 +10、枢核 +15、归序 +20。',
        '每次强化消耗淬光晶屑，数量为「大阶顺序 + 当前强化数」；每点强化使该装备基础效果 +3%。',
        '升星消耗同名装备：一星 1 件、二星 2 件、三星 4 件、四星 7 件、五星 10 件；每次保留 1 件基底。每星使基础效果 +15%，最高五星。',
        '强化与升星只放大该装备自身的效果，按整数向上取整；叠格把同种装备耗尽后，该种培养进度归零，产物不继承。'
      ],
      note: '每点 +3%、每星 +15% 与按大阶顺序计材料数是演示占位，不是最终平衡。',
      related: ['merge_ge', 'residue_workshop', 'tier_reorder']
    },
    {
      id: 'residue_workshop', category: 'equipment', no: 'G7', title: '残晶工坊',
      short: '用叠格失败得到的残晶兑换材料、装备与五阶Ⅰ型限定。',
      body: '装备页的残晶工坊提供三类兑换：升级材料、低级装备，以及只能兑换一次的第五级Ⅰ型。它让失败得到的残晶重新进入强化与升星循环。',
      uses: [
        '淬光晶屑：2 枚残晶换 1 枚，用于装备 + 强化。',
        '低级装备：全部基准级 12 枚残晶、扩增级 36 枚残晶，可重复兑换来凑同名升星素材。',
        '第五级限定：枢核级 · Ⅰ型「静潮记忆核」，180 枚残晶，仅可兑换一次。',
        '入口：装备页「残晶工坊」；叠格失败结算也提供直达入口。'
      ],
      note: '兑换价格、限量与材料消耗为演示占位。',
      related: ['item_residue', 'gear_growth', 'merge_ge', 'tier_pivot']
    },
    {
      id: 'gear_dismantle', category: 'equipment', no: 'G8', title: '装备分解',
      short: '分解 1 件装备，换回残晶/星筹或追忆。',
      body: '装备详情中可将 1 件持有装备分解回收。基准级、扩增级、协合级、锐锋级（第一至第四级）返还残晶与星筹；枢核级、归序级（第五、第六级）返还追忆。分解不是进化路线，不会把低阶装备变成高阶装备。',
      uses: [
        '基础回收：基准级 残晶2+星筹80；扩增级 残晶5+星筹220；协合级 残晶12+星筹560；锐锋级 残晶25+星筹1200；枢核级 追忆4；归序级 追忆12。',
        '培养加成：该种装备每 +1 使回收提高 3%，每星提高 15%，按整数向上取整。',
        '每次分解 1 件；已装备且仅剩 1 件时须先卸下。最后一件被分解后培养进度清零；还有同名副本时进度保留。',
        '低阶分解所得星筹记入资产账簿；高阶分解所得追忆同时增加可用追忆与累计追忆。'
      ],
      note: '第一至第四级给残晶与星筹、第五、六级给追忆为已定方向；具体数额与培养加成为暂填演示值。',
      related: ['item_residue', 'gear_growth', 'world_memory', 'currency_star']
    },
    {
      id: 'item_shadow_yore', category: 'equipment', no: 'I1', title: '昔日之影',
      short: '归序级 · Ⅱ型主核。',
      body: '一枚没有登记来源的影核。它的前任使用者已从档案中除名，只留下这种先于判断的余响。',
      uses: ['主核位。演示效果：生命稳态 +100、输出载荷 +28、校准精度 +10、概率容差 +2。', '归序级是六阶中的最高级，不在第一章普通掉落池；取得途径待后续章节接入。'],
      note: '名称已定；五条效果为演示占位，不是最终平衡。',
      related: ['tier_reorder', 'bag_drop', 'bag_pack']
    },
    {
      id: 'item_group_core', category: 'equipment', no: 'I2', title: '群序共鸣核',
      short: '协合级主核，可由叠格产出。',
      body: '由五件扩增级装备叠格得到的协合级主核。它把多组回路耦合在一起，不抢先，只让同一台机架上的部件一起响应。',
      uses: ['主核位。演示效果：输出载荷 +13、校准精度 +5、概率容差 +2。', '第一章 N10 首通奖励的随机协合级中可能掉落；也可由五件扩增级装备叠格产出。'],
      note: '协合级不设型；名称与数值仍是演示占位。',
      related: ['merge_ge', 'tier_synergy', 'bag_drop']
    },
    {
      id: 'item_fading_light_balance', category: 'equipment', no: 'I3', title: '逝光之衡',
      short: '归序级 · Ⅰ型副核。',
      body: '那些随岁月消散的光，并未真正湮灭。它拾取时序里淡去的辉痕，以此为尺，审阅追忆、校准整条世界链路。所有游离、错位的痕迹，都将在这片余晖下接受归序的终审。',
      uses: ['副核位。演示效果：输出载荷 +10、校准精度 +23、概率容差 +4。', '归序级是六阶中的最高大阶，不在第一章普通掉落池；取得途径待后续章节接入。'],
      note: '名称与介绍由用户提供；四条效果为演示占位，不是最终平衡。',
      related: ['tier_reorder', 'item_shadow_yore', 'bag_drop']
    },
    {
      id: 'item_firefly_core', category: 'equipment', no: 'I4', title: '萤火微核',
      short: '基准级主核（不设型）。',
      body: '设计它的人没打算让它上战场。这是一种低功率的入门主核，出厂额定只够维持机架最低限度的时序连续 —— 光从壳体缝隙里透出来，薄得像隔着一层纸的灯。',
      uses: ['主核位。基础效果：输出载荷 +2、生命稳态 +20。', '专属特效：战斗中生命 +18，第 1 回合命中率 +2%。', '第一章普通随机掉落池（基准级）。'],
      note: '名称与介绍由用户提供；基础数值与专属特效为演示占位。',
      related: ['tier_baseline', 'bag_drop', 'merge_ge']
    },
    {
      id: 'item_resonance_core', category: 'equipment', no: 'I5', title: '共鸣核',
      short: '扩增级主核（不设型）。',
      body: '一件几乎不做功的主核，只把各自跑时序的部件拉进同一个拍子。早期屏蔽不足，隔壁机架的拍子会从外壳透进来，于是它给出的第一条指令常常是 “先跟着响，再分清是谁”。',
      uses: ['主核位。基础效果：校准精度 +5、概率容差 +1。', '专属特效：命中率 +3%，暴击率 +2%。', '第一章普通随机掉落池（扩增级）；也能从基准级主核叠格升阶。'],
      note: '名称与介绍由用户提供；基础数值与专属特效为演示占位。',
      related: ['tier_augment', 'bag_drop', 'merge_ge']
    },
    {
      id: 'item_late_duet_core', category: 'equipment', no: 'I6', title: '迟鸣双腔',
      short: '协合级主核（不设型）。',
      body: '两块腔体上下叠着。上面那块是延迟腔，下面那块负责输出。灰蓝外壳，协合级刻线绕接缝一圈；线束要顺刻线方向走，反接也能通电，只是读数会跳。',
      uses: ['主核位。基础效果：输出载荷 +9、概率容差 +2。', '专属特效：战斗中攻击 +7；每场第一次暴击倍率 +18%。', 'N10 首通额外奖励的随机协合级之一；也能由扩增级主核叠格升阶。'],
      note: '名称与介绍由用户提供；基础数值与专属特效为演示占位。',
      related: ['tier_synergy', 'bag_drop', 'merge_ge']
    },
    {
      id: 'world_memory', category: 'world', no: 'W2', title: '追忆',
      short: '长期积累的稀有记录与资源。',
      body: '在履职、副本与重大事件中凝结成的稀有记忆记录。它是同一份职涯档案内的长期积累，也是高阶兑换与权限的凭证。',
      uses: ['累计追忆：历史获得总量，决定资格与装备位解锁。', '可用追忆：尚未花掉的部分，用于追忆晶序等消耗。'],
      note: '累计追忆只增不减；花掉可用追忆不会降低累计。',
      related: ['currency_dual']
    },
    {
      id: 'career_gate', category: 'career', no: 'C1', title: '晋升门槛',
      short: '通关进度到点，目标属性也达标。',
      body: '晋升不再消耗任何点数。要求两条：已经通关对应职等的副本关卡，且目标职位列出的每一项属性都在当前总属性上达标；装备加成计入。',
      uses: [
        '职等一 / 二 / 三分别要求已通关 N03 / N06 / N10。',
        '目标职位要求的每项属性都达标。',
        '属性按晋升当时的当前总属性检查，装备加成计入。',
        '晋升后不会因换装导致属性下降而降职。'
      ],
      note: '只能平级转任或竞聘下一职，不能越级。',
      related: ['career_network', 'career_entry']
    },
    {
      id: 'career_network', category: 'career', no: 'C2', title: '职位网',
      short: '五部门、各三个独立称号职位。',
      body: '衡序总署：录序员 → 核序官 → 衡序审议官。静渊档案厅：渊录员 → 密档官 → 静渊参事。穹理研院：研术员 → 观理师 → 穹理首席。异务通联署：通译员 → 异译官 → 异务参事。穹卫舰队：舰务员 → 分舰长 → 星域指挥。',
      uses: [
        '共同起点是初序官（联合指挥部直属），从那里可竞聘任意部门的起步职位。',
        '在同一职级可平级转任其他部门，也可跨部门竞聘下一职；不能越级。',
        '每个职位都有独立称号；界面不显示数字职级。'
      ],
      note: '当前职位网共 15 个部门职位；部门负责人与联合指挥部总指挥还没列入。',
      related: ['career_entry', 'career_gate']
    },
    {
      id: 'career_entry', category: 'career', no: 'C3', title: '初序官',
      short: '入档后的共同起点，联合指挥部直属。',
      body: '初序官是进入蓝星联合指挥部档案后的共同起点，不属于五个部门，也没有晋升门槛。你可以从这里开始了解职阶，再竞聘第一份部门职位。',
      uses: ['初始职位。', '不属于任一部门；从初序官可以竞聘任意一个部门的起步职位。'],
      note: '当前样机中先任初序官，之后才是部门职位。',
      related: ['career_network', 'career_gate']
    },
    {
      id: 'career_sources', category: 'career', no: 'C4', title: '副本内容',
      short: '副本、精英副本、世界 Boss。',
      body: '内容入口只有副本、精英副本、世界 Boss。当前开放的是第九区副本；后两者的入口保留，暂未开放。',
      uses: [
        '副本：第九区 · 铁人叛乱，线性 10 关，一关一关打。',
        '精英副本：后续的更高难度内容，当前未开放。',
        '世界 Boss：后期内容，当前未开放。'
      ],
      note: '副本主入口就是第九区；精英副本、世界 Boss 只保留未开放位置。',
      related: ['bag_drop', 'currency_dual', 'expedition_dossier']
    },
    {
      id: 'bag_pack', category: 'bag', no: 'B1', title: '背包',
      short: '收纳战前道具与副本掉落装备。',
      body: '背包是战前道具与掉落装备的归集处。它显示战前道具卡、下一场补给、当前持有的装备与最近掉落。初始没有任何装备，掉落会进入背包和装备页。',
      uses: [
        '点击任意战前道具卡，打开详情查看等级、介绍与作用。',
        '点击战利品里的装备条，跳到装备页查看该装备详情。',
        '下一场补给：已使用的道具会在这里列出，下一次关卡战斗带入。'
      ],
      note: '样机重置行动会保留已经掉进背包的装备与已用道具；完整 reset 才恢复初始。',
      related: ['bag_supply', 'bag_drop', 'item_shadow_yore']
    },
    {
      id: 'bag_supply', category: 'bag', no: 'B2', title: '战前道具',
      short: '只在下一场关卡战斗生效的补给。',
      body: '在背包详情中使用一件道具会扣 1 件，进入下一场补给；它只在下一次关卡战斗生效。同一场同种道具只带一份，不同道具可以同时准备。',
      uses: [
        '余息针剂：生命稳态 +120。',
        '折光贴片：校准精度 +5。',
        '回环凝胶：缓冲基线 +4。'
      ],
      note: '点「进入战斗」自动开打的瞬间清空准备并正式生效；还没进入战斗时准备仍在。效果不改人物永久属性。',
      related: ['bag_pack', 'bag_item_tier', 'expedition_node']
    },
    {
      id: 'bag_item_tier', category: 'bag', no: 'B3', title: '道具等级',
      short: '道具与装备共用六大阶；基准到协合不分型。',
      body: '道具等级沿用六大阶（基准级、扩增级、协合级、锐锋级、枢核级、归序级），作为稀有度、获取门槛与效果强弱的标示。基准级、扩增级、协合级不设Ⅰ/Ⅱ/Ⅲ型；从锐锋级起才分型。道具不能叠格。',
      uses: [
        '当前三种道具：余息针剂 基准级；折光贴片 基准级；回环凝胶 扩增级。三者均不设型。',
        '背包道具卡与详情弹窗都同时显示大阶与等阶刻度；锐锋级起才会另显示Ⅰ/Ⅱ/Ⅲ型。'
      ],
      note: '当前分级是演示值，不是最终数值。',
      related: ['bag_supply', 'tier_baseline', 'tier_augment']
    },
    {
      id: 'bag_drop', category: 'bag', no: 'B4', title: '装备掉落',
      short: '每次通关必掉 1 件：基准级 80% / 扩增级 20%。',
      body: '副本关卡确认战果后，每次必掉 1 件装备。先独立随机大阶（基准级 80% / 扩增级 20%），再在本级里随机具体装备；可能重复，不按顺序。N10 旧锅炉房首通额外给 1 件随机协合级。',
      uses: [
        '第一章 (N01–N10) 常驻掉落只有基准级与扩增级，协合级及以上不在普通掉落池。',
        '同级内各件等概率；同一件会重复，重复件用于升星、叠格与分解。',
        '关卡胜利但未确认、或中途关闭，不会掉落装备。',
        '初始库存为空，所有装备只能通过副本掉落获得；每次通关还另给该关星筹。N10 首通额外随机协合级 1 件。'
      ],
      note: '80% / 20% 与同级等概率是当前演示值；没有保底、没有顺序、没有“下一件”。',
      related: ['bag_pack', 'item_shadow_yore', 'tier_baseline', 'tier_augment']
    },
    {
      id: 'expedition_dossier', category: 'expedition', no: 'X1', title: '副本',
      short: '直线排列的十个关卡。',
      body: '当前副本是《第九区 · 铁人叛乱》，共 10 关。关卡按顺序逐关解锁，点开一关只显示这一关。',
      uses: [
        '初始只开放 N01；通关一关后才解锁下一关。',
        '点关卡查看对手、敌方战技与掉落，再进入关卡战斗。',
        '通完 N10 旧锅炉房即十关全部通关。'
      ],
      note: '关卡名、对手与数值都是结构试排，不是剧情正文或最终平衡。',
      related: ['expedition_node', 'currency_star', 'career_sources']
    },
    {
      id: 'expedition_node', category: 'expedition', no: 'X2', title: '关卡战斗',
      short: '自动战斗；进入关卡后自动打完。',
      body: '副本按顺序一关一关打。点开一个关卡只显示这一关；点「进入战斗」后，系统按当前装备的属性快照自动完成整场：每场自动使用全部预判次数，其余普通出手。没有手动三行动。胜利后还要点「确认战果」，这一关才会通关并解锁下一关。',
      uses: [
        '命中率 = 40% + (校准精度 − 偏移余量) ÷ 2，限制 15–95%；机动幅值高者先结算。',
        '伤害 = 输出载荷 − 对方缓冲基线；暴击率 = 基础 5% + 概率容差 × 2%，暴击伤害 ×1.5。',
        '预判：每场自动用 2 次，命中率 +12，命中后伤害 ×1.25 并打断蓄势。'
      ],
      note: '失败、未确认或中途关闭都不会完成关卡；跨关卡损耗与疗养未接入。',
      related: ['expedition_dossier', 'hp', 'output', 'calibration']
    },
    {
      id: 'currency_star', category: 'expedition', no: 'X3', title: '星筹',
      short: '通用货币。',
      body: '星筹是蓝星联合指挥部体系里的通用结算单位。它用于常规周转与之后的商店、物价表、采购等支出；当前样机主要验证副本关卡酬劳入账。',
      uses: [
        '当前来源：副本关卡胜利并确认战果后的星筹酬劳。',
        '不充值，不与追忆互兑。',
        '样机初始余额 12,840；支出出口尚未接入。'
      ],
      note: '关卡酬劳从 80 到 320 不等，都是演示值。',
      related: ['currency_dual', 'world_memory', 'expedition_dossier']
    },
    {
      id: 'currency_dual', category: 'expedition', no: 'X4', title: '双货币',
      short: '星筹是通用货币，可用追忆是稀有货币。',
      body: '当前有两套货币：星筹负责通用结算，可用追忆负责稀有兑换。累计追忆与可用追忆分开计数；累计追忆只决定资格与门槛，它本身不花。',
      uses: [
        '不互兑：星筹不能换追忆，追忆也不能折算回星筹。',
        '不充值：没有真钱购买的货币。',
        '累计追忆只增不减；可用追忆才是能花的部分。'
      ],
      note: '可用追忆作稀有货币，不再另造第三套稀有货币。',
      related: ['currency_star', 'world_memory']
    },
    {
      id: 'guide_onboarding', category: 'guide', no: 'N1', title: '入职指引',
      short: '首次进入自动弹出的四步上手清单。',
      body: '入职指引是新手进入样机时看到的目标清单。它用四步把当前循环串起来：认识装备 → 使用战前道具 → 完成并确认副本关卡 → 查看职阶门槛。',
      uses: [
        '四步顺序不强制；实际操作完成后，对应项会自动打勾。',
        '顶栏「指引 0/4」旁的计数随进度更新，可随时重开。',
        '可用关闭按钮、遮罩或 Esc 关闭；完成后显示后续循环建议。'
      ],
      note: '自动弹窗只在页面全新载入时出现；样机内部 reset 不强行重开。',
      related: ['bag_pack', 'expedition_dossier', 'career_network', 'item_shadow_yore']
    }
  ];

  const CODEX_BY_ID = Object.fromEntries(CODEX_ENTRIES.map((entry) => [entry.id, entry]));

  /* ============================================================
     副本 · 第九区（直线关卡 · 一关一关打）
     这是结构样机：关卡名、数值和产出均为演示，不写剧情正文。
     ============================================================ */

  const EXPEDITION = {
  "volume": "副本 · 第九区",
  "title": "铁人叛乱",
  "nodes": [
    {
      "id": "N01",
      "name": "东南入口",
      "gist": "第九区的第一道入口。击败入口巡哨，才能继续向里走。",
      "foe": {
        "name": "入口巡哨",
        "hp": 96,
        "output": 88,
        "buffer": 4,
        "mobility": 8,
        "calibration": 50,
        "evasion": 4,
        "tolerance": 1
      },
      "bounty": 80
    },
    {
      "id": "N02",
      "name": "旧配电站",
      "gist": "旧供电回路还在带负荷。配电守备守着这里。",
      "foe": {
        "name": "配电守备",
        "hp": 160,
        "output": 140,
        "buffer": 5,
        "mobility": 8,
        "calibration": 52,
        "evasion": 4,
        "tolerance": 1
      },
      "bounty": 90
    },
    {
      "id": "N03",
      "name": "数据中继",
      "gist": "数据中继是第九区的通信节点。中继守备在此值守。",
      "foe": {
        "name": "中继守备",
        "hp": 120,
        "output": 108,
        "buffer": 6,
        "mobility": 9,
        "calibration": 54,
        "evasion": 5,
        "tolerance": 2
      },
      "bounty": 120
    },
    {
      "id": "N04",
      "name": "铁人工坊",
      "gist": "修造与改装铁人的工坊。工坊守卫挡住了通道。",
      "foe": {
        "name": "工坊守卫",
        "hp": 156,
        "output": 112,
        "buffer": 7,
        "mobility": 10,
        "calibration": 58,
        "evasion": 5,
        "tolerance": 2
      },
      "bounty": 160
    },
    {
      "id": "N05",
      "name": "第七居民楼",
      "gist": "仍有人住的居民楼。现场阻力会阻止你继续调查。",
      "foe": {
        "name": "现场阻力",
        "hp": 120,
        "output": 104,
        "buffer": 6,
        "mobility": 9,
        "calibration": 54,
        "evasion": 5,
        "tolerance": 2
      },
      "bounty": 100
    },
    {
      "id": "N06",
      "name": "废料场",
      "gist": "旧零件与废料堆在这里。废料场守卫不会轻易让路。",
      "foe": {
        "name": "废料场守卫",
        "hp": 108,
        "output": 96,
        "buffer": 5,
        "mobility": 8,
        "calibration": 52,
        "evasion": 4,
        "tolerance": 1
      },
      "bounty": 90
    },
    {
      "id": "N07",
      "name": "广播塔",
      "gist": "第九区内部广播的发射端。广播塔守备守着这里。",
      "foe": {
        "name": "广播塔守备",
        "hp": 126,
        "output": 104,
        "buffer": 6,
        "mobility": 10,
        "calibration": 56,
        "evasion": 6,
        "tolerance": 2
      },
      "bounty": 130
    },
    {
      "id": "N08",
      "name": "铁人集会所",
      "gist": "铁人集聚与换班的地方。集会所守卫是这里的战力。",
      "foe": {
        "name": "集会所守卫",
        "hp": 180,
        "output": 120,
        "buffer": 8,
        "mobility": 13,
        "calibration": 62,
        "evasion": 6,
        "tolerance": 3
      },
      "bounty": 220
    },
    {
      "id": "N09",
      "name": "地下管廊",
      "gist": "通往第九区深处的地下管廊。管廊巡哨守在这里。",
      "foe": {
        "name": "管廊巡哨",
        "hp": 126,
        "output": 120,
        "buffer": 6,
        "mobility": 10,
        "calibration": 56,
        "evasion": 7,
        "tolerance": 2
      },
      "bounty": 110
    },
    {
      "id": "N10",
      "name": "旧锅炉房",
      "gist": "旧锅炉房深处是旧指挥机。指挥核心会进行最后抵抗。",
      "foe": {
        "name": "指挥核心",
        "hp": 210,
        "output": 136,
        "buffer": 9,
        "mobility": 13,
        "calibration": 66,
        "evasion": 7,
        "tolerance": 4
      },
      "bounty": 320
    }
  ]
};

  const EXPEDITION_BY_ID = Object.fromEntries(EXPEDITION.nodes.map((node) => [node.id, node]));
  const FOE_TACTICS = {
    N01: { kind: 'charge', name: '巡哨示警', first: 3, every: 4, mult: 1.6 },
    N02: { kind: 'charge', name: '过载放电', first: 2, every: 4, mult: 1.7 },
    N03: { kind: 'interference', name: '信号干扰', amount: 15 },
    N04: { kind: 'shield', name: '工坊护板', first: 2, every: 4, ratio: 0.18 },
    N05: { kind: 'shield', name: '人群掩护', first: 2, every: 4, ratio: 0.15 },
    N06: { kind: 'charge', name: '废料冲砸', first: 2, every: 4, mult: 1.7 },
    N07: { kind: 'interference', name: '回声干扰', amount: 15 },
    N08: { kind: 'charge', name: '集结重压', first: 2, every: 3, mult: 1.8 },
    N09: { kind: 'charge', name: '管廊伏击', first: 1, every: 4, mult: 1.6 },
    N10: { kind: 'charge', name: '总攻指令', first: 2, every: 3, mult: 1.9 }
  };
  const EXP_STATE_LABEL = { available: '可挑战', locked: '未解锁', done: '已通关' };

  /* ============================================================
     状态
     ============================================================ */

  function hashToView() {
    const view = window.location.hash.slice(1);
    return ['character', 'equipment', 'bag', 'career', 'expedition'].includes(view) ? view : 'character';
  }

  function hasSeenFirstRunGuide() {
    try {
      return window.localStorage.getItem(GUIDE_SEEN_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  }

  function rememberFirstRunGuideSeen() {
    try {
      window.localStorage.setItem(GUIDE_SEEN_STORAGE_KEY, '1');
    } catch {
      /* file:// or privacy modes may disable localStorage; the topbar guide remains available. */
    }
  }

  function readTermMode() {
    try {
      return window.localStorage.getItem(TERM_MODE_STORAGE_KEY) === 'pro' ? 'pro' : 'plain';
    } catch {
      return 'plain';
    }
  }

  function rememberTermMode(mode) {
    try {
      window.localStorage.setItem(TERM_MODE_STORAGE_KEY, mode === 'pro' ? 'pro' : 'plain');
    } catch {
      /* file:// or privacy modes may disable localStorage; the in-session toggle still works. */
    }
  }

  function initialState() {
    return {
      view: hashToView(),
      equipped: { ...INITIAL_EQUIPPED },
      inventory: { ...INITIAL_ITEM_COUNTS },
      selectedSlot: 'core',
      filter: 'all',
      selectedItem: null,
      phoneCharacterPane: 'stats',
      phoneEquipPane: 'slots',
      memoryTotal: INITIAL_MEMORY_TOTAL,
      memoryAvailable: INITIAL_MEMORY_AVAILABLE,
      codex: { open: false, category: 'all', query: '', entryId: 'hp' },
      merge: { open: false, tier: 'baseline', selected: [], rolls: 0, lastResult: null },
      expedition: { selectedNode: 'N01', done: [], clears: {} },
      battle: null,
      currency: { star: INITIAL_STAR_COINS },
      currencyLedger: [],
      residue: 0,
      synthesisSpent: 0,
      upgradeMaterials: 0,
      growth: Object.fromEntries(ITEMS.map((item) => [item.id, { plus: 0, stars: 0 }])),
      residueShopOpen: false,
      residueShopPurchased: {},
      gearPreview: null,
      dismantleConfirmId: null,
      currencyLedgerOpen: false,
      bagItemDetailId: null,
      career: { positionId: CAREER_START_POSITION_ID, selectedPositionId: CAREER_START_POSITION_ID, history: [] },
      bag: { consumables: { ...INITIAL_CONSUMABLES }, prepared: [], gear: { ...INITIAL_EXTRA_GEAR }, rolls: 0, log: [] },
      tutorial: { open: false, welcomeDismissed: hasSeenFirstRunGuide(), flags: { equipment: false, item: false, node: false, career: false } },
      reward: null,
      termMode: readTermMode()
    };
  }

  let state = initialState();
  let previousFocus = null;
  let gearPreviewReturnFocus = null;
  let toastTimer = null;

  const root = document.getElementById('viewRoot');
  const shell = document.querySelector('.shell');
  const codexBackdrop = document.getElementById('codexBackdrop');
  const codexPanel = document.getElementById('codexPanel');
  const codexSearch = document.getElementById('codexSearch');
  const codexCats = document.getElementById('codexCats');
  const codexCount = document.getElementById('codexCount');
  const codexList = document.getElementById('codexList');
  const codexEntry = document.getElementById('codexEntry');
  const codexBtn = document.getElementById('codexBtn');
  const mergeBackdrop = document.getElementById('mergeBackdrop');
  const mergePanel = document.getElementById('mergePanel');
  const mergeTierTabs = document.getElementById('mergeTierTabs');
  const mergeItems = document.getElementById('mergeItems');
  const mergeResult = document.getElementById('mergeResult');
  const residueShopBackdrop = document.getElementById('residueShopBackdrop');
  const residueShopPanel = document.getElementById('residueShopPanel');
  const residueShopBody = document.getElementById('residueShopBody');
  const gearPreviewBackdrop = document.getElementById('gearPreviewBackdrop');
  const gearPreviewPanel = document.getElementById('gearPreviewPanel');
  const gearPreviewBody = document.getElementById('gearPreviewBody');
  const battleBackdrop = document.getElementById('battleBackdrop');
  const battlePanel = document.getElementById('battlePanel');
  const battleTitle = document.getElementById('battleTitle');
  const battleKicker = document.getElementById('battleKicker');
  const battleBody = document.getElementById('battleBody');
  const battleGearSlot = document.getElementById('battleGearSlot');
  const rewardBackdrop = document.getElementById('rewardBackdrop');
  const rewardPanel = document.getElementById('rewardPanel');
  const rewardBody = document.getElementById('rewardBody');
  const walletBtn = document.getElementById('walletBtn');
  const walletStar = document.getElementById('walletStar');
  const walletMemory = document.getElementById('walletMemory');
  const currencyBackdrop = document.getElementById('currencyBackdrop');
  const currencyPanel = document.getElementById('currencyPanel');
  const currencyBody = document.getElementById('currencyBody');
  const bagItemBackdrop = document.getElementById('bagItemBackdrop');
  const bagItemPanel = document.getElementById('bagItemPanel');
  const bagItemTitle = document.getElementById('bagItemTitle');
  const bagItemBody = document.getElementById('bagItemBody');
  const guideBackdrop = document.getElementById('guideBackdrop');
  const guidePanel = document.getElementById('guidePanel');
  const guideBody = document.getElementById('guideBody');
  const guideBtn = document.getElementById('guideBtn');
  const guideCount = document.getElementById('guideCount');
  const termToggle = document.getElementById('termToggle');
  const termToggleValue = document.getElementById('termToggleValue');
  const toast = document.getElementById('toast');

  /* ============================================================
     小工具
     ============================================================ */

  const escapeHTML = (value) => String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');

  const slotGlyph = (slotId) => {
    const glyphs = {
      core: '<path d="M12 3 21 12 12 21 3 12Z"/><path d="M12 8 16 12 12 16 8 12Z"/>',
      aux: '<rect x="4" y="4" width="8.5" height="8.5"/><rect x="11.5" y="11.5" width="8.5" height="8.5"/>',
      guard: '<path d="M12 3 19 6v5c0 4.5-3 7.5-7 10-4-2.5-7-5.5-7-10V6Z"/>',
      sense: '<circle cx="12" cy="12" r="7"/><path d="M12 3v4M12 17v4M3 12h4M17 12h4"/><circle cx="12" cy="12" r="1.8"/>',
      move: '<path d="M4 8 12 4l8 4-8 4Z"/><path d="m4 12 8 4 8-4M4 16l8 4 8-4"/>',
      sigil: '<path d="M12 3 19 7v10l-7 4-7-4V7Z"/><path d="M9 12h6M12 9v6"/>',
      memory1: '<path d="M12 3 21 12 12 21 3 12Z"/><path d="M12 8v8M8 12h8"/>',
      memory2: '<path d="M12 3 21 12 12 21 3 12Z"/><path d="M12 8v8M8 12h8"/><circle cx="12" cy="12" r="1.2"/>'
    };
    return `<svg class="slot-glyph" viewBox="0 0 24 24" aria-hidden="true">${glyphs[slotId] || ''}</svg>`;
  };

  const originalTermText = new WeakMap();

  function plainTermText(value) {
    return String(value).replace(PLAIN_TERM_RE, (word) => PLAIN_TERM_MAP[word]);
  }

  function localizeTermTextNode(node) {
    let original = originalTermText.get(node);
    if (original === undefined) {
      original = node.nodeValue;
      originalTermText.set(node, original);
    }
    const next = state.termMode === 'pro' ? original : plainTermText(original);
    if (node.nodeValue !== next) node.nodeValue = next;
  }

  function localizeTerms(container = document.body) {
    if (!container) return;
    const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const parent = node.parentElement;
        if (!parent) return NodeFilter.FILTER_REJECT;
        if (parent.closest('script, style, textarea, option')) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    for (const node of nodes) localizeTermTextNode(node);
  }

  const formatNumber = (attr, value) => `${value}${attr.unit || ''}`;
  const formatInteger = (value) => Number(value).toLocaleString('en-US');

  const formatAttrValue = (attr, value) => {
    if (attr.cap) return `${value} / ${attr.cap}`;
    return formatNumber(attr, value);
  };

  const tierHasTypes = (tierId) => (TIER_BY_ID[tierId]?.order || 0) >= 4;
  const itemTypeLabel = (item) => (item && tierHasTypes(item.tier) && item.type ? TYPES[item.type].label : '');
  const itemTierText = (item) => {
    const typeLabel = itemTypeLabel(item);
    return `${TIER_BY_ID[item.tier].name}${typeLabel ? ` · ${typeLabel}` : ''}`;
  };

  const tierPipsHTML = (tierOrder) => `<span class="tier-pips" aria-hidden="true">${
    Array.from({ length: 6 }, (_, index) => `<i${index < tierOrder ? ' class="is-on"' : ''}></i>`).join('')
  }</span>`;

  const countUnlockedSlots = () => SLOTS.filter(isSlotUnlocked).length;

  function isSlotUnlocked(slot) {
    return !slot.threshold || state.memoryTotal >= slot.threshold;
  }

  function gearGrowth(itemId) {
    if (!state.growth[itemId]) state.growth[itemId] = { plus: 0, stars: 0 };
    return state.growth[itemId];
  }

  function resetGearGrowth(itemId) {
    state.growth[itemId] = { plus: 0, stars: 0 };
  }

  function enhanceCap(item) {
    return ENHANCE_CAP_BY_ORDER[TIER_BY_ID[item.tier].order] || 0;
  }

  function enhanceMaterialCost(item) {
    const growth = gearGrowth(item.id);
    return TIER_BY_ID[item.tier].order + growth.plus;
  }

  function starUpCost(item) {
    const growth = gearGrowth(item.id);
    return growth.stars >= STAR_UP_COSTS.length ? null : STAR_UP_COSTS[growth.stars];
  }

  function effectiveEffects(item) {
    const growth = gearGrowth(item.id);
    const multiplier = 1 + growth.plus * ENHANCE_PLUS_BONUS + growth.stars * ENHANCE_STAR_BONUS;
    return Object.fromEntries(
      Object.entries(item.effects).map(([attrId, value]) => [attrId, Math.ceil(value * multiplier)])
    );
  }

  function dismantleReward(item) {
    const base = DISMANTLE_BASE_REWARDS[item.tier];
    if (!base) return { residue: 0, star: 0, memory: 0 };
    const growth = gearGrowth(item.id);
    const multiplier = 1 + growth.plus * ENHANCE_PLUS_BONUS + growth.stars * ENHANCE_STAR_BONUS;
    return {
      residue: base.residue ? Math.ceil(base.residue * multiplier) : 0,
      star: base.star ? Math.ceil(base.star * multiplier) : 0,
      memory: base.memory ? Math.ceil(base.memory * multiplier) : 0
    };
  }

  function dismantleRewardText(reward) {
    const parts = [];
    if (reward.residue) parts.push(`残晶 +${formatInteger(reward.residue)}`);
    if (reward.star) parts.push(`星筹 +${formatInteger(reward.star)}`);
    if (reward.memory) parts.push(`追忆 +${formatInteger(reward.memory)}`);
    return parts.join(' · ');
  }

  function dismantleBlocked(item) {
    return state.equipped[item.slot] === item.id && inventoryCount(item.id) <= 1;
  }

  function computeTotals(equipped = state.equipped) {
    const totals = {};
    for (const attr of ATTRS) totals[attr.id] = attr.base;
    for (const itemId of Object.values(equipped)) {
      if (!itemId) continue;
      const item = ITEM_BY_ID[itemId];
      if (!item) continue;
      for (const [attrId, value] of Object.entries(effectiveEffects(item))) {
        if (attrId in totals) totals[attrId] += value;
      }
    }
    return totals;
  }

  function previewTotalsFor(itemId) {
    const item = ITEM_BY_ID[itemId];
    if (!item) return computeTotals();
    const next = { ...state.equipped, [item.slot]: itemId };
    return computeTotals(next);
  }

  function inventoryCount(itemId) {
    return state.inventory[itemId] || 0;
  }

  function ownedGearKinds() {
    return ITEMS.filter((item) => inventoryCount(item.id) > 0).length;
  }

  function syncBagGearExtras() {
    const extras = {};
    for (const item of ITEMS) {
      const extra = inventoryCount(item.id) - 1;
      if (extra > 0) extras[item.id] = extra;
    }
    state.bag.gear = extras;
  }

  function sortedInventory() {
    const available = ITEMS.filter((item) => inventoryCount(item.id) > 0);
    const filtered = state.filter === 'all' ? available : available.filter((item) => item.slot === state.filter);
    return [...filtered].sort((a, b) => {
      const slotDiff = (SLOT_ORDER[a.slot] ?? 99) - (SLOT_ORDER[b.slot] ?? 99);
      if (slotDiff) return slotDiff;
      const tierDiff = TIER_BY_ID[b.tier].order - TIER_BY_ID[a.tier].order;
      if (tierDiff) return tierDiff;
      return a.name.localeCompare(b.name, 'zh-Hans-CN');
    });
  }

  function currentItemForSlot(slotId) {
    return state.equipped[slotId] ? ITEM_BY_ID[state.equipped[slotId]] : null;
  }

  function firstItemForSlot(slotId) {
    return sortedInventoryBySlot(slotId)[0] || null;
  }

  function sortedInventoryBySlot(slotId) {
    return ITEMS
      .filter((item) => item.slot === slotId && inventoryCount(item.id) > 0)
      .sort((a, b) => TIER_BY_ID[b.tier].order - TIER_BY_ID[a.tier].order);
  }

  function currentComparisonSnapshot(item) {
    const currentTotals = computeTotals();
    const nextTotals = previewTotalsFor(item.id);
    return ATTR_ORDER
      .filter((attrId) => nextTotals[attrId] !== currentTotals[attrId])
      .map((attrId) => ({
        attr: ATTR_BY_ID[attrId],
        before: currentTotals[attrId],
        after: nextTotals[attrId]
      }));
  }

  /* ---------- 副本：一条直线，按顺序一关一关打 ---------- */

  function expeditionDoneSet() {
    return new Set(state.expedition.done);
  }

  function expeditionNextNode() {
    return EXPEDITION.nodes.find((node) => !state.expedition.done.includes(node.id)) || null;
  }

  function expeditionNodeState(node) {
    if (state.expedition.done.includes(node.id)) return 'done';
    const next = expeditionNextNode();
    return next && next.id === node.id ? 'available' : 'locked';
  }

  function expeditionNodeRef(id) {
    const node = EXPEDITION_BY_ID[id];
    return node ? `${id} ${node.name}` : id;
  }

  function expeditionCanClose() {
    return state.expedition.done.includes('N10');
  }

  function addStarCurrency(amount, label, kind = '') {
    state.currency.star += amount;
    const entry = { currency: 'star', amount, label };
    if (kind) entry.kind = kind;
    state.currencyLedger.unshift(entry);
    if (state.currencyLedger.length > 24) state.currencyLedger.length = 24;
  }

  /* ---------- 关卡自动战斗与战前推演 ---------- */

  const BATTLE_MAX_ROUNDS = 12;
  const BATTLE_PRECOG_CHARGES = 2;
  const BATTLE_PRECOG_BONUS = 12;
  const BATTLE_PRECOG_MULT = 1.25;
  const BATTLE_CRIT_BASE = 5;
  const BATTLE_CRIT_PER_TOLERANCE = 2;
  const BATTLE_CRIT_MULT = 1.5;
  const BATTLE_GUARD_HALF = 2;
  const BATTLE_GUARD_BASE_REDUCTION = 0.5;

  function battleHitThreshold(attacker, defender, bonus = 0) {
    return Math.max(15, Math.min(95, 40 + Math.round((attacker.calibration - defender.evasion) / 2) + bonus));
  }

  function battleCritChance(attacker) {
    return Math.max(5, Math.min(60, BATTLE_CRIT_BASE + attacker.tolerance * BATTLE_CRIT_PER_TOLERANCE));
  }

  function battlePlayerHitChance(battle, bonus = 0) {
    const mods = battle.gear?.mods || {};
    const firstRound = battle.round === 1 ? (mods.firstRoundHit || 0) : 0;
    const missRecovery = battle.gear?.missRecoveryReady ? (mods.missRecoveryHitBonus || 0) : 0;
    const interference = battle.player.hitPenalty || 0;
    return Math.max(15, Math.min(95, battleHitThreshold(battle.player, battle.foe, bonus) + (mods.hitChanceBonus || 0) + firstRound + missRecovery - interference));
  }

  function battlePlayerCritChance(battle) {
    const mods = battle.gear?.mods || {};
    const firstRound = battle.round === 1 ? (mods.firstRoundCrit || 0) : 0;
    return Math.max(5, Math.min(60, battleCritChance(battle.player) + (mods.critChanceBonus || 0) + firstRound));
  }

  function battleGuardReduction(battle) {
    return Math.min(0.9, BATTLE_GUARD_BASE_REDUCTION + (battle.gear?.mods?.guardReductionBonus || 0));
  }

  function battleGuardDamage(battle, damage) {
    return Math.ceil(damage * (1 - battleGuardReduction(battle)));
  }

  function battleDamage(attacker, defender) {
    return Math.max(1, attacker.output - defender.buffer);
  }

  function battleRoller(seed) {
    let value = seed >>> 0;
    return () => {
      value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
      return 1 + Math.floor((value / 4294967296) * 100);
    };
  }

  function battleTacticText(tactic) {
    if (!tactic) return '';
    if (tactic.kind === 'charge') {
      const rounds = [];
      for (let round = tactic.first; round <= BATTLE_MAX_ROUNDS; round += tactic.every) rounds.push(round);
      return `第 ${rounds.join('、')} 回合蓄势：当回合不进行普通攻击；下一回合若未被预判命中打断，将发动 ${tactic.mult} 倍重击。打断后，对手当回合无法行动。`;
    }
    if (tactic.kind === 'shield') {
      const rounds = [];
      for (let round = tactic.first; round <= BATTLE_MAX_ROUNDS; round += tactic.every) rounds.push(round);
      return `第 ${rounds.join('、')} 回合获得相当于最大稳态 ${Math.round(tactic.ratio * 100)}% 的护盾（取较高值，不叠加）；护盾先吸收稳态损耗。`;
    }
    if (tactic.kind === 'interference') {
      return `普通攻击命中后，令你下一次攻击命中率 −${tactic.amount}%（只影响一次，守势不消耗）。`;
    }
    return '';
  }

  function battleTacticTriggered(tactic, round) {
    return Boolean(tactic && tactic.first && round >= tactic.first && (round - tactic.first) % tactic.every === 0);
  }

  function battleApplyDamage(target, damage) {
    const absorbed = Math.min(Math.max(0, target.shield || 0), damage);
    target.shield = Math.max(0, (target.shield || 0) - absorbed);
    const hpDamage = damage - absorbed;
    target.hp = Math.max(0, target.hp - hpDamage);
    return { absorbed, hpDamage };
  }

  function buildBattlePlan(node) {
    const totals = computeTotals();
    const statMods = { hp: 0, output: 0, buffer: 0, mobility: 0, calibration: 0, evasion: 0, tolerance: 0 };
    const preparedIds = [...(state.bag?.prepared || [])];
    for (const itemId of preparedIds) {
      const consumable = CONSUMABLE_BY_ID[itemId];
      if (!consumable) continue;
      for (const [attrId, value] of Object.entries(consumable.bonus)) {
        if (attrId in statMods) statMods[attrId] += value;
      }
    }
    const preparedNames = preparedIds.map((itemId) => CONSUMABLE_BY_ID[itemId]?.name).filter(Boolean);
    const gear = equippedBattleGear();
    const hpMax = totals.hp + statMods.hp + (gear.mods.hpBonus || 0);
    const playerStart = {
      name: '你',
      hpMax,
      hp: hpMax,
      output: totals.output + statMods.output + (gear.mods.attackBonus || 0),
      buffer: totals.buffer + statMods.buffer,
      mobility: totals.mobility + statMods.mobility,
      calibration: totals.calibration + statMods.calibration,
      evasion: totals.evasion + statMods.evasion,
      tolerance: totals.tolerance + statMods.tolerance,
      hitPenalty: 0
    };
    const foeStart = {
      name: node.foe.name,
      hpMax: node.foe.hp,
      hp: node.foe.hp,
      output: node.foe.output,
      buffer: node.foe.buffer,
      mobility: node.foe.mobility,
      calibration: node.foe.calibration,
      evasion: node.foe.evasion,
      tolerance: node.foe.tolerance,
      shield: 0,
      charging: false,
      chargeStartedRound: 0,
      chargeInterruptedRound: 0
    };
    const tactic = FOE_TACTICS[node.id] || null;
    const tacticText = battleTacticText(tactic);
    const player = { ...playerStart };
    const foe = { ...foeStart };
    const roller = battleRoller((parseInt(node.id.slice(1), 10) * 9973 + 17) >>> 0);
    const events = [];
    const stats = { critHits: 0, foeCritHits: 0, precogHits: 0, interrupts: 0, heavyHits: 0, shieldAbsorbed: 0, interferenceHits: 0, guardUses: 0, gearTriggers: 0 };
    let outcome = null;
    let rounds = 0;
    let round = 0;
    const battleRef = {
      player, foe, gear, stats, round: 0,
      precogLeft: BATTLE_PRECOG_CHARGES, precogMax: BATTLE_PRECOG_CHARGES
    };
    const snapshot = () => ({
      playerHp: player.hp, foeHp: foe.hp, playerPrecog: battleRef.precogLeft,
      foeShield: foe.shield || 0, foeCharging: Boolean(foe.charging)
    });
    const playerFirst = player.mobility >= foe.mobility;

    /* 本函数的自动策略只用于战前推演 / 平衡基准：
       预判次数还有就用预判，否则普通出手；不使用守势。 */
    const foeTurn = (guarding = false) => {
      if (foe.chargeInterruptedRound === round) {
        foe.chargeInterruptedRound = 0;
        return;
      }
      if (foe.charging) {
        if (foe.chargeStartedRound === round) return;
        foe.charging = false;
        const threshold = battleHitThreshold(foe, player);
        const roll = roller();
        if (roll <= threshold) {
          const before = player.hp;
          const normalDamage = battleDamage(foe, player);
          let damage = Math.ceil(normalDamage * tactic.mult);
          if (guarding) damage = battleGuardDamage(battleRef, damage);
          battleApplyDamage(player, damage);
          stats.heavyHits += 1;
          events.push({
            kind: 'heavy', side: 'foe', round,
            text: `命中率 ${threshold}%，掷出 ${roll} → 「${tactic.name}」重击命中；输出载荷 ${foe.output} − 你的缓冲基线 ${player.buffer} = ${normalDamage}，重击 ×${tactic.mult} → ${Math.ceil(normalDamage * tactic.mult)}${guarding ? `；守势减免 → ${damage}` : ''}；你 ${before} → ${player.hp}`,
            ...snapshot()
          });
        } else {
          events.push({ kind: 'miss', side: 'foe', round, text: `命中率 ${threshold}%，掷出 ${roll} →「${tactic.name}」重击落空`, ...snapshot() });
        }
        return;
      }
      const threshold = battleHitThreshold(foe, player);
      const roll = roller();
      if (roll <= threshold) {
        const critChance = battleCritChance(foe);
        const critRoll = roller();
        const critical = critRoll <= critChance;
        const before = player.hp;
        const normalDamage = battleDamage(foe, player);
        let damage = critical ? Math.ceil(normalDamage * BATTLE_CRIT_MULT) : normalDamage;
        if (guarding) damage = battleGuardDamage(battleRef, damage);
        battleApplyDamage(player, damage);
        if (critical) stats.foeCritHits += 1;
        let interferenceText = '';
        if (tactic?.kind === 'interference') {
          player.hitPenalty = Math.max(player.hitPenalty || 0, tactic.amount);
          stats.interferenceHits += 1;
          interferenceText = `；「${tactic.name}」使你下一次攻击命中率 −${tactic.amount}%`;
        }
        events.push({
          kind: critical ? 'crit' : 'hit', side: 'foe', round,
          text: `命中率 ${threshold}%，掷出 ${roll} → ${critical ? `暴击率 ${critChance}%，掷出 ${critRoll} → 暴击` : '命中'}；输出载荷 ${foe.output} − 你的缓冲基线 ${player.buffer} = ${normalDamage}${critical ? `，暴击 ×1.5 → ${Math.ceil(normalDamage * BATTLE_CRIT_MULT)}` : ''}${guarding ? `；守势减免 → ${damage}` : ''}；你 ${before} → ${player.hp}${interferenceText}`,
          ...snapshot()
        });
      } else {
        events.push({ kind: 'miss', side: 'foe', round, text: `命中率 ${threshold}%，掷出 ${roll} → 落空`, ...snapshot() });
      }
    };

    for (round = 1; round <= BATTLE_MAX_ROUNDS && !outcome; round += 1) {
      rounds = round;
      battleRef.round = round;
      foe.chargeInterruptedRound = 0;
      events.push({ kind: 'round', round, text: `第 ${round} 回合`, ...snapshot() });
      if (battleTacticTriggered(tactic, round)) {
        if (tactic.kind === 'charge' && !foe.charging) {
          foe.charging = true;
          foe.chargeStartedRound = round;
          events.push({
            kind: 'charge', side: 'foe', round,
            text: `${foe.name} 发动「${tactic.name}」开始蓄势；本回合不进行普通攻击。下一回合若未被预判命中打断，将发动 ${tactic.mult} 倍重击。`,
            ...snapshot()
          });
        } else if (tactic.kind === 'shield') {
          const before = foe.shield;
          const gain = Math.ceil(foe.hpMax * tactic.ratio);
          foe.shield = Math.max(foe.shield, gain);
          events.push({
            kind: 'shield', side: 'foe', round,
            text: `${foe.name} 发动「${tactic.name}」：护盾 ${before} → ${foe.shield}（先吸收本回合的稳态损耗）。`,
            ...snapshot()
          });
        }
      }
      const freePrecog = Boolean(gear.mods.firstPrecogFree) && !gear.firstPrecogFreeUsed;
      const canPrecog = battleRef.precogLeft > 0 || freePrecog;
      const action = canPrecog ? 'precog' : 'normal';
      let focusBonus = 0;
      if (action === 'precog') {
        if (freePrecog) {
          gear.firstPrecogFreeUsed = true;
          stats.gearTriggers += 1;
          events.push({ kind: 'effect', side: 'player', round, text: '装备特效：本场第一次预判不消耗预判次数。', ...snapshot() });
        } else {
          battleRef.precogLeft -= 1;
        }
        focusBonus = BATTLE_PRECOG_BONUS;
        events.push({
          kind: 'precog', side: 'player', round,
          text: `预判出手：余 ${battleRef.precogLeft} / ${battleRef.precogMax} 次，本击命中率 +${BATTLE_PRECOG_BONUS}${foe.charging ? '；命中可打断蓄势' : ''}`,
          ...snapshot()
        });
      }
      if (!playerFirst) {
        foeTurn(false);
        if (player.hp <= 0) { outcome = 'defeat'; break; }
      }
      let threshold = battlePlayerHitChance(battleRef, focusBonus);
      const usedPenalty = player.hitPenalty || 0;
      player.hitPenalty = 0;
      gear.missRecoveryReady = false;
      let roll = roller();
      if (roll <= threshold) {
        const beforeHp = foe.hp;
        const beforeShield = foe.shield;
        const normalDamage = battleDamage(player, foe);
        let damage = normalDamage;
        let critical = false;
        let firstCritical = false;
        let critMultiplier = BATTLE_CRIT_MULT;
        if (action === 'precog') {
          damage = Math.ceil(normalDamage * BATTLE_PRECOG_MULT);
          stats.precogHits += 1;
        } else {
          const critRoll = roller();
          critical = critRoll <= battlePlayerCritChance(battleRef);
          if (critical) {
            if (!gear.firstCritUsed) {
              firstCritical = true;
              critMultiplier += gear.mods.firstCritDamageBonus || 0;
              gear.firstCritUsed = true;
            }
            damage = Math.ceil(normalDamage * critMultiplier);
            stats.critHits += 1;
          }
        }
        const dealt = battleApplyDamage(foe, damage);
        stats.shieldAbsorbed += dealt.absorbed;
        let interrupted = false;
        if (action === 'precog' && foe.charging && foe.hp > 0) {
          foe.charging = false;
          foe.chargeInterruptedRound = round;
          stats.interrupts += 1;
          interrupted = true;
        }
        const shieldText = beforeShield > 0 || foe.shield > 0 ? `；护盾 ${beforeShield} → ${foe.shield}` : '';
        events.push({
          kind: action === 'precog' ? 'precog' : critical ? 'crit' : 'hit', side: 'player', round,
          text: `命中率 ${threshold}%${usedPenalty ? `（干扰 −${usedPenalty}%）` : ''}，掷出 ${roll} → ${action === 'precog' ? '预判命中' : '命中'}；输出载荷 ${player.output} − 对方缓冲基线 ${foe.buffer} = ${normalDamage}${action === 'precog' ? `，预判 ×1.25 → ${damage}` : critical ? `，暴击 ×${firstCritical ? critMultiplier.toFixed(2) : '1.5'} → ${damage}` : ''}${shieldText}；${foe.name} 稳态 ${beforeHp} → ${foe.hp}`,
          ...snapshot()
        });
        if (interrupted) {
          events.push({ kind: 'interrupt', side: 'player', round, text: `预判命中打断「${tactic.name}」的蓄势；${foe.name} 本回合无法行动。`, ...snapshot() });
        }
      } else {
        events.push({ kind: 'miss', side: 'player', round, text: `命中率 ${threshold}%${usedPenalty ? `（干扰 −${usedPenalty}%）` : ''}，掷出 ${roll} → 落空`, ...snapshot() });
        if (gear.mods.missRecoveryHitBonus && !gear.missRecoveryUsed) {
          gear.missRecoveryUsed = true;
          gear.missRecoveryReady = true;
          stats.gearTriggers += 1;
          events.push({ kind: 'effect', side: 'player', round, text: `装备特效：下一次玩家攻击命中率 +${gear.mods.missRecoveryHitBonus}%。`, ...snapshot() });
        }
      }
      if (foe.hp <= 0) { outcome = 'victory'; break; }
      if (playerFirst) {
        foeTurn(false);
        if (player.hp <= 0) { outcome = 'defeat'; break; }
      }
    }
    if (!outcome) outcome = 'defeat';
    return {
      nodeId: node.id, nodeName: node.name,
      preparedIds, preparedNames,
      player: playerStart, foe: foeStart,
      tactic: tactic ? { ...tactic, text: tacticText } : null,
      stats,
      events, outcome, rounds,
      precogLeft: BATTLE_PRECOG_CHARGES, precogMax: BATTLE_PRECOG_CHARGES,
      gear: equippedBattleGear(),
      reachedRoundLimit: outcome === 'defeat' && player.hp > 0 && foe.hp > 0
    };
  }

  function previewBattle(nodeId) {
    const node = EXPEDITION_BY_ID[nodeId];
    if (!node) return null;
    const plan = buildBattlePlan(node);
    const last = plan.events[plan.events.length - 1] || {};
    return {
      nodeId: plan.nodeId,
      outcome: plan.outcome, rounds: plan.rounds,
      playerHp: last.playerHp ?? plan.player.hp,
      playerHpMax: plan.player.hpMax,
      foeHp: last.foeHp ?? plan.foe.hp,
      playerPrecog: last.playerPrecog ?? BATTLE_PRECOG_CHARGES,
      shield: last.foeShield ?? 0,
      charging: Boolean(last.foeCharging) && (last.foeHp ?? plan.foe.hp) > 0,
      tactic: plan.tactic?.name || null,
      stats: { ...plan.stats }
    };
  }

  /* ============================================================
     导航 / 页面事件
     ============================================================ */

  function setView(view) {
    if (!['character', 'equipment', 'bag', 'career', 'expedition'].includes(view) || state.view === view) return;
    state.dismantleConfirmId = null;
    state.view = view;
    if (view === 'character') state.phoneCharacterPane = 'stats';
    if (view === 'equipment') state.phoneEquipPane = 'slots';
    if (view === 'equipment') markTutorialFlag('equipment');
    if (view === 'career') markTutorialFlag('career');
    try { window.history.replaceState(null, '', `#${view}`); } catch { /* file:// fallback */ }
    renderAll();
    window.scrollTo(0, 0);
  }

  function setPhonePane(view, pane) {
    const allowed = view === 'character'
      ? (pane === 'stats' || pane === 'loadout')
      : view === 'equipment' && (pane === 'slots' || pane === 'inventory' || pane === 'detail');
    if (!allowed) return;
    state.dismantleConfirmId = null;
    if (view === 'character') state.phoneCharacterPane = pane;
    else state.phoneEquipPane = pane;
    renderAll();
    const button = root.querySelector(`.phone-tab[data-phone-view="${view}"][data-phone-tab="${pane}"]`);
    if (button) button.focus({ preventScroll: true });
  }

  function handleSlotClick(slotId) {
    const slot = SLOT_BY_ID[slotId];
    if (!slot) return;
    state.dismantleConfirmId = null;
    if (state.view !== 'equipment') {
      state.view = 'equipment';
      markTutorialFlag('equipment');
      try { window.history.replaceState(null, '', '#equipment'); } catch { /* ignore */ }
    }
    state.selectedSlot = slotId;
    state.filter = slotId;
    const equipped = state.equipped[slotId];
    state.selectedItem = equipped || firstItemForSlot(slotId)?.id || null;
    state.phoneEquipPane = 'inventory';
    renderAll();
    window.scrollTo(0, 0);
  }

  function selectItem(itemId) {
    const item = ITEM_BY_ID[itemId];
    if (!item) return;
    state.dismantleConfirmId = null;
    state.selectedItem = itemId;
    state.selectedSlot = item.slot;
    state.phoneEquipPane = 'detail';
    renderAll();
  }

  function equipSelected() {
    const item = ITEM_BY_ID[state.selectedItem];
    if (!item) return;
    if (inventoryCount(item.id) <= 0) {
      showToast('这件装备已经用完了，库存里没有可装备的副本。');
      return;
    }
    const slot = SLOT_BY_ID[item.slot];
    if (!slot || !isSlotUnlocked(slot)) {
      showToast('这个装备位还没有解锁。');
      return;
    }
    state.dismantleConfirmId = null;
    state.equipped[item.slot] = item.id;
    state.selectedSlot = item.slot;
    renderAll();
    showToast(`已把「${item.name}」装备到${slot.name}。`);
  }

  function unequipSelected() {
    const item = ITEM_BY_ID[state.selectedItem];
    if (!item) return;
    if (state.equipped[item.slot] !== item.id) return;
    state.dismantleConfirmId = null;
    state.equipped[item.slot] = null;
    renderAll();
    showToast(`已卸下「${item.name}」。`);
  }

  /* ============================================================
     人物档案
     ============================================================ */

  function statCardHTML(attr, totals) {
    const value = totals[attr.id];
    const bonus = value - attr.base;
    let valueHTML;
    if (attr.cap) {
      valueHTML = `${value}<span class="stat-cap"> / ${attr.cap}</span>`;
    } else if (attr.unit) {
      valueHTML = `${value}<span class="stat-suffix">${attr.unit}</span>`;
    } else {
      valueHTML = String(value);
    }
    const source = `基础 ${attr.base} <i>+</i> 装备 ${bonus >= 0 ? bonus : `−${Math.abs(bonus)}`}`;
    return `
      <button class="stat" type="button" data-codex="${attr.id}" aria-label="${escapeHTML(`${attr.name}，${formatAttrValue(attr, value)}。查看智库释义`)}">
        <span class="stat-code" aria-hidden="true">${attr.code}</span>
        <span class="stat-copy">
          <span class="stat-name">${attr.name}</span>
          <span class="stat-short">${attr.short}</span>
          <span class="stat-source">${source}</span>
        </span>
        <span class="stat-val">${valueHTML}</span>
      </button>`;
  }

  function slotButtonHTML(slot, { selected = false } = {}) {
    const unlocked = isSlotUnlocked(slot);
    const item = currentItemForSlot(slot.id);
    const growth = item ? gearGrowth(item.id) : null;
    const tierAttr = unlocked && item ? ` data-tier="${item.tier}"` : '';
    const isSelected = selected && state.view === 'equipment' && state.selectedSlot === slot.id;
    const classes = ['slot'];
    if (!unlocked) classes.push('is-locked');
    if (isSelected) classes.push('is-selected');

    const headRight = !unlocked
      ? `<span class="slot-lock">锁定</span>`
      : item
        ? `<span class="slot-code">${slot.code}</span>`
        : `<span class="slot-code">空</span>`;

    const itemLabel = !unlocked
      ? '尚未解锁'
      : item
        ? item.name
        : '空置';

    const tierLabel = !unlocked
      ? `累计追忆 ≥ ${slot.threshold}`
      : item
        ? itemTierText(item)
        : '可装入';

    const label = !unlocked
      ? `${slot.name}，尚未解锁，需要累计追忆达到 ${slot.threshold}，查看解锁条件`
      : `${slot.name}，${item ? `${item.name}，${itemTierText(item)}，强化 +${growth.plus}，突破 ${growth.stars}星` : '空置'}，前往装备页`;

    return `
      <button class="${classes.join(' ')}" type="button" data-slot="${slot.id}"${tierAttr} aria-label="${escapeHTML(label)}" aria-pressed="${isSelected || (selected && state.selectedSlot === slot.id)}">
        <span class="slot-head">
          <span class="slot-head-left">${slotGlyph(slot.id)}<span>${slot.name}</span></span>
          ${headRight}
        </span>
        <span class="slot-item">${itemLabel}</span>
        ${item ? `<span class="slot-growth"><span>强化 +${growth.plus}</span><span>突破 ${growth.stars}★</span></span>` : ''}
        <span class="slot-tier">${tierLabel}</span>
      </button>`;
  }

  function memoryBlockHTML() {
    const nextLocked = SLOTS.find((slot) => slot.threshold && state.memoryTotal < slot.threshold);
    const nextText = nextLocked
      ? `下一追忆位 · ${nextLocked.name.replace('追忆位 ', '')}`
      : '全部追忆位已解锁';
    const nextThreshold = nextLocked?.threshold || state.memoryTotal || 1;
    const percent = nextLocked ? Math.min(100, (state.memoryTotal / nextThreshold) * 100) : 100;
    const valueNow = nextLocked ? `${state.memoryTotal} / ${nextThreshold}` : '已解锁';
    return `
      <section class="panel memory-box" aria-labelledby="memoryHeading">
        <div class="section-head">
          <div>
            <div class="section-kicker">MEMORY / QUALIFICATION</div>
            <h2 id="memoryHeading">追忆</h2>
          </div>
          <span class="section-note">资格不会因消耗下降</span>
        </div>
        <div class="memory-values">
          <div>
            <span class="memory-value-label">累计追忆 · 资格</span>
            <b class="memory-value is-amber">${state.memoryTotal}</b>
          </div>
          <div>
            <span class="memory-value-label">可用追忆 · 消耗</span>
            <b class="memory-value is-trace">${state.memoryAvailable}</b>
          </div>
        </div>
        <div class="memory-progress">
          <div class="meter" role="progressbar" aria-label="下一追忆位解锁进度" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(percent)}">
            <span style="width:${percent}%"></span>
          </div>
          <div class="memory-note">
            <span>${nextText}</span>
            <span>${valueNow}</span>
          </div>
        </div>
      </section>`;
  }

  function characterHTML() {
    const totals = computeTotals();
    const unlocked = countUnlockedSlots();
    const phonePane = state.phoneCharacterPane === 'loadout' ? 'loadout' : 'stats';
    return `
      <section class="view view-character" data-phone-pane="${phonePane}" aria-labelledby="viewTitle">
        <header class="view-head">
          <div>
            <div class="eyebrow">LIFE RECORD · 在档</div>
            <h1 id="viewTitle">人物档案</h1>
            <p class="view-sub">
              <span>档案对象 <b>你</b></span>
              <span class="dot">/</span>
              <span>${AGE} 岁</span>
              <span class="dot">/</span>
              <span>初序官</span>
              <span class="dot">/</span>
              <span>联合指挥部直属</span>
            </p>
          </div>
        </header>

        <div class="phone-tabs" role="group" aria-label="人物档案横屏分区">
          <button class="phone-tab${phonePane === 'stats' ? ' is-active' : ''}" type="button" data-action="phone-tab" data-phone-view="character" data-phone-tab="stats" aria-pressed="${phonePane === 'stats'}">
            <span>属性</span><small>7 项</small>
          </button>
          <button class="phone-tab${phonePane === 'loadout' ? ' is-active' : ''}" type="button" data-action="phone-tab" data-phone-view="character" data-phone-tab="loadout" aria-pressed="${phonePane === 'loadout'}">
            <span>配装</span><small>已开启 ${unlocked} / ${SLOTS.length} · 追忆 ${state.memoryTotal}</small>
          </button>
        </div>

        <div class="character-layout">
          <section class="panel stats-panel" data-phone-panel="stats" aria-labelledby="statsHeading">
            <div class="section-head">
              <div>
                <div class="section-kicker">OPERATIONAL PARAMETERS</div>
                <h2 id="statsHeading">核心属性</h2>
              </div>
              <span class="section-note">点任一属性，查阅智库词条</span>
            </div>
            <div class="stats-grid">
              ${ATTRS.map((attr) => statCardHTML(attr, totals)).join('')}
            </div>
          </section>

          <aside class="side-column" data-phone-panel="loadout" aria-label="装备与追忆概览">
            <section class="panel equip-box" aria-labelledby="equipHeading">
              <div class="section-head">
                <div>
                  <div class="section-kicker">LOADOUT / 八位构型</div>
                  <h2 id="equipHeading">装备构型</h2>
                </div>
                <button class="text-btn slot-more" type="button" data-action="open-equipment">管理装备 →</button>
              </div>
              <div class="slot-grid">
                ${SLOTS.map((slot) => slotButtonHTML(slot, { selected: false })).join('')}
              </div>
              <div class="equip-foot">
                <span>已开启 ${unlocked} / ${SLOTS.length} 位 · 点击任意槽位进入装备页</span>
              </div>
            </section>
            ${memoryBlockHTML()}
          </aside>
        </div>

        <footer class="view-foot">
          <span><b>人物档案样机 v0.24.0</b> · 属性 / 装备 / 智库验证</span>
          <span class="foot-hint">点击属性名看智库 · 点击装备位前往装备页</span>
        </footer>
      </section>`;
  }

  /* ============================================================
     装备页
     ============================================================ */

  function inventoryRowHTML(item) {
    const slot = SLOT_BY_ID[item.slot];
    const isEquipped = state.equipped[item.slot] === item.id;
    const isSelected = state.selectedItem === item.id;
    const isLocked = !isSlotUnlocked(slot);
    const owned = inventoryCount(item.id);
    const growth = gearGrowth(item.id);
    const classes = ['inventory-row'];
    if (isSelected) classes.push('is-selected');
    if (isEquipped) classes.push('is-equipped');
    const tags = [];
    if (owned > 1) tags.push(`<span class="tag tag-count">×${owned}</span>`);
    if (isEquipped) tags.push('<span class="tag tag-equipped">已装</span>');
    if (isLocked) tags.push('<span class="tag tag-locked">锁定</span>');
    return `
      <button class="${classes.join(' ')}" type="button" data-item="${item.id}" data-tier="${item.tier}" data-plus="${growth.plus}" data-stars="${growth.stars}" aria-pressed="${isSelected}" aria-label="${escapeHTML(`${item.name}，${itemTierText(item)}，+${growth.plus}，${growth.stars}星，${slot.name}${owned > 1 ? `，持有 ${owned} 件` : ''}${isEquipped ? '，已装备' : ''}`)}">
        <span class="inventory-mark" aria-hidden="true">${slotGlyph(slot.id)}</span>
        <span class="inventory-copy">
          <span class="inventory-name">${item.name}</span>
          <span class="inventory-meta">${slot.name} · <span class="inventory-tier">${tierPipsHTML(TIER_BY_ID[item.tier].order)}${itemTierText(item)}</span></span>
          <span class="inventory-growth">强化 +${growth.plus}<span class="growth-stars" aria-hidden="true">${'★'.repeat(growth.stars)}${'☆'.repeat(5 - growth.stars)}</span></span>
        </span>
        <span class="inventory-tags">${tags.join('')}</span>
      </button>`;
  }

  function effectsHTML(item) {
    return Object.entries(effectiveEffects(item))
      .sort(([a], [b]) => ATTR_ORDER.indexOf(a) - ATTR_ORDER.indexOf(b))
      .map(([attrId, value]) => {
        const attr = ATTR_BY_ID[attrId];
        return `<div class="effect-row"><span class="effect-name">${attr.name}</span><span class="effect-value">+${value}${attr.unit || ''}</span></div>`;
      }).join('');
  }

  function gearTraitsHTML(item) {
    const special = gearTraitFor(item);
    return `
      <section class="gear-traits" aria-label="装备特效">
        <div class="gear-traits-head">
          <span class="gear-traits-kicker">GEAR TRAIT / 专属特效</span>
          <span class="gear-affix-count">逐件唯一</span>
        </div>
        ${special ? `<div class="gear-special">
          <span class="gear-trait-label">装备特效</span>
          <div>
            <p>${escapeHTML(special.text)}</p>
          </div>
        </div>` : '<p class="gear-affix-empty">这件装备还没有填写专属特效。</p>'}
      </section>`;
  }

  function growthHTML(item) {
    const growth = gearGrowth(item.id);
    const cap = enhanceCap(item);
    const nextEnhanceCost = enhanceMaterialCost(item);
    const nextStarCost = starUpCost(item);
    const copies = inventoryCount(item.id);
    const canEnhance = growth.plus < cap && state.upgradeMaterials >= nextEnhanceCost;
    const canStar = nextStarCost !== null && copies >= nextStarCost + 1;
    const stars = `${'★'.repeat(growth.stars)}${'☆'.repeat(5 - growth.stars)}`;
    const enhanceText = growth.plus >= cap
      ? '已达本大阶的强化上限。'
      : `需要淬光晶屑 ×${nextEnhanceCost}（当前 ${state.upgradeMaterials}）。`;
    const starText = nextStarCost === null
      ? '已到五星。'
      : `需要同名装备 ×${nextStarCost}，保留 1 件作基底（当前 ${copies} 件）。`;
    return `
      <section class="growth-box" aria-label="装备培养">
        <div class="growth-head">
          <span class="growth-kicker">GROWTH / 装备培养</span>
          <span class="growth-level">+${growth.plus} <span class="growth-stars" aria-label="${growth.stars}星">${stars}</span></span>
        </div>
        <p class="growth-note">强化与突破只放大这件装备自身的基础效果，不会改变大阶；锐锋级及以上的型别也不会改变。</p>
        <div class="growth-row">
          <div class="growth-copy">
            <b>强化 +${growth.plus} / +${cap}</b>
            <span>每点强化使基础效果 +3%。${enhanceText}</span>
          </div>
          <button class="btn btn-small btn-ghost" type="button" data-action="enhance-selected"${canEnhance ? '' : ' disabled'}>${growth.plus >= cap ? '已满' : '强化 +1'}</button>
        </div>
        <div class="growth-row">
          <div class="growth-copy">
            <b>突破 ${growth.stars}★ / 5★</b>
            <span>每颗星使基础效果 +15%。${starText}</span>
          </div>
          <button class="btn btn-small btn-ghost" type="button" data-action="star-up-selected"${canStar ? '' : ' disabled'}>${nextStarCost === null ? '已满星' : `升星 · 同名 ×${nextStarCost}`}</button>
        </div>
      </section>`;
  }

  function dismantleHTML(item) {
    const count = inventoryCount(item.id);
    const reward = dismantleReward(item);
    const blocked = dismantleBlocked(item);
    const confirming = state.dismantleConfirmId === item.id;
    const growth = gearGrowth(item.id);
    const growthNote = growth.plus > 0 || growth.stars > 0
      ? `已计入培养加成：+${growth.plus}、${growth.stars}★。`
      : '';
    return `
      <section class="dismantle-box" aria-label="装备分解">
        <div class="dismantle-head">
          <span class="dismantle-kicker">DISMANTLE / 分解回收</span>
          <span class="dismantle-yield">${dismantleRewardText(reward)}</span>
        </div>
        <p class="dismantle-note">每次分解 1 件。前三阶（基准 / 扩增 / 协合）点一次直接分解，不再二次确认；第四阶及以上才确认。第四级及以下返还残晶与星筹，第五、六级返还追忆。当前持有 ${count} 件。${growthNote}</p>
        ${confirming
          ? `<div class="dismantle-confirm"><b>确认分解 1 件「${item.name}」？</b><span>库存 ${count} → ${count - 1}${count === 1 ? '；这是最后 1 件，该种装备的培养进度会清零。' : '。'}获得的资源会立即入账。</span><div class="dismantle-confirm-actions"><button class="btn btn-small btn-primary" type="button" data-action="dismantle-confirm">确认分解</button><button class="btn btn-small btn-ghost" type="button" data-action="dismantle-cancel">取消</button></div></div>`
          : `<div class="dismantle-action-row"><button class="btn btn-small btn-ghost" type="button" data-action="dismantle-ask"${blocked ? ' disabled' : ''}>分解 1 件</button>${blocked ? '<span class="dismantle-blocked">已装备且仅剩 1 件，先卸下。</span>' : ''}</div>`}
      </section>`;
  }

  function detailEmptyHTML() {
    return `
      <div class="detail-empty">
        <strong>还没有选中装备</strong>
        <span>从库存中选择一件装备，查看它的效果、等阶与换装后的属性变化。</span>
      </div>`;
  }

  function detailHTML() {
    const item = ITEM_BY_ID[state.selectedItem];
    if (!item) return detailEmptyHTML();

    const slot = SLOT_BY_ID[item.slot];
    const equipped = state.equipped[item.slot] === item.id;
    const unlocked = isSlotUnlocked(slot);
    const tier = TIER_BY_ID[item.tier];
    const compare = currentComparisonSnapshot(item);

    let previewBlock;

    if (equipped) {
      previewBlock = `<div class="equipped-box">当前装备于 ${slot.name}。换装或卸下后，上面的属性会立即变化。</div>`;
    } else if (!unlocked) {
      previewBlock = `
        <div class="lock-box">
          这个槽位尚未解锁：<b>${slot.name}</b> 需要累计追忆 ≥ ${slot.threshold}。<br>
          <small>当前累计追忆 ${state.memoryTotal}。资格解锁看累计，不看可用余额。</small>
        </div>`;
    } else {
      const currentItem = currentItemForSlot(slot.id);
      const compareRows = compare.map(({ attr, before, after }) => {
        const delta = after - before;
        const sign = delta > 0 ? '+' : '−';
        const cls = delta > 0 ? 'is-up' : 'is-down';
        return `
          <div class="compare-row" data-compare-attr="${attr.id}" data-before="${before}" data-after="${after}">
            <span class="compare-label">${attr.name}</span>
            <span class="compare-before">${formatNumber(attr, before)}</span>
            <span class="compare-arrow" aria-hidden="true">→</span>
            <span class="compare-after">${formatNumber(attr, after)}</span>
            <span class="compare-delta ${cls}">${sign}${Math.abs(delta)}${attr.unit || ''}</span>
          </div>`;
      }).join('');

      previewBlock = `
        <div class="compare">
          <div class="compare-head">
            <span>换装预览 <b>${currentItem ? `替换「${currentItem.name}」` : '空槽'}</b></span>
            <span class="compare-sub">${compare.length ? `${compare.length} 项变化` : '属性不变'}</span>
          </div>
          ${compare.length ? compareRows : '<div class="compare-sub">这件装备不会改变当前七项属性。</div>'}
        </div>`;
    }

    const actionButton = equipped
      ? `<button class="btn btn-ghost" type="button" data-action="unequip-selected">卸下</button>`
      : !unlocked
        ? `<button class="btn btn-primary is-disabled" type="button" disabled>尚未解锁</button>`
        : `<button class="btn btn-primary" type="button" data-action="equip-selected">装备到${slot.name}</button>`;

    return `
      <header class="detail-head">
        <div class="detail-kicker">ITEM RECORD / 装备详情</div>
        <h2 class="detail-title">${item.name}</h2>
        <div class="detail-meta">
          <span>${slot.name}</span>
          <span class="dot">·</span>
          <button class="detail-link" type="button" data-codex="tier_${tier.id}">${tierPipsHTML(tier.order)}<span>${itemTierText(item)}</span></button>
        </div>
      </header>
      <p class="detail-desc">${item.desc}</p>
      <div class="effect-list" aria-label="装备效果">
        ${effectsHTML(item)}
      </div>
      ${gearTraitsHTML(item)}
      ${growthHTML(item)}
      ${previewBlock}
      ${dismantleHTML(item)}
      <div class="detail-source">来源：样机演示物品 · 非正式掉落</div>
      <div class="detail-actions">${actionButton}</div>`;
  }

  function equipmentHTML() {
    const unlocked = countUnlockedSlots();
    const items = sortedInventory();
    const filterSlot = state.filter === 'all' ? null : SLOT_BY_ID[state.filter];
    const totalWithFilter = items.length;
    const memoryNext = SLOTS.find((slot) => slot.threshold && state.memoryTotal < slot.threshold);
    const selectedItem = ITEM_BY_ID[state.selectedItem];
    const selectedTierAttr = selectedItem ? ` data-tier="${selectedItem.tier}"` : '';
    const phonePane = ['slots', 'inventory', 'detail'].includes(state.phoneEquipPane) ? state.phoneEquipPane : 'slots';
    const memoryLine = memoryNext
      ? `累计追忆 ${state.memoryTotal} · 下一追忆位 ${memoryNext.name.replace('追忆位 ', '')} 需 ${memoryNext.threshold}`
      : `累计追忆 ${state.memoryTotal} · 全部追忆位已解锁`;

    return `
      <section class="view view-equipment" data-phone-pane="${phonePane}" aria-labelledby="viewTitle">
        <header class="view-head">
          <div>
            <div class="eyebrow">LOADOUT / 八位构型</div>
            <h1 id="viewTitle">装备</h1>
            <p class="view-sub">
              <span>六个基础位</span><span class="dot">/</span>
              <span>两个追忆位</span><span class="dot">/</span>
              <span>已开启 <b>${unlocked}</b> / ${SLOTS.length}</span>
              <span class="dot">/</span>
              <span>普通叠格最高至锐锋级</span>
            </p>
          </div>
          <div class="view-head-side">
            <div class="head-action-row">
              <button class="btn btn-ghost btn-small" type="button" data-action="open-residue-shop">残晶工坊 · ${state.residue}</button>
              <button class="btn btn-ghost btn-small" type="button" data-action="open-merge">叠格合成</button>
            </div>
          </div>
        </header>

        <div class="phone-tabs" role="group" aria-label="装备横屏分区">
          <button class="phone-tab${phonePane === 'slots' ? ' is-active' : ''}" type="button" data-action="phone-tab" data-phone-view="equipment" data-phone-tab="slots" aria-pressed="${phonePane === 'slots'}">
            <span>装备位</span><small>${unlocked} / ${SLOTS.length}</small>
          </button>
          <button class="phone-tab${phonePane === 'inventory' ? ' is-active' : ''}" type="button" data-action="phone-tab" data-phone-view="equipment" data-phone-tab="inventory" aria-pressed="${phonePane === 'inventory'}">
            <span>库存</span><small>${filterSlot ? `${filterSlot.name} · ${totalWithFilter}` : `${totalWithFilter} 件`}</small>
          </button>
          <button class="phone-tab${phonePane === 'detail' ? ' is-active' : ''}" type="button" data-action="phone-tab" data-phone-view="equipment" data-phone-tab="detail" aria-pressed="${phonePane === 'detail'}">
            <span>详情</span><small>${selectedItem ? escapeHTML(selectedItem.name) : '未选择'}</small>
          </button>
        </div>

        <div class="equip-layout">
          <section class="panel equip-panel" data-phone-panel="slots" aria-labelledby="loadoutHeading">
            <div class="section-head">
              <div>
                <div class="section-kicker">LOADOUT / 8 SLOTS</div>
                <h2 id="loadoutHeading">装备位</h2>
              </div>
              <span class="section-note">点击槽位筛选库存</span>
            </div>
            <div class="loadout-grid">
              ${SLOTS.map((slot) => slotButtonHTML(slot, { selected: true })).join('')}
            </div>
            <div class="loadout-foot">
              <span>${memoryLine}</span>
            </div>
          </section>

          <section class="panel equip-panel" data-phone-panel="inventory" aria-labelledby="inventoryHeading">
            <div class="inventory-head">
              <div class="section-head">
                <div>
                  <div class="section-kicker">INVENTORY / ITEMS</div>
                  <h2 id="inventoryHeading">库存 <span class="section-count">${totalWithFilter}</span></h2>
                </div>
              </div>
              <div class="inventory-filter-info">
                <span>${filterSlot ? filterSlot.name : '全部装备'}</span>
                ${filterSlot ? '<button class="text-btn" type="button" data-action="show-all-items">显示全部</button>' : ''}
              </div>
            </div>
            <div class="inventory-scroll" role="list" aria-label="装备库存">
              ${items.length
                ? items.map((item) => inventoryRowHTML(item)).join('')
                : '<div class="detail-empty"><span>这个槽位暂时没有装备。</span></div>'}
            </div>
          </section>

          <aside class="panel detail-panel" data-phone-panel="detail"${selectedTierAttr} aria-label="装备详情">
            ${detailHTML()}
          </aside>
        </div>

        <footer class="view-foot">
          <span><b>人物档案样机 v0.24.0</b> · 装备 / 换装对比 / 叠格合成</span>
          <span class="foot-hint">库存按槽位筛选 · 选择装备核对属性变化</span>
        </footer>
      </section>`;
  }

  /* ============================================================
     副本 · 第九区（线性关卡：一关一关打）
     ============================================================ */

  function expeditionNodeHTML(node, index) {
    const nodeState = expeditionNodeState(node);
    const selected = state.expedition.selectedNode === node.id;
    const label = EXP_STATE_LABEL[nodeState];
    const aria = `第 ${index + 1} 关，${node.id} ${node.name}，${label}`;
    return `
      <button class="exp-node${selected ? ' is-selected' : ''}" type="button" data-exp-node="${node.id}" data-exp-state="${nodeState}" aria-pressed="${selected}" aria-label="${escapeHTML(aria)}"${nodeState === 'locked' ? ' disabled' : ''}>
        <span class="exp-node-top">
          <span class="exp-node-id">${node.id}</span>
          <span class="exp-node-state">${label}</span>
        </span>
        <span class="exp-node-name">${escapeHTML(node.name)}</span>
        <span class="exp-node-foot">
          <span>第 ${index + 1} 关</span>
          <span class="exp-node-arrow" aria-hidden="true">→</span>
        </span>
      </button>`;
  }

  function expeditionDetailHTML() {
    const node = EXPEDITION_BY_ID[state.expedition.selectedNode] || EXPEDITION.nodes[0];
    const index = EXPEDITION.nodes.findIndex((item) => item.id === node.id);
    const nodeState = expeditionNodeState(node);
    const stateLabel = EXP_STATE_LABEL[nodeState];
    const foe = node.foe;
    const tactic = FOE_TACTICS[node.id] || null;
    let action;
    if (nodeState === 'available') {
      action = `<button class="btn btn-primary exp-complete-btn" type="button" data-action="expedition-battle">进入战斗</button><span class="exp-action-note">首次通关后解锁下一关 · 每次通关必掉 1 件装备</span>`;
    } else if (nodeState === 'done') {
      const clears = state.expedition.clears[node.id] || 1;
      action = `<button class="btn exp-complete-btn" type="button" data-action="expedition-battle">再次挑战</button><span class="exp-action-note">已通关 ${clears} 次 · 每次必掉 1 件装备</span>`;
    } else {
      action = `<button class="btn exp-complete-btn" type="button" disabled>尚未解锁</button><span class="exp-action-note">先通关上一关</span>`;
    }
    return `
      <div class="exp-detail-head">
        <div class="exp-detail-kicker">STAGE ${String(index + 1).padStart(2, '0')} / 10 · ${node.id}</div>
        <div class="exp-detail-titleline">
          <h2 class="exp-detail-title">${escapeHTML(node.name)}</h2>
          <span class="exp-state-badge is-${nodeState}">${stateLabel}</span>
        </div>
        <p class="exp-detail-gist">${escapeHTML(node.gist)}</p>
      </div>
      <section class="exp-detail-section">
        <h3>本关对手</h3>
        <div class="exp-foe-card">
          <div class="exp-foe-head">
            <b>${escapeHTML(foe.name)}</b>
            <span>第 ${index + 1} 关</span>
          </div>
          <div class="exp-foe-stats" aria-label="对手属性">
            <span><i>生命稳态</i><b>${foe.hp}</b></span>
            <span><i>输出载荷</i><b>${foe.output}</b></span>
            <span><i>缓冲基线</i><b>${foe.buffer}</b></span>
            <span><i>机动幅值</i><b>${foe.mobility}</b></span>
            <span><i>校准精度</i><b>${foe.calibration}</b></span>
            <span><i>偏移余量</i><b>${foe.evasion}</b></span>
            <span><i>概率容差</i><b>${foe.tolerance}</b></span>
          </div>
        </div>
      </section>
      ${tactic ? `<section class="exp-detail-section">
        <h3>敌方战技</h3>
        <p class="exp-tactic-line"><b>${escapeHTML(tactic.name)}</b> · ${escapeHTML(battleTacticText(tactic))}</p>
      </section>` : ''}
      <section class="exp-detail-section">
        <h3>本关掉落</h3>
        <p class="exp-reward">每次通关必掉 1 件：基准级 80% / 扩增级 20%，同级随机、可重复；N10 首通额外给 1 件随机协合级。</p>
        <p class="exp-bounty">确认战果后入账：星筹 +${formatInteger(node.bounty)}</p>
      </section>
      <div class="exp-detail-actions">
        ${action}
      </div>`;
  }

  function expeditionHTML() {
    const cleared = state.expedition.done.length;
    const next = expeditionNextNode();
    const complete = expeditionCanClose();
    return `
      <section class="view view-expedition" aria-labelledby="viewTitle">
        <header class="view-head">
          <div>
            <div class="eyebrow">DUNGEON · DISTRICT 09</div>
            <h1 id="viewTitle">第九区副本</h1>
            <p class="view-sub">
              <span>${EXPEDITION.volume}</span>
              <span class="dot">/</span>
              <span>${EXPEDITION.title}</span>
              <span class="dot">/</span>
              <span>共 10 关</span>
            </p>
          </div>
          <div class="view-head-side exp-head-side">
            <div class="exp-case-stamp${complete ? ' is-closable' : ''}">
              <span>通关进度</span>
              <b>${cleared} / 10</b>
            </div>
          </div>
        </header>

        <div class="dungeon-tabs" role="tablist" aria-label="副本内容">
          <button class="dungeon-tab is-active" type="button" role="tab" aria-selected="true">副本</button>
          <button class="dungeon-tab is-locked" type="button" role="tab" aria-selected="false" disabled>精英副本 <small>未开放</small></button>
          <button class="dungeon-tab is-locked" type="button" role="tab" aria-selected="false" disabled>世界 Boss <small>未开放</small></button>
        </div>

        <div class="expedition-layout">
          <section class="panel exp-map-panel" aria-labelledby="expMapHeading">
            <div class="section-head">
              <div>
                <div class="section-kicker">STAGES / 09</div>
                <h2 id="expMapHeading">关卡列表 <span class="section-count">10 关</span></h2>
              </div>
              <span class="section-note">按顺序一关一关打</span>
            </div>
            <div class="exp-status" aria-label="关卡进度" aria-live="polite">
              <div class="exp-stat"><span>已通关</span><b>${cleared}<small>/ 10</small></b></div>
              <div class="exp-stat"><span>下一关</span><b>${next ? next.id : '—'}</b></div>
            </div>
            <div class="exp-stage-list" id="districtMap">
              ${EXPEDITION.nodes.map(expeditionNodeHTML).join('')}
            </div>
            <div class="exp-map-foot">
              <span class="exp-legend">
                <span><i class="is-available"></i>可挑战</span>
                <span><i class="is-locked"></i>未解锁</span>
                <span><i class="is-done"></i>已通关</span>
              </span>
              <span class="foot-hint">${complete ? '十关已全部通关' : '点关卡看详情，再进入战斗'}</span>
            </div>
          </section>

          <aside class="panel exp-detail-panel" aria-label="关卡详情">
            ${expeditionDetailHTML()}
          </aside>
        </div>

        <footer class="view-foot">
          <span><b>副本样机 v0.24.0</b> · 线性关卡 / 自动战斗 / 星筹酬劳 / 随机装备掉落</span>
          <span class="foot-hint">一关一关打 · 不写存档</span>
        </footer>
      </section>`;
  }

  /* ---------- 职阶图谱 ---------- */

  function careerNodeHTML(position) {
    const current = careerCurrentPosition();
    const isCurrent = position.id === current.id;
    const canApply = careerIsNextPosition(position);
    const met = careerRequirementsMet(position);
    const isSelected = state.career.selectedPositionId === position.id;
    let status = '';
    if (isCurrent) status = '现职';
    else if (canApply && met) status = position.tier === current.tier ? '可转任' : '可竞聘';
    else if (canApply) status = '门槛未达';
    else if (position.tier < current.tier) status = '已越过';
    else status = '不可越级';

    const classes = ['career-node'];
    if (isCurrent) classes.push('is-current');
    else if (canApply && met) classes.push('is-eligible');
    else if (canApply) classes.push('is-open');
    else classes.push('is-locked');
    if (isSelected) classes.push('is-selected');

    return `<button class="${classes.join(' ')}" type="button" data-career-node="${position.id}" aria-pressed="${isSelected}">
      <span class="career-node-title">${position.title}</span>
      <span class="career-node-meta">${status}</span>
    </button>`;
  }

  function careerDetailHTML(position) {
    const current = careerCurrentPosition();
    const dept = CAREER_DEPARTMENT_BY_ID[position.department];
    const totals = computeTotals();
    const isCurrent = position.id === current.id;
    const canApply = careerIsNextPosition(position);
    const met = careerRequirementsMet(position);
    const isLateral = canApply && position.tier === current.tier;

    let tag = '不可竞聘';
    if (isCurrent) tag = '现职';
    else if (canApply && met) tag = isLateral ? '可转任' : '可竞聘';
    else if (canApply) tag = '门槛未达';
    else if (position.tier < current.tier) tag = '已越过';
    else tag = '不可越级';

    const requirements = [];
    if (position.id !== 'entry') {
      const requiredClear = CAREER_TIER_CLEAR[position.tier];
      const clearMet = !requiredClear || state.expedition.done.includes(requiredClear);
      if (requiredClear) {
        const clearNode = EXPEDITION_BY_ID[requiredClear];
        requirements.push(`
          <div class="career-req-row${clearMet ? ' is-met' : ' is-unmet'}">
            <span class="career-req-name">副本进度</span>
            <span class="career-req-progress">${requiredClear} ${clearNode?.name || ''} <small>已通关</small></span>
            <span class="career-req-state">${clearMet ? '已达标' : '未达标'}</span>
          </div>`);
      }
      for (const [attrId, required] of Object.entries(position.attrs)) {
        const value = totals[attrId] || 0;
        requirements.push(`
          <div class="career-req-row${value >= required ? ' is-met' : ' is-unmet'}">
            <span class="career-req-name">${ATTR_BY_ID[attrId].name}</span>
            <span class="career-req-progress">${value} <small>/ ${required}</small></span>
            <span class="career-req-state">${value >= required ? '已达标' : '未达标'}</span>
          </div>`);
      }
    }

    let action = '';
    if (isCurrent) {
      action = '<div class="career-detail-state is-current">这是当前职位 · 不会因换装降职</div>';
    } else if (!canApply) {
      action = `<div class="career-detail-state">${position.tier < current.tier ? '这是已越过的职位。' : '只能查看；本轮不能越过下一职。'}</div>`;
    } else {
      action = `<button class="btn btn-primary career-promote-btn" type="button" data-action="career-promote"${met ? '' : ' disabled'}>${isLateral ? '平级转任' : '晋升到此职位'}${met ? '' : ' · 门槛未达'}</button>`;
    }

    let pathHint = '只能平级转任，或向下一职努力。';
    if (position.id === 'entry') pathHint = '入档起点：达到任一部门的通关进度与属性门槛，即可开始第一次竞聘。';
    else if (isCurrent) pathHint = '亮边职位是本轮可竞聘项；平级转任和晋升都以目标职位的通关进度与属性为准。';
    else if (canApply && position.department !== current.department) pathHint = '跨部门竞聘：只看目标职位的通关进度与属性门槛，不要求先转入该部门。';
    else if (canApply) pathHint = '本部门晋升：通关进度到点，且目标要求的属性当前达标即可。';

    const focus = dept.focus.length
      ? `<span class="career-detail-focus">${dept.focus.map((id) => ATTR_BY_ID[id].name).join(' · ')}</span>`
      : '';
    const requirementBlock = position.id === 'entry'
      ? '<div class="career-entry-note">入档后的共同起点，没有职衔门槛。满足任一部门的起职门槛即可竞聘。</div>'
      : `<div class="career-req-box">
          <div class="career-req-head"><span>${isCurrent ? '本职位门槛' : '晋升门槛'}</span><small>${isCurrent ? '已任职 · 不回溯降职' : met ? '条件已满足' : '尚有条件未满足'}</small></div>
          ${requirements.join('')}
        </div>`;

    return `
      <div class="career-detail-head">
        <div>
          <div class="section-kicker">POSITION DOSSIER</div>
          <h2>${position.title}</h2>
          <p><span>${dept.name}</span>${focus}</p>
        </div>
        <span class="career-detail-tag${isCurrent ? ' is-current' : canApply && met ? ' is-eligible' : ''}">${tag}</span>
      </div>
      <p class="career-detail-copy">${dept.brief}</p>
      ${requirementBlock}
      <div class="career-detail-action">${action}</div>
      <p class="career-detail-path">${pathHint}</p>`;
  }

  function careerHTML() {
    const current = careerCurrentPosition();
    const selected = careerSelectedPosition();
    return `
      <section class="view view-career" aria-labelledby="viewTitle">
        <header class="view-head">
          <div>
            <div class="eyebrow">CAREER DOSSIER · SERVICE RECORD</div>
            <h1 id="viewTitle">职阶图谱</h1>
            <p class="view-sub">
              <span>当前职位 <button class="career-current-link" type="button" data-career-node="${current.id}">${current.title}</button></span>
              <span class="dot">/</span>
              <span>${CAREER_DEPARTMENT_BY_ID[current.department].name}</span>
              <span class="dot">/</span>
              <span>五部门 · 可跨部门竞聘</span>
            </p>
          </div>
          <div class="view-head-side">
            <div class="career-stamp"><span>晋升门槛</span><b>七项属性</b></div>
          </div>
        </header>

        <div class="career-layout">
          <section class="panel career-board-panel" aria-labelledby="careerBoardHeading">
            <div class="section-head">
              <div>
                <div class="section-kicker">FIVE DEPARTMENTS / POSITION GRAPH</div>
                <h2 id="careerBoardHeading">职位网</h2>
              </div>
              <span class="section-note">点任意职位看门槛 · 仅可平级转任或升到下一职</span>
            </div>
            <div class="career-board">
              ${CAREER_DEPARTMENTS.map((dept) => `
                <div class="career-dept" data-career-dept="${dept.id}">
                  <div class="career-dept-head">
                    <b>${dept.name}</b>
                    <small>${dept.focus.map((id) => ATTR_BY_ID[id].name).join(' · ')}</small>
                  </div>
                  ${CAREER_POSITIONS.filter((position) => position.department === dept.id).map(careerNodeHTML).join('')}
                </div>`).join('')}
            </div>
            <div class="career-board-foot">
              <span class="career-legend">
                <span><i class="is-current"></i>现职</span>
                <span><i class="is-eligible"></i>可竞聘</span>
                <span><i class="is-open"></i>门槛未达</span>
                <span><i class="is-locked"></i>不可越级</span>
              </span>
              <span class="foot-hint">跨部门晋升同样看通关进度与属性</span>
            </div>
          </section>
          <aside class="panel career-detail-panel" aria-label="职位详情">
            ${careerDetailHTML(selected)}
          </aside>
        </div>

        <footer class="view-foot">
          <span><b>职阶图谱样机 v0.24.0</b> · 五部门职位网 / 属性门槛 / 晋升 / 跨部门竞聘</span>
          <span class="foot-hint">通关进度 + 当前属性 · 职位称号均为工作名</span>
        </footer>
      </section>`;
  }
  /* ---------- 背包 ---------- */

  function consumableHTML(item) {
    const count = state.bag.consumables[item.id] || 0;
    const prepared = state.bag.prepared.includes(item.id);
    return `<button class="bag-item${prepared ? ' is-prepared' : ''}${count <= 0 ? ' is-empty' : ''}" type="button"
      data-consumable-open="${item.id}" data-tier="${item.tier}" aria-haspopup="dialog"
      aria-label="${escapeHTML(`${item.name}，${itemTierText(item)}，余 ${count} 件；查看详细介绍与作用`)}">
      <span class="bag-item-glyph" aria-hidden="true">${item.glyph}</span>
      <span class="bag-item-copy">
        <b class="bag-item-name">${item.name}</b>
        <span class="bag-item-tier">${tierPipsHTML(TIER_BY_ID[item.tier].order)}${escapeHTML(itemTierText(item))}</span>
      </span>
      <span class="bag-item-side">
        <b class="bag-item-count">×${count}</b>
        <span class="bag-item-state">${prepared ? '已准备' : count > 0 ? '查看' : '已用完'}</span>
      </span>
    </button>`;
  }

  function bagHTML() {
    const prepared = state.bag.prepared.map((itemId) => CONSUMABLE_BY_ID[itemId]).filter(Boolean);
    const consumableTotal = Object.values(state.bag.consumables).reduce((sum, value) => sum + value, 0);
    const gearEntries = ITEMS
      .map((item) => ({ item, count: inventoryCount(item.id) }))
      .filter((entry) => entry.count > 0)
      .sort((a, b) => {
        const tier = TIER_BY_ID[b.item.tier].order - TIER_BY_ID[a.item.tier].order;
        return tier || a.item.name.localeCompare(b.item.name, 'zh-Hans-CN');
      });
    const gearTotal = gearEntries.reduce((sum, entry) => sum + entry.count, 0);
    const recentLogs = state.bag.log.slice(0, 4);
    const gearList = gearEntries.length
      ? gearEntries.map(({ item, count }) => `
          <button class="bag-gear-row" type="button" data-bag-gear="${item.id}" data-tier="${item.tier}">
            <span class="bag-gear-name">${item.name}</span>
            <span class="bag-gear-meta">${TIER_BY_ID[item.tier].name} · ${SLOT_BY_ID[item.slot].name}</span>
            <b>×${count}</b>
          </button>`).join('')
      : '<div class="bag-empty">还没有装备。通关副本并确认战果，每次必掉 1 件装备。</div>';
    const logList = recentLogs.length
      ? recentLogs.map((drop) => `
          <div class="bag-log-row">
            <span class="bag-log-source">${escapeHTML(drop.source)}</span>
            <span class="bag-log-name">${escapeHTML(drop.name)}</span>
            <small>${escapeHTML(drop.tierName)}</small>
          </div>`).join('')
      : '<div class="bag-empty">尚无掉落记录。</div>';
    return `
      <section class="view view-bag" aria-labelledby="viewTitle">
        <header class="view-head">
          <div>
            <div class="eyebrow">FIELD PACK · SUPPLIES & LOOT</div>
            <h1 id="viewTitle">背包</h1>
            <p class="view-sub">
              <span>战前道具 <b>${consumableTotal}</b> 件</span>
              <span class="dot">/</span>
              <span>持有装备 <b>${gearTotal}</b> 件</span>
              <span class="dot">/</span>
              <span>装备库存 ${ownedGearKinds()} 种</span>
            </p>
          </div>
          <div class="view-head-side">
            <div class="bag-prep-box${prepared.length ? ' is-ready' : ''}">
              <span>下一场补给</span>
              <b>${prepared.length ? prepared.map((item) => escapeHTML(item.name)).join(' · ') : '未准备'}</b>
            </div>
          </div>
        </header>

        <div class="bag-layout">
          <section class="panel bag-supplies-panel" aria-labelledby="bagSuppliesHeading">
            <div class="section-head">
              <div>
                <div class="section-kicker">COMBAT SUPPLIES / 战前道具</div>
                <h2 id="bagSuppliesHeading">随身道具</h2>
              </div>
              <span class="section-note">使用即扣 1 件 · 只对下一场关卡战斗生效</span>
            </div>
            <div class="bag-item-grid">${CONSUMABLES.map(consumableHTML).join('')}</div>
            <div class="bag-supplies-foot"><b>点击道具卡查看详细介绍与作用。</b> 同一场每种补给只带一份；点「进入战斗」自动开打的瞬间清空准备并生效。</div>
          </section>

          <aside class="panel bag-loot-panel" aria-labelledby="bagLootHeading">
            <div class="section-head">
              <div>
                <div class="section-kicker">FIELD LOOT / 装备掉落</div>
                <h2 id="bagLootHeading">战利品</h2>
              </div>
              <button class="text-btn" type="button" data-view="equipment">去装备页 →</button>
            </div>
            <div class="bag-loot-summary">
              <span>持有装备</span><b>${gearTotal}</b><small>件</small>
              <span class="bag-drop-rule">每次 1 件 · 基准级 80% / 扩增级 20% · 可重复</span>
            </div>
            <div class="bag-gear-list">${gearList}</div>
            <div class="bag-log-head">最近掉落</div>
            <div class="bag-log">${logList}</div>
            <div class="bag-loot-note">装备页与背包共用同一份数量：叠格会消耗装备，掉落会累加。初始没有任何装备，所有装备都来自副本掉落。这里列出当前持有的装备，点击可跳到装备页查看。</div>
          </aside>
        </div>

        <footer class="view-foot">
          <span><b>背包样机 v0.24.0</b> · 战前道具 / 掉落装备</span>
          <span class="foot-hint">装备掉落：每次通关必掉 1 件 · 基准级 80% / 扩增级 20% · 同级随机</span>
        </footer>
      </section>`;
  }

  function consumableDetailHTML(item) {
    const count = state.bag.consumables[item.id] || 0;
    const prepared = state.bag.prepared.includes(item.id);
    const disabled = count <= 0 || prepared;
    const tier = TIER_BY_ID[item.tier];
    return `<div class="bag-detail" data-tier="${item.tier}">
      <div class="bag-detail-banner">
        <div class="bag-detail-glyph" aria-hidden="true">${item.glyph}</div>
        <div class="bag-detail-identity">
          <div class="bag-detail-kicker">战前道具 · 消耗品</div>
          <h3 class="bag-detail-name">${item.name}</h3>
          <div class="bag-detail-tier">${tierPipsHTML(tier.order)}${escapeHTML(itemTierText(item))}</div>
        </div>
        <div class="bag-detail-stock">
          <span>当前持有</span>
          <b>×${count}</b>
          <small>${prepared ? '下一场已准备' : count > 0 ? '可使用' : '已用完'}</small>
        </div>
      </div>
      <p class="bag-detail-desc">${item.desc}</p>
      <section class="bag-detail-effect" aria-label="作用">
        <span>作用</span>
        <strong>${item.effectText}</strong>
        <small>仅对下一场关卡战斗生效。</small>
      </section>
      <section class="bag-detail-usage" aria-label="使用规则">
        <div class="bag-detail-usage-head">使用规则</div>
        <ul>
          <li>点击「使用」会扣 1 件，加入 <b>下一场补给</b>；不改变人物页的永久属性。</li>
          <li>同一场同一种道具只带一份；不同道具可以同时准备。</li>
          <li>点「进入战斗」的瞬间自动开打并清空准备；未进入战斗时准备仍在。</li>
        </ul>
      </section>
      <div class="bag-detail-actions">
        <button class="btn btn-primary" type="button" data-action="use-consumable" data-item="${item.id}"${disabled ? ' disabled' : ''}>${prepared ? '已准备' : count > 0 ? `使用（余 ${count} 件）` : '已用完'}</button>
        <button class="btn" type="button" data-action="close-bag-item">关闭</button>
      </div>
    </div>`;
  }

  function renderConsumableDetail() {
    const item = CONSUMABLE_BY_ID[state.bagItemDetailId];
    if (!item) {
      bagItemBody.innerHTML = '';
      bagItemPanel.removeAttribute('data-tier');
      return;
    }
    bagItemPanel.dataset.tier = item.tier;
    bagItemBody.innerHTML = consumableDetailHTML(item);
  }

  function openConsumableDetail(itemId) {
    if (!CONSUMABLE_BY_ID[itemId]) return;
    previousFocus = document.activeElement;
    state.bagItemDetailId = itemId;
    renderConsumableDetail();
    updateModalState();
    bagItemPanel.focus({ preventScroll: true });
  }

  function closeConsumableDetail() {
    if (!state.bagItemDetailId) return;
    state.bagItemDetailId = null;
    bagItemBody.innerHTML = '';
    bagItemPanel.removeAttribute('data-tier');
    updateModalState();
    if (previousFocus && document.contains(previousFocus)) previousFocus.focus({ preventScroll: true });
    previousFocus = null;
  }

  /* ---------- 入职指引 ---------- */

  function tutorialDoneCount() {
    return TUTORIAL_STEPS.filter((step) => state.tutorial.flags[step.id]).length;
  }

  function markTutorialFlag(flag) {
    if (!(flag in state.tutorial.flags)) return;
    state.tutorial.flags[flag] = true;
  }

  function guideHTML() {
    const done = tutorialDoneCount();
    const progress = Math.round((done / TUTORIAL_STEPS.length) * 100);
    const nextStep = TUTORIAL_STEPS.find((step) => !state.tutorial.flags[step.id]);
    const steps = TUTORIAL_STEPS.map((step) => {
      const stepDone = Boolean(state.tutorial.flags[step.id]);
      return `<article class="guide-step${stepDone ? ' is-done' : ''}">
        <span class="guide-step-num">${step.order}</span>
        <div class="guide-step-copy">
          <div class="guide-step-head">
            <h3>${step.title}</h3>
            <span class="guide-step-state">${stepDone ? '已完成' : '待完成'}</span>
          </div>
          <p>${step.desc}</p>
        </div>
        <button class="text-btn guide-step-go" type="button" data-guide-go="${step.view}">${stepDone ? '再看一次' : step.action} →</button>
      </article>`;
    }).join('');
    const lede = done === TUTORIAL_STEPS.length
      ? `<div class="guide-complete"><strong>四步都走完了，入职指引完成。</strong><span>接下来：继续打副本拿装备、提升属性，再去「职阶」竞聘部门职位。</span></div>`
      : `<p class="guide-lede">你刚接过一份正式的蓝星职涯档案。先走这四步，认识“准备补给 → 做副本 → 拿掉落 → 看职阶”的循环；不强制顺序，做到哪一项就会自动打勾。</p>`;
    const primary = nextStep
      ? `<button class="btn btn-primary guide-primary" type="button" data-guide-go="${nextStep.view}">${done === 0 ? '从第一步开始' : '继续'}：${nextStep.action} →</button>`
      : '';
    return `
      <div class="guide-progress" role="progressbar" aria-label="入职指引进度" aria-valuemin="0" aria-valuemax="${TUTORIAL_STEPS.length}" aria-valuenow="${done}">
        <div class="guide-progress-line"><span>入职进度</span><b>${done} <small>/ ${TUTORIAL_STEPS.length}</small></b></div>
        <div class="guide-progress-track"><span style="width:${progress}%"></span></div>
      </div>
      ${lede}
      <div class="guide-steps">${steps}</div>
      <div class="guide-actions">
        ${primary}
        <button class="btn" type="button" data-action="close-guide">${done === TUTORIAL_STEPS.length ? '关闭' : '先自己看看'}</button>
      </div>
      <p class="guide-footnote">之后随时可以点顶栏的「指引」重开这份清单。四颗勾会跟随你的实际操作。</p>`;
  }

  function renderGuide() {
    guideBody.innerHTML = guideHTML();
  }

  function openGuide() {
    previousFocus = document.activeElement;
    state.tutorial.open = true;
    state.tutorial.welcomeDismissed = true;
    rememberFirstRunGuideSeen();
    renderGuide();
    updateModalState();
    guidePanel.focus({ preventScroll: true });
  }

  function closeGuide() {
    if (!state.tutorial.open) return;
    state.tutorial.open = false;
    guideBody.innerHTML = '';
    updateModalState();
    if (previousFocus && document.contains(previousFocus)) previousFocus.focus({ preventScroll: true });
    previousFocus = null;
  }

  function guideGo(view) {
    closeGuide();
    if (view && state.view !== view) setView(view);
    else renderAll();
  }

  /* ---------- 货币与资产账簿 ---------- */

  function renderWallet() {
    walletStar.textContent = formatInteger(state.currency.star);
    walletMemory.textContent = String(state.memoryAvailable);
    walletBtn.setAttribute('aria-label', `资产账簿：星筹 ${formatInteger(state.currency.star)}，可用追忆 ${state.memoryAvailable}`);
    walletBtn.setAttribute('aria-expanded', String(state.currencyLedgerOpen));
  }

  function currencyLedgerHTML() {
    const ledgerRows = state.currencyLedger.length
      ? state.currencyLedger.map((entry) => `
          <div class="currency-ledger-row">
            <span class="currency-ledger-sign ${entry.amount < 0 ? 'is-out' : 'is-in'}">${entry.amount < 0 ? '支出' : '收入'}</span>
            <span class="currency-ledger-label">${escapeHTML(entry.label)}</span>
            <span class="currency-ledger-amount">${entry.amount > 0 ? '+' : '−'}${formatInteger(Math.abs(entry.amount))} <small>星筹</small></span>
          </div>`).join('')
      : '<div class="currency-empty">尚无收支记录。完成一个副本关卡并确认战果后，首笔星筹酬劳会记在这里。</div>';
    return `
      <div class="currency-grid">
        <section class="currency-card is-star">
          <div class="currency-card-head">
            <span class="currency-role">通用货币</span>
            <span class="currency-en">COMMON</span>
          </div>
          <h3>星筹</h3>
          <div class="currency-balance"><b>${formatInteger(state.currency.star)}</b><span>星筹</span></div>
          <p class="currency-desc">通用结算用的通用货币。多，但不万能：买得到耗材与普通装备，买不到高阶许可与稀有兑换。</p>
          <dl class="currency-flow">
            <div><dt>来源</dt><dd>副本酬劳 · 职阶俸给 · 分解低阶装备 · 出售多余物资</dd></div>
            <div><dt>去向</dt><dd>常备耗材 · 普通装备 · 疗养与修复 · 常规开销</dd></div>
          </dl>
        </section>
        <section class="currency-card is-memory">
          <div class="currency-card-head">
            <span class="currency-role">稀有货币 · 长期记录</span>
            <span class="currency-en">RARE</span>
          </div>
          <h3>追忆</h3>
          <div class="currency-balance"><b>${state.memoryAvailable}</b><span>可用追忆</span><small>累计 ${state.memoryTotal}</small></div>
          <p class="currency-desc">履职与副本经历中沉积下来的稀有记录。可用追忆能花；累计追忆只增不减，继续决定资格与门槛。</p>
          <dl class="currency-flow">
            <div><dt>来源</dt><dd>高难度行动 · 重大事件 · 分解高阶装备 · 少数高阶成就</dd></div>
            <div><dt>去向</dt><dd>追忆晶序 · 特定许可 · 稀有兑换</dd></div>
          </dl>
        </section>
      </div>
      <div class="currency-rules">
        <span><b>不互兑</b>星筹不能兑换追忆，追忆也不能折算回星筹</span>
        <span><b>不充值</b>没有真钱购买的货币</span>
        <span><b>双计数</b>累计追忆不会因消费下降，可用追忆才会</span>
      </div>
      <section class="currency-recent">
        <div class="currency-recent-head"><h3>最近收支</h3><span>本样机 · 星筹</span></div>
        <div class="currency-ledger-list">${ledgerRows}</div>
      </section>`;
  }

  function renderCurrencyLedger() {
    currencyBody.innerHTML = currencyLedgerHTML();
  }

  function openCurrencyLedger() {
    previousFocus = document.activeElement;
    state.currencyLedgerOpen = true;
    renderCurrencyLedger();
    updateModalState();
    currencyPanel.focus({ preventScroll: true });
  }

  function closeCurrencyLedger() {
    if (!state.currencyLedgerOpen) return;
    state.currencyLedgerOpen = false;
    updateModalState();
    if (previousFocus && document.contains(previousFocus)) previousFocus.focus({ preventScroll: true });
    previousFocus = null;
  }

  /* ============================================================
     智库
     ============================================================ */

  function codexCategoryLabel(id) {
    return CATEGORY_LABEL[id] || '';
  }

  function filteredCodexEntries() {
    const query = state.codex.query.trim().toLowerCase();
    return CODEX_ENTRIES.filter((entry) => {
      if (state.codex.category !== 'all' && entry.category !== state.codex.category) return false;
      if (!query) return true;
      const text = [entry.title, entry.short, entry.body, categoryLabelForSearch(entry.category), ...(entry.uses || []), entry.note || '']
        .join(' ').toLowerCase();
      return text.includes(query);
    });
  }

  function categoryLabelForSearch(id) {
    return CATEGORY_LABEL[id] || '';
  }

  function renderCodexCats() {
    codexCats.innerHTML = CODEX_CATEGORIES.map((category) => `
      <button class="cat-btn${state.codex.category === category.id ? ' is-active' : ''}" type="button" data-codex-cat="${category.id}" aria-pressed="${state.codex.category === category.id}">${category.label}</button>
    `).join('');
  }

  function renderCodexEntry(entry) {
    if (!entry) {
      codexEntry.innerHTML = '<div class="codex-empty">没有匹配的词条。试试更短的关键词或切换分类。</div>';
      return;
    }
    const related = (entry.related || [])
      .map((id) => CODEX_BY_ID[id])
      .filter(Boolean)
      .map((rel) => `<button class="codex-tag-btn" type="button" data-codex-entry="${rel.id}">${escapeHTML(rel.title)}</button>`)
      .join('');

    codexEntry.innerHTML = `
      <div class="codex-entry-kicker">${codexCategoryLabel(entry.category)} · ${escapeHTML(entry.no)}</div>
      <h2 class="codex-entry-title">${escapeHTML(entry.title)}</h2>
      <p class="codex-entry-lede">${escapeHTML(entry.short)}</p>
      <span class="codex-label">定义</span>
      <p>${escapeHTML(entry.body)}</p>
      ${entry.uses && entry.uses.length
        ? `<span class="codex-label">在人物档案里</span>${entry.uses.map((use) => `<p>${escapeHTML(use)}</p>`).join('')}`
        : ''}
      ${entry.note ? `<p class="codex-note">${escapeHTML(entry.note)}</p>` : ''}
      ${related ? `<span class="codex-label">关联词条</span><div class="codex-tags">${related}</div>` : ''}
    `;
  }

  function renderCodexBody() {
    const entries = filteredCodexEntries();
    let current = entries.find((entry) => entry.id === state.codex.entryId) || entries[0] || null;
    if (current) state.codex.entryId = current.id;

    codexCount.textContent = `全库 ${CODEX_ENTRIES.length} 条 · 匹配 ${entries.length}`;
    codexList.innerHTML = entries.length
      ? entries.map((entry) => `
        <button class="codex-row${current && entry.id === current.id ? ' is-active' : ''}" type="button" data-codex-entry="${entry.id}" aria-current="${current && entry.id === current.id ? 'true' : 'false'}">
          <span class="codex-row-title">${escapeHTML(entry.title)}</span>
          <span class="codex-row-cat">${escapeHTML(codexCategoryLabel(entry.category))}</span>
        </button>`).join('')
      : '<div class="codex-empty">没有匹配的词条。</div>';
    renderCodexEntry(current);
    renderCodexCats();
  }

  function updateModalState() {
    const anyOpen = state.codex.open || state.merge.open || state.residueShopOpen || Boolean(state.gearPreview) || Boolean(state.battle?.open) || Boolean(state.reward) || state.currencyLedgerOpen || Boolean(state.bagItemDetailId) || state.tutorial.open;
    codexBackdrop.hidden = !state.codex.open;
    mergeBackdrop.hidden = !state.merge.open;
    residueShopBackdrop.hidden = !state.residueShopOpen;
    gearPreviewBackdrop.hidden = !state.gearPreview;
    battleBackdrop.hidden = !state.battle?.open;
    rewardBackdrop.hidden = !state.reward;
    currencyBackdrop.hidden = !state.currencyLedgerOpen;
    bagItemBackdrop.hidden = !state.bagItemDetailId;
    guideBackdrop.hidden = !state.tutorial.open;
    codexBtn.setAttribute('aria-expanded', String(state.codex.open));
    walletBtn.setAttribute('aria-expanded', String(state.currencyLedgerOpen));
    guideBtn.setAttribute('aria-expanded', String(state.tutorial.open));
    shell.inert = anyOpen;
    document.body.style.overflow = anyOpen ? 'hidden' : '';
  }

  function renderReward() {
    const reward = state.reward;
    if (!reward) {
      rewardBody.innerHTML = '';
      return;
    }
    const item = ITEM_BY_ID[reward.drop.itemId];
    const slot = item ? SLOT_BY_ID[item.slot] : null;
    const dropTierLabel = item ? itemTierText(item) : reward.drop.tierName;
    const bonus = reward.bonusDrop || null;
    const bonusItem = bonus ? ITEM_BY_ID[bonus.itemId] : null;
    const bonusSlot = bonusItem ? SLOT_BY_ID[bonusItem.slot] : null;
    const bonusTierLabel = bonus ? (bonusItem ? itemTierText(bonusItem) : bonus.tierName) : '';
    const next = expeditionNextNode();
    const nextLine = reward.firstClear === false
      ? `再次挑战完成 · 已通关 ${reward.clearCount} 次`
      : next ? `下一关：${next.id} ${next.name}` : '十关全部通关';
    rewardBody.innerHTML = `
      <div class="reward-summary-head">
        <span class="reward-done">${reward.firstClear === false ? '重复挑战完成' : '关卡已通关'}</span>
        <h3>${escapeHTML(reward.nodeId)} · ${escapeHTML(reward.nodeName)}</h3>
        <p>战果确认，以下收获已入账。</p>
      </div>
      <div class="reward-star">
        <span>星筹 · 副本酬劳</span>
        <b>+${formatInteger(reward.star)}</b>
        <small>钱包现有 ${formatInteger(reward.walletStar)}</small>
      </div>
      <section class="reward-loot" data-tier="${escapeHTML(reward.drop.tier)}" aria-label="本次装备掉落">
        <div class="reward-loot-head"><span>装备掉落</span><small>已放入背包</small></div>
        <div class="reward-loot-main">
          <span class="reward-loot-glyph" aria-hidden="true">${item ? slotGlyph(item.slot) : ''}</span>
          <div class="reward-loot-copy">
            <span class="reward-loot-tier">${escapeHTML(dropTierLabel)}</span>
            <h3>${escapeHTML(reward.drop.name)}</h3>
            <p>${escapeHTML(slot?.name || '')}位 · ${escapeHTML(item?.desc || '')}</p>
          </div>
        </div>
      </section>
      ${bonus ? `<section class="reward-loot is-bonus" data-tier="${escapeHTML(bonus.tier)}" aria-label="N10 首通额外装备">
        <div class="reward-loot-head"><span>N10 首通额外奖励 · 协合级</span><small>已放入背包</small></div>
        <div class="reward-loot-main">
          <span class="reward-loot-glyph" aria-hidden="true">${bonusItem ? slotGlyph(bonusItem.slot) : ''}</span>
          <div class="reward-loot-copy">
            <span class="reward-loot-tier">${escapeHTML(bonusTierLabel)}</span>
            <h3>${escapeHTML(bonus.name)}</h3>
            <p>${escapeHTML(bonusSlot?.name || '')}位 · ${escapeHTML(bonusItem?.desc || '')}</p>
          </div>
        </div>
      </section>` : ''}
      <div class="reward-progress"><span>${escapeHTML(nextLine)}</span></div>
      <button class="btn btn-primary reward-close" type="button" data-action="reward-close">收下，返回副本</button>`;
  }

  function closeReward() {
    if (!state.reward) return;
    state.reward = null;
    renderReward();
    updateModalState();
    if (previousFocus && document.contains(previousFocus)) previousFocus.focus({ preventScroll: true });
    else document.querySelector('.exp-node.is-selected')?.focus({ preventScroll: true });
    previousFocus = null;
  }

  function openCodex(entryId) {
    const target = CODEX_BY_ID[entryId] ? entryId : (state.codex.entryId || 'hp');
    previousFocus = document.activeElement;
    state.codex.open = true;
    state.codex.category = 'all';
    state.codex.query = '';
    state.codex.entryId = target;
    codexSearch.value = '';
    renderCodexBody();
    updateModalState();
    codexPanel.focus({ preventScroll: true });
  }

  function closeCodex() {
    if (!state.codex.open) return;
    state.codex.open = false;
    updateModalState();
    if (previousFocus && document.contains(previousFocus)) previousFocus.focus({ preventScroll: true });
    previousFocus = null;
  }

  /* ============================================================
     叠格：五件同大阶装备 → 一件下一大阶装备
     ============================================================ */

  function mergeCandidates(tierId) {
    return ITEMS.filter((item) => item.tier === tierId && inventoryCount(item.id) > 0)
      .sort((a, b) => {
        const slotDiff = SLOT_ORDER[a.slot] - SLOT_ORDER[b.slot];
        if (slotDiff) return slotDiff;
        return a.name.localeCompare(b.name, 'zh-Hans-CN');
      });
  }

  function defaultMergeSelection(tierId) {
    const candidates = mergeCandidates(tierId);
    // 首屏优先放入五件 b_ 素材：五件不同装备，各自升阶形态各占 20%。
    const preferred = candidates.filter((item) => item.id.startsWith('b_'));
    const preferredCopies = preferred.reduce((sum, item) => sum + inventoryCount(item.id), 0);
    const order = preferredCopies >= 5 ? preferred : candidates;
    const selected = [];
    for (const item of order) {
      const copies = Math.min(inventoryCount(item.id), 5 - selected.length);
      for (let index = 0; index < copies; index += 1) selected.push(item.id);
      if (selected.length === 5) break;
    }
    return selected;
  }

  function mergeOutcomeGroups() {
    const groups = [];
    for (const itemId of state.merge.selected) {
      const targetId = MERGE_UPGRADES[itemId];
      if (!targetId) continue;
      let group = groups.find((entry) => entry.targetId === targetId);
      if (!group) {
        group = { targetId, count: 0, sources: [] };
        groups.push(group);
      }
      group.count += 1;
      if (!group.sources.includes(itemId)) group.sources.push(itemId);
    }
    return groups.map((group) => ({
      ...group,
      item: ITEM_BY_ID[group.targetId],
      percent: group.count * 20
    }));
  }

  function mergeCost(tierId = state.merge.tier, selected = state.merge.selected) {
    return MERGE_BASE_COST[tierId] || 0;
  }

  function mergeResidueText(tierId) {
    const [min, max] = MERGE_RESIDUE_RANGE[tierId] || [0, 0];
    return min === max ? `${min}` : `${min}–${max}`;
  }

  function openMerge() {
    previousFocus = document.activeElement;
    state.dismantleConfirmId = null;
    state.merge.open = true;
    state.merge.tier = 'baseline';
    state.merge.lastResult = null;
    state.merge.selected = defaultMergeSelection('baseline');
    renderMerge();
    updateModalState();
    mergePanel.focus({ preventScroll: true });
  }

  function closeMerge() {
    if (!state.merge.open) return;
    state.merge.open = false;
    updateModalState();
    if (previousFocus && document.contains(previousFocus)) previousFocus.focus({ preventScroll: true });
    previousFocus = null;
  }

  function mergeItemButton(item) {
    const picked = state.merge.selected.filter((id) => id === item.id).length;
    const selected = picked > 0;
    const owned = inventoryCount(item.id);
    const equipped = state.equipped[item.slot] === item.id;
    const slot = SLOT_BY_ID[item.slot];
    const nextItem = ITEM_BY_ID[MERGE_UPGRADES[item.id]];
    const growth = gearGrowth(item.id);
    return `
      <button class="merge-item${selected ? ' is-selected' : ''}" type="button" data-merge-item="${item.id}" data-tier="${item.tier}" aria-pressed="${selected}" aria-label="${escapeHTML(`${item.name}，${itemTierText(item)}，升阶对应 ${nextItem?.name || '待定'}，+${growth.plus}，${growth.stars}星，库存 ${owned} 件，已放 ${picked} 件${equipped ? '，已装备' : ''}`)}">
        <span class="merge-check" aria-hidden="true"></span>
        <span>
          <span class="merge-item-name">${item.name}</span>
          <span class="merge-item-meta">${slot.name} · ${itemTierText(item)} · 升阶→${nextItem?.name || '待定'}${growth.plus || growth.stars ? ` · +${growth.plus} ${growth.stars}★` : ''}${picked ? ` · 已放 ×${picked}` : ''}${equipped ? ' · 已装' : ''}</span>
        </span>
        <span class="merge-item-point">×${owned}<small> 库存</small></span>
      </button>`;
  }

  function renderMerge() {
    const candidates = mergeCandidates(state.merge.tier);
    const selected = state.merge.selected;
    const rate = MERGE_SUCCESS_RATE[state.merge.tier] || 0;
    const baseCost = MERGE_BASE_COST[state.merge.tier] || 0;
    const cost = mergeCost();
    const nextTier = TIER_BY_ID[NEXT_TIER[state.merge.tier]];
    mergePanel.dataset.verdict = state.merge.lastResult
      ? (state.merge.lastResult.success ? 'success' : 'failure')
      : '';

    mergeTierTabs.innerHTML = MERGE_TIERS.map((tierId) => {
      const t = TIER_BY_ID[tierId];
      const count = mergeCandidates(tierId).reduce((sum, item) => sum + inventoryCount(item.id), 0);
      const active = state.merge.tier === tierId;
      return `<button class="merge-tier${active ? ' is-active' : ''}" type="button" role="tab" aria-selected="${active}" data-action="merge-tier" data-tier="${tierId}" title="${t.name}：成功率 ${MERGE_SUCCESS_RATE[tierId]}%">${t.name}<small>${count} 件 · ${MERGE_SUCCESS_RATE[tierId]}%</small></button>`;
    }).join('');

    mergeItems.innerHTML = candidates.length
      ? candidates.map(mergeItemButton).join('')
      : '<div class="merge-wait">这一大阶可用的装备已经用完。</div>';

    const undoButton = document.querySelector('[data-action="merge-undo"]');
    if (undoButton) undoButton.disabled = Boolean(state.merge.lastResult) || selected.length === 0;

    if (state.merge.lastResult) {
      const result = state.merge.lastResult;
      if (result.success) {
        const resultItem = ITEM_BY_ID[result.itemId];
        mergeResult.innerHTML = `
          <div class="merge-result-card merge-result-success" data-tier="${result.tier}" role="status">
            <div class="merge-verdict merge-verdict-success"><span class="merge-verdict-mark" aria-hidden="true">✓</span>合成成功</div>
            <div class="merge-result-kicker">本次获得</div>
            <div class="merge-result-name">${resultItem.name}</div>
            <div class="merge-result-tier">${itemTierText(resultItem)}</div>
            <div class="merge-result-effects effect-list">${effectsHTML(resultItem)}</div>
            <p class="merge-success-copy">五件素材已消耗 · 成功率 ${result.successRate}%<br>星筹 −${formatInteger(result.cost)}。本次产出已经进入库存。</p>
            <button class="btn btn-primary merge-confirm" type="button" data-action="merge-continue">继续合成</button>
            <button class="text-btn merge-view-btn" type="button" data-action="close-merge">关闭并查看新装备</button>
          </div>`;
      } else {
        mergeResult.innerHTML = `
          <div class="merge-result-card merge-result-failure" role="alert">
            <div class="merge-verdict merge-verdict-failure"><span class="merge-verdict-mark" aria-hidden="true">×</span>合成失败</div>
            <div class="merge-result-kicker">本次成功概率 ${result.successRate}% · 未获得装备</div>
            <div class="merge-failure-residue">获得残晶 <b>+${result.residueGain}</b></div>
            <p class="merge-success-copy">五件素材已消耗，星筹 −${formatInteger(result.cost)}。<br>残晶已经记入持有。</p>
            <div class="merge-failure-balance">残晶持有 <b>${state.residue}</b></div>
            <button class="btn btn-primary merge-confirm" type="button" data-action="merge-continue">继续合成</button>
            <button class="text-btn merge-view-btn" type="button" data-action="open-residue-shop">去残晶工坊</button>
          </div>`;
      }
      return;
    }

    let result = `
      <div class="merge-side-kicker">本次叠格</div>
      <div class="merge-purse-line">星筹 <b>${formatInteger(state.currency.star)}</b> · 残晶 <b>${state.residue}</b></div>
      <div class="merge-sum-line">
        <span>已放入</span>
        <b>${selected.length}<small> / 5</small></b>
      </div>
      <div class="merge-chance-line"><span>本阶成功率</span><b>${rate}%</b></div>`;
    if (selected.length < 5) {
      result += `<div class="merge-wait">还差 <b>${5 - selected.length}</b> 件同大阶装备。<br>放入五件后，按装备种类的件数占比计算升阶对应概率。</div>`;
      result += `<div class="merge-economy-line">本阶基础费用 <b>${formatInteger(baseCost)}</b> 星筹起${rate === 100 ? ' · 本阶必定成功' : ` · 失败残晶 ${mergeResidueText(state.merge.tier)}`}</div>`;
    } else {
      const groups = mergeOutcomeGroups();
      result += `
        <div class="merge-target">下一大阶 → <b>${nextTier.name}</b></div>
        <div class="merge-odds-label">装备种类概率</div>
        <div class="odds-list" aria-label="装备种类概率预测">
          ${groups.map((group) => {
            return `<div class="odds-row">
              <span class="odds-name">${group.item.name}</span>
              <span class="odds-bar" role="img" aria-label="${group.item.name} ${group.percent}%"><span style="width:${group.percent}%"></span></span>
              <span class="odds-val">${group.percent}%</span>
            </div>`;
          }).join('')}
        </div>
        <div class="merge-odds-note">按五件装备的种类占比抽签：同种越多，它的升阶对应权重越高。相同升阶目标的权重会合并。</div>
        <div class="merge-economy-line">本次费用 <b>${formatInteger(cost)}</b> 星筹（三档基础价，不按型别加权）${rate === 100 ? ' · 本阶必定成功' : ` · 失败残晶 ${mergeResidueText(state.merge.tier)}`}</div>`;
      if (state.currency.star < cost) {
        result += `<div class="merge-cost-warning">星筹不足，还差 ${formatInteger(cost - state.currency.star)}。</div>`;
      }
    }
    const confirmDisabled = selected.length !== 5 || state.currency.star < cost;
    result += `<button class="btn btn-primary merge-confirm" type="button" data-action="merge-confirm"${confirmDisabled ? ' disabled' : ''}>${selected.length === 5 ? `消耗五件 + ${formatInteger(cost)} 星筹 · 执行叠格` : '放入五件后可执行叠格'}</button>`;

    mergeResult.innerHTML = result;
  }

  function performMerge() {
    if (!state.merge.open || state.merge.selected.length !== 5) return;
    const tierId = state.merge.tier;
    if (!MERGE_TIERS.includes(tierId)) return;
    const selected = [...state.merge.selected];
    if (selected.some((id) => !ITEM_BY_ID[id] || ITEM_BY_ID[id].tier !== tierId)) return;

    const need = {};
    for (const id of selected) need[id] = (need[id] || 0) + 1;
    if (Object.entries(need).some(([id, count]) => inventoryCount(id) < count)) {
      showToast('素材数量不足，叠格台已重新按库存整理。');
      state.merge.selected = defaultMergeSelection(tierId);
      renderMerge();
      return;
    }

    const nextTierId = NEXT_TIER[tierId];
    const groups = mergeOutcomeGroups();
    if (!nextTierId || !groups.length) return;
    const cost = mergeCost(tierId, selected);
    if (state.currency.star < cost) {
      showToast(`星筹不足：本次需要 ${formatInteger(cost)}，当前只有 ${formatInteger(state.currency.star)}。`);
      renderMerge();
      return;
    }

    const rollIndex = state.merge.rolls + 1;
    const roller = battleRoller(((rollIndex * 1000003) + 1) >>> 0);
    const successRoll = roller();
    const chanceRoll = roller();
    const extraRoll = roller();
    const successRate = MERGE_SUCCESS_RATE[tierId];
    const success = successRoll <= successRate;

    state.merge.rolls = rollIndex;
    state.currency.star -= cost;
    state.synthesisSpent += cost;
    state.currencyLedger.unshift({
      currency: 'star',
      amount: -cost,
      label: `叠格费用 · ${TIER_BY_ID[tierId].name}→${TIER_BY_ID[nextTierId].name}`,
      kind: 'synthesis'
    });
    if (state.currencyLedger.length > 24) state.currencyLedger.length = 24;

    for (const [id, count] of Object.entries(need)) {
      state.inventory[id] = inventoryCount(id) - count;
      const item = ITEM_BY_ID[id];
      if (inventoryCount(id) === 0) {
        resetGearGrowth(id);
        if (state.equipped[item.slot] === id) state.equipped[item.slot] = null;
      }
    }
    syncBagGearExtras();
    state.merge.selected = [];

    if (success) {
      let accumulated = 0;
      let chosen = groups[groups.length - 1];
      for (const group of groups) {
        accumulated += group.percent;
        if (chanceRoll <= accumulated) {
          chosen = group;
          break;
        }
      }
      const resultItem = chosen.item;
      state.inventory[resultItem.id] = inventoryCount(resultItem.id) + 1;
      syncBagGearExtras();
      state.merge.lastResult = {
        success: true,
        itemId: resultItem.id,
        name: resultItem.name,
        tier: resultItem.tier,
        type: resultItem.type,
        fromTier: tierId,
        successRate,
        successRoll,
        chanceRoll,
        cost,
        residueGain: 0,
        consumed: selected
      };
      state.filter = resultItem.slot;
      state.selectedSlot = resultItem.slot;
      state.selectedItem = resultItem.id;
      renderAll();
      mergeResult.querySelector('[data-action="merge-continue"]')?.focus({ preventScroll: true });
      showToast(`合成成功：获得 ${itemTierText(resultItem)}「${resultItem.name}」。`);
    } else {
      const [min, max] = MERGE_RESIDUE_RANGE[tierId];
      const residueGain = min + Math.floor(((extraRoll - 1) / 100) * (max - min + 1));
      state.residue += residueGain;
      state.merge.lastResult = {
        success: false,
        itemId: null,
        name: null,
        tier: null,
        type: null,
        fromTier: tierId,
        successRate,
        successRoll,
        chanceRoll,
        cost,
        residueGain,
        consumed: selected
      };
      renderAll();
      mergeResult.querySelector('[data-action="merge-continue"]')?.focus({ preventScroll: true });
      showToast(`合成失败：素材失稳，获得残晶 ×${residueGain}。`);
    }
  }

  function continueAfterMerge() {
    if (!state.merge.open) return;
    state.merge.lastResult = null;
    state.merge.selected = defaultMergeSelection(state.merge.tier);
    renderMerge();
  }

  function undoMergeItem() {
    if (state.merge.lastResult || state.merge.selected.length === 0) return;
    state.merge.selected.pop();
    renderMerge();
  }

  /* ============================================================
     残晶工坊与装备培养
     ============================================================ */

  function residueShopGearOffers() {
    return ITEMS
      .filter((item) => SHOP_GEAR_PRICE[item.tier])
      .sort((a, b) => {
        const tierDiff = TIER_BY_ID[a.tier].order - TIER_BY_ID[b.tier].order;
        if (tierDiff) return tierDiff;
        const slotDiff = SLOT_ORDER[a.slot] - SLOT_ORDER[b.slot];
        if (slotDiff) return slotDiff;
        return a.name.localeCompare(b.name, 'zh-Hans-CN');
      });
  }

  function shopGearCardHTML(item, limited = false) {
    const price = limited ? SHOP_LIMITED_PRICE : SHOP_GEAR_PRICE[item.tier];
    const purchased = limited && Boolean(state.residueShopPurchased[item.id]);
    const affordable = state.residue >= price;
    const disabled = purchased || !affordable;
    return `
      <div class="shop-gear-card${limited ? ' is-limited' : ''}" data-tier="${item.tier}">
        <button class="shop-gear-copy" type="button" data-action="open-gear-preview" data-item="${item.id}" data-origin="workshop" title="查看装备简介" aria-label="${escapeHTML(`查看「${item.name}」的装备简介`)}">
          <span class="shop-gear-kicker">${limited ? '第五级限定' : '低级装备'} · ${itemTierText(item)}</span>
          <b class="shop-gear-name">${item.name}</b>
          <span class="shop-gear-owned">持有 ×${inventoryCount(item.id)}</span>
          <span class="shop-gear-view-hint">查看简介 →</span>
        </button>
        <button class="btn btn-small btn-ghost" type="button" data-action="shop-buy-gear" data-item="${item.id}"${limited ? ' data-limited="true"' : ''}${disabled ? ' disabled' : ''}>${purchased ? '已兑换' : `${price} 残晶 · ${limited ? '仅限一次' : '兑换'}`}</button>
      </div>`;
  }

  function residueShopHTML() {
    const lowGear = residueShopGearOffers();
    const limited = ITEM_BY_ID[SHOP_LIMITED_ITEM_ID];
    const shardAffordable = state.residue >= SHOP_SHARD_PRICE;
    return `
      <div class="shop-wallets">
        <div><span>残晶</span><b>${formatInteger(state.residue)}</b></div>
        <div><span>淬光晶屑</span><b>${formatInteger(state.upgradeMaterials)}</b></div>
        <p>叠格失败会获得残晶。淬光晶屑用于装备的 + 强化。</p>
      </div>
      <section class="shop-section">
        <div class="shop-section-head"><h3>升级材料</h3><span>残晶兑换</span></div>
        <div class="shop-material-row">
          <div class="shop-material-copy">
            <b>淬光晶屑 ×1</b>
            <span>强化任意大阶装备时消耗。每点强化使该装备的基础效果 +3%。</span>
          </div>
          <button class="btn btn-primary btn-small" type="button" data-action="shop-buy-shard"${shardAffordable ? '' : ' disabled'}>兑换 · ${SHOP_SHARD_PRICE} 残晶</button>
        </div>
      </section>
      <section class="shop-section">
        <div class="shop-section-head"><h3>低级装备兑换</h3><span>基准级 / 扩增级 · 可重复兑换</span></div>
        <div class="shop-gear-grid">${lowGear.map((item) => shopGearCardHTML(item)).join('')}</div>
      </section>
      <section class="shop-section">
        <div class="shop-section-head"><h3>第五级限定</h3><span>仅可兑换一次</span></div>
        ${shopGearCardHTML(limited, true)}
      </section>
      <p class="shop-note">五阶Ⅰ型限定为「静潮记忆核」。升级与升星会增加该装备的基础效果；同名装备用于升星时，会保留 1 件作基底。</p>`;
  }

  function renderResidueShop() {
    if (!residueShopBody) return;
    residueShopBody.innerHTML = residueShopHTML();
  }

  /* 通用装备简介层：残晶工坊先接入；以后战果、背包、图鉴等入口都可复用
     data-action="open-gear-preview" data-item="..." data-origin="..."。 */
  function gearPreviewHTML(item, origin) {
    const slot = SLOT_BY_ID[item.slot];
    const owned = inventoryCount(item.id);
    return `
      <div class="bag-detail gear-preview" data-tier="${escapeHTML(item.tier)}" data-origin="${escapeHTML(origin)}">
        <div class="bag-detail-banner">
          <div class="bag-detail-glyph" aria-hidden="true">${slotGlyph(item.slot)}</div>
          <div class="bag-detail-identity">
            <div class="bag-detail-kicker">GEAR BRIEF · ${slot.name}</div>
            <h3 class="bag-detail-name">${escapeHTML(item.name)}</h3>
            <div class="bag-detail-tier">${tierPipsHTML(TIER_BY_ID[item.tier].order)}${escapeHTML(itemTierText(item))}</div>
          </div>
          <div class="bag-detail-stock">
            <span>当前持有</span>
            <b>×${owned}</b>
            <small>${owned > 0 ? '已拥有' : '未拥有'}</small>
          </div>
        </div>
        <p class="detail-desc">${escapeHTML(item.desc)}</p>
        <section class="gear-preview-section" aria-label="基础效果">
          <div class="gear-preview-label">BASE EFFECT / 基础效果</div>
          <div class="effect-list">${effectsHTML(item)}</div>
        </section>
        ${gearTraitsHTML(item)}
        <div class="detail-actions">
          <button class="btn" type="button" data-action="close-gear-preview">${origin === 'workshop' ? '返回残晶工坊' : '关闭'}</button>
        </div>
      </div>`;
  }

  function renderGearPreview() {
    if (!gearPreviewBody) return;
    if (!state.gearPreview) {
      gearPreviewBody.innerHTML = '';
      gearPreviewPanel.removeAttribute('data-tier');
      return;
    }
    const item = ITEM_BY_ID[state.gearPreview.itemId];
    if (!item) {
      gearPreviewBody.innerHTML = '';
      return;
    }
    gearPreviewPanel.dataset.tier = item.tier;
    gearPreviewBody.innerHTML = gearPreviewHTML(item, state.gearPreview.origin);
  }

  function openGearPreview(itemId, origin = 'workshop') {
    if (!ITEM_BY_ID[itemId]) return;
    gearPreviewReturnFocus = document.activeElement;
    state.gearPreview = { itemId, origin };
    renderGearPreview();
    updateModalState();
    gearPreviewPanel.focus({ preventScroll: true });
  }

  function closeGearPreview() {
    if (!state.gearPreview) return;
    state.gearPreview = null;
    gearPreviewBody.innerHTML = '';
    gearPreviewPanel.removeAttribute('data-tier');
    updateModalState();
    const returnFocus = gearPreviewReturnFocus;
    gearPreviewReturnFocus = null;
    if (returnFocus && document.contains(returnFocus)) returnFocus.focus({ preventScroll: true });
    else if (state.residueShopOpen) residueShopPanel.focus({ preventScroll: true });
  }

  function openResidueShop() {
    if (state.merge.open) closeMerge();
    state.gearPreview = null;
    gearPreviewReturnFocus = null;
    state.dismantleConfirmId = null;
    previousFocus = document.activeElement;
    state.residueShopOpen = true;
    renderResidueShop();
    updateModalState();
    residueShopPanel.focus({ preventScroll: true });
  }

  function closeResidueShop() {
    if (!state.residueShopOpen) return;
    state.gearPreview = null;
    gearPreviewBody.innerHTML = '';
    gearPreviewPanel.removeAttribute('data-tier');
    gearPreviewReturnFocus = null;
    state.residueShopOpen = false;
    updateModalState();
    if (previousFocus && document.contains(previousFocus)) previousFocus.focus({ preventScroll: true });
    previousFocus = null;
  }

  function buyResidueShard() {
    if (state.residue < SHOP_SHARD_PRICE) {
      showToast(`残晶不足：淬光晶屑 ×1 需要 ${SHOP_SHARD_PRICE} 枚。`);
      return;
    }
    state.residue -= SHOP_SHARD_PRICE;
    state.upgradeMaterials += 1;
    renderAll();
    showToast('已用 2 枚残晶兑换淬光晶屑 ×1。');
  }

  function buyResidueGear(itemId, limited = false) {
    const item = ITEM_BY_ID[itemId];
    if (!item) return;
    if (limited && itemId !== SHOP_LIMITED_ITEM_ID) return;
    if (limited && state.residueShopPurchased[itemId]) {
      showToast('这件限定装备只能兑换一次。');
      return;
    }
    const price = limited ? SHOP_LIMITED_PRICE : SHOP_GEAR_PRICE[item.tier];
    if (!price) return;
    if (state.residue < price) {
      showToast(`残晶不足：兑换「${item.name}」需要 ${price} 枚。`);
      return;
    }
    state.residue -= price;
    if (inventoryCount(itemId) === 0) resetGearGrowth(itemId);
    state.inventory[itemId] = inventoryCount(itemId) + 1;
    if (limited) state.residueShopPurchased[itemId] = true;
    syncBagGearExtras();
    renderAll();
    showToast(`已用 ${price} 枚残晶兑换「${item.name}」×1。`);
  }

  function enhanceSelected() {
    const item = ITEM_BY_ID[state.selectedItem];
    if (!item || inventoryCount(item.id) === 0) return;
    const growth = gearGrowth(item.id);
    const cap = enhanceCap(item);
    if (growth.plus >= cap) {
      showToast(`「${item.name}」已达到本大阶的强化上限 +${cap}。`);
      return;
    }
    const cost = enhanceMaterialCost(item);
    if (state.upgradeMaterials < cost) {
      showToast(`淬光晶屑不足：强化「${item.name}」需要 ${cost} 枚，当前 ${state.upgradeMaterials} 枚。`);
      return;
    }
    state.dismantleConfirmId = null;
    state.upgradeMaterials -= cost;
    growth.plus += 1;
    renderAll();
    showToast(`「${item.name}」强化至 +${growth.plus}。`);
  }

  function starUpSelected() {
    const item = ITEM_BY_ID[state.selectedItem];
    if (!item || inventoryCount(item.id) === 0) return;
    const cost = starUpCost(item);
    if (cost === null) {
      showToast(`「${item.name}」已到五星。`);
      return;
    }
    if (inventoryCount(item.id) < cost + 1) {
      showToast(`同名「${item.name}」不足：升下一星需要额外 ${cost} 件，并保留 1 件基底。`);
      return;
    }
    state.dismantleConfirmId = null;
    state.inventory[item.id] = inventoryCount(item.id) - cost;
    gearGrowth(item.id).stars += 1;
    syncBagGearExtras();
    renderAll();
    showToast(`「${item.name}」突破至 ${gearGrowth(item.id).stars}★。`);
  }

  function askDismantleSelected() {
    const item = ITEM_BY_ID[state.selectedItem];
    if (!item || inventoryCount(item.id) <= 0) return;
    if (dismantleBlocked(item)) {
      showToast(`「${item.name}」正装备着且仅剩 1 件；先卸下再分解。`);
      return;
    }
    /* 前三个大阶不是稀有位，直接分解；四阶以上才二次确认。 */
    if (TIER_BY_ID[item.tier].order <= 3) {
      state.dismantleConfirmId = item.id;
      confirmDismantleSelected();
      return;
    }
    state.dismantleConfirmId = item.id;
    renderAll();
  }

  function cancelDismantle() {
    if (!state.dismantleConfirmId) return;
    state.dismantleConfirmId = null;
    renderAll();
  }

  function confirmDismantleSelected() {
    const item = ITEM_BY_ID[state.selectedItem];
    if (!item || state.dismantleConfirmId !== item.id || inventoryCount(item.id) <= 0) return;
    if (dismantleBlocked(item)) {
      state.dismantleConfirmId = null;
      renderAll();
      showToast(`「${item.name}」正装备着且仅剩 1 件；先卸下再分解。`);
      return;
    }
    const reward = dismantleReward(item);
    state.inventory[item.id] = inventoryCount(item.id) - 1;
    const remaining = inventoryCount(item.id);
    if (remaining === 0) resetGearGrowth(item.id);
    if (reward.residue) state.residue += reward.residue;
    if (reward.star) addStarCurrency(reward.star, `分解回收 · ${item.name}`, 'dismantle');
    if (reward.memory) {
      state.memoryTotal += reward.memory;
      state.memoryAvailable += reward.memory;
    }
    syncBagGearExtras();
    state.dismantleConfirmId = null;
    if (remaining === 0 && state.selectedItem === item.id) {
      state.selectedSlot = item.slot;
      state.selectedItem = firstItemForSlot(item.slot)?.id || null;
    }
    renderAll();
    showToast(`已分解「${item.name}」×1，${dismantleRewardText(reward)}。`);
  }

  /* ============================================================
     渲染与事件
     ============================================================ */

  function renderNav() {
    for (const button of document.querySelectorAll('[data-view]')) {
      const active = button.dataset.view === state.view;
      button.classList.toggle('is-active', active);
      if (active) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    }
    codexBtn.setAttribute('aria-expanded', String(state.codex.open));
    const tutorialDone = tutorialDoneCount();
    guideCount.textContent = `${tutorialDone}/${TUTORIAL_STEPS.length}`;
    guideBtn.classList.toggle('is-complete', tutorialDone === TUTORIAL_STEPS.length);
    guideBtn.setAttribute('aria-expanded', String(state.tutorial.open));
    guideBtn.setAttribute('aria-label', `入职指引：已完成 ${tutorialDone} / ${TUTORIAL_STEPS.length}`);
    const usingPlainTerms = state.termMode !== 'pro';
    termToggleValue.textContent = usingPlainTerms ? '易懂' : '专业';
    termToggle.setAttribute('aria-pressed', String(!usingPlainTerms));
    termToggle.setAttribute('aria-label', `切换属性术语，当前${usingPlainTerms ? '易懂' : '专业'}`);
    termToggle.title = `切换属性术语：当前${usingPlainTerms ? '易懂' : '专业'}`;
  }

  function toggleTermMode() {
    state.termMode = state.termMode === 'plain' ? 'pro' : 'plain';
    rememberTermMode(state.termMode);
    renderNav();
    if (state.battle) renderBattle();
    localizeTerms(document.body);
  }

  function renderView() {
    if (state.view === 'character') root.innerHTML = characterHTML();
    else if (state.view === 'equipment') root.innerHTML = equipmentHTML();
    else if (state.view === 'bag') root.innerHTML = bagHTML();
    else if (state.view === 'career') root.innerHTML = careerHTML();
    else root.innerHTML = expeditionHTML();
    root.dataset.currentView = state.view;
    const viewTitle = state.view === 'character'
      ? '人物档案'
      : state.view === 'equipment'
        ? '装备'
        : state.view === 'career'
          ? '职阶图谱'
          : state.view === 'bag'
            ? '背包'
          : '第九区副本';
    document.title = `${viewTitle} · 蓝星人生模拟样机`;
  }

  function renderAll() {
    renderNav();
    renderWallet();
    renderView();
    updateModalState();
    if (state.codex.open) renderCodexBody();
    if (state.merge.open) renderMerge();
    if (state.residueShopOpen) renderResidueShop();
    if (state.gearPreview) renderGearPreview();
    if (state.currencyLedgerOpen) renderCurrencyLedger();
    if (state.bagItemDetailId) renderConsumableDetail();
    if (state.tutorial.open) renderGuide();
    if (state.reward) renderReward();
  }

  function showToast(message) {
    clearTimeout(toastTimer);
    toast.textContent = message;
    toast.hidden = false;
    toastTimer = setTimeout(() => { toast.hidden = true; }, 1800);
  }

  function selectExpeditionNode(nodeId) {
    const node = EXPEDITION_BY_ID[nodeId];
    if (!node || expeditionNodeState(node) === 'locked') return;
    state.expedition.selectedNode = nodeId;
    renderAll();
  }

  function completeExpeditionSelected() {
    const node = EXPEDITION_BY_ID[state.expedition.selectedNode];
    if (!node) return;
    const before = expeditionNodeState(node);
    if (before !== 'available' && before !== 'done') {
      showToast('这一关现在还不能挑战。');
      return;
    }
    const firstClear = before === 'available';
    if (firstClear) state.expedition.done.push(node.id);
    state.expedition.clears[node.id] = (state.expedition.clears[node.id] || 0) + 1;
    markTutorialFlag('node');
    addStarCurrency(node.bounty, `${firstClear ? '首通' : '再战'}酬劳 · ${node.id} ${node.name}`);
    const drop = rollEquipmentDrop(`${node.id} ${node.name}`);
    const bonusDrop = firstClear && node.id === 'N10'
      ? rollEquipmentDrop(`${node.id} 首通额外奖励`, CHAPTER1_FINAL_FIRST_CLEAR_BONUS_TIER)
      : null;
    state.reward = {
      nodeId: node.id,
      nodeName: node.name,
      star: node.bounty,
      drop: { ...drop },
      bonusDrop: bonusDrop ? { ...bonusDrop } : null,
      newlyRevealed: [],
      firstClear,
      clearCount: state.expedition.clears[node.id],
      walletStar: state.currency.star
    };
    if (firstClear) state.expedition.selectedNode = expeditionNextNode()?.id || node.id;
    renderAll();
    rewardPanel.focus({ preventScroll: true });
  }

  /* ---------- 装备掉落与背包 ---------- */

  function rollEquipmentDrop(sourceLabel, forcedTier = null) {
    /* 真随机：每次独立掷大阶（第一章 80% 基准 / 20% 扩增），再在同级中随机具体装备。
       同件可以重复，没有“下一件”顺序；重开页面也不会得到同一套固定序列。 */
    const tierId = forcedTier || (Math.random() * 100 < GEAR_DROP_BASE_CHANCE ? 'baseline' : 'augment');
    const pool = ITEMS.filter((item) => item.tier === tierId);
    const item = pool[Math.floor(Math.random() * pool.length)];
    state.bag.rolls += 1;
    state.inventory[item.id] = inventoryCount(item.id) + 1;
    syncBagGearExtras();
    const drop = {
      kind: 'gear',
      itemId: item.id,
      name: item.name,
      tier: tierId,
      tierName: TIER_BY_ID[tierId].name,
      source: sourceLabel
    };
    state.bag.log.unshift(drop);
    if (state.bag.log.length > 20) state.bag.log.length = 20;
    return drop;
  }

  function openEquipmentItem(itemId) {
    const item = ITEM_BY_ID[itemId];
    if (!item) return;
    state.dismantleConfirmId = null;
    state.selectedItem = itemId;
    state.selectedSlot = item.slot;
    state.filter = 'all';
    state.view = 'equipment';
    state.phoneEquipPane = 'detail';
    markTutorialFlag('equipment');
    try { window.history.replaceState(null, '', '#equipment'); } catch { /* file:// fallback */ }
    renderAll();
    window.scrollTo(0, 0);
  }

  function useConsumable(itemId) {
    const item = CONSUMABLE_BY_ID[itemId];
    if (!item) return;
    if (state.bag.prepared.includes(itemId)) {
      showToast(`下一场已经准备了「${item.name}」；同一种补给只带一份。`);
      return;
    }
    if ((state.bag.consumables[itemId] || 0) <= 0) {
      showToast(`「${item.name}」已经用完了。`);
      return;
    }
    state.bag.consumables[itemId] -= 1;
    state.bag.prepared.push(itemId);
    markTutorialFlag('item');
    renderAll();
    showToast(`已准备「${item.name}」：下一场关卡战斗，${item.effectText.replace('下一场关卡战斗：', '')}。`);
  }

  /* ---------- 职阶：通关进度 + 属性门槛 ---------- */

  function careerCurrentPosition() {
    return CAREER_POSITION_BY_ID[state.career.positionId] || CAREER_POSITION_BY_ID[CAREER_START_POSITION_ID];
  }

  function careerSelectedPosition() {
    return CAREER_POSITION_BY_ID[state.career.selectedPositionId] || careerCurrentPosition();
  }

  function careerRequirementsMet(position) {
    if (!position) return false;
    const requiredClear = CAREER_TIER_CLEAR[position.tier];
    if (requiredClear && !state.expedition.done.includes(requiredClear)) return false;
    const totals = computeTotals();
    return Object.entries(position.attrs).every(([attrId, required]) => (totals[attrId] || 0) >= required);
  }

  function careerIsNextPosition(position) {
    const current = careerCurrentPosition();
    if (!position || position.id === current.id) return false;
    if (current.tier === 0) return position.tier === 1;
    if (position.tier === current.tier) return position.department !== current.department;
    return position.tier === current.tier + 1;
  }

  function selectCareerPosition(positionId) {
    if (!CAREER_POSITION_BY_ID[positionId]) return;
    state.career.selectedPositionId = positionId;
    renderAll();
  }

  function promoteToCareerPosition(positionId) {
    const current = careerCurrentPosition();
    const target = CAREER_POSITION_BY_ID[positionId];
    if (!target || target.id === current.id) return;
    if (!careerIsNextPosition(target)) {
      showToast('只能平级转任或晋升到下一职，不能越级。');
      return;
    }
    if (!careerRequirementsMet(target)) {
      showToast('所选职位的通关进度或属性门槛尚未达标。');
      return;
    }
    state.career.positionId = target.id;
    state.career.selectedPositionId = target.id;
    state.career.history.unshift({
      from: current.title,
      to: target.title,
      how: target.tier > current.tier ? '晋升' : '转任'
    });
    if (state.career.history.length > 12) state.career.history.length = 12;
    renderAll();
    showToast(`已${target.tier > current.tier ? '晋升' : '转任'}为「${target.title}」· ${CAREER_DEPARTMENT_BY_ID[target.department].name}。`);
  }

  function battleSnapshot(battle) {
    return {
      playerHp: battle.player.hp, foeHp: battle.foe.hp, playerPrecog: battle.precogLeft, round: battle.round || 0,
      foeShield: battle.foe.shield || 0, foeCharging: Boolean(battle.foe.charging) && battle.foe.hp > 0
    };
  }

  function battleEventHTML(event) {
    if (event.kind === 'round') {
      return `<div class="battle-round"><span>${escapeHTML(event.text)}</span></div>`;
    }
    const side = event.side === 'player' ? 'player' : 'foe';
    const labels = { precog: '预判', crit: '暴击', guard: '守势', effect: '特效', charge: '蓄势', shield: '护盾', interrupt: '打断', heavy: '重击' };
    const tag = labels[event.kind] || (side === 'player' ? '你' : '敌');
    return `<div class="battle-event is-${side} is-${event.kind}"><span class="battle-event-tag">${tag}</span><span>${escapeHTML(event.text)}</span></div>`;
  }

  function battleEnemyIntent(battle) {
    if (!battle || battle.phase !== 'player') return null;
    const { foe, player, tactic } = battle;
    const hit = battleHitThreshold(foe, player);
    const normalDamage = battleDamage(foe, player);
    const guardPct = Math.round(battleGuardReduction(battle) * 100);
    if (foe.charging) {
      if (foe.chargeStartedRound === battle.round) {
        return {
          kind: 'charging',
          title: '蓄势中 · 本回合不会攻击',
          text: `下回合将发动 ${tactic.mult} 倍重击（预计 ${Math.ceil(normalDamage * tactic.mult)}）。用「预判」命中可以打断。`
        };
      }
      const heavyDamage = Math.ceil(normalDamage * tactic.mult);
      return {
        kind: 'heavy',
        title: `${tactic.name} · 重击将至`,
        text: battle.playerFirst
          ? `命中率 ${hit}% · 预计 ${heavyDamage}；「预判」命中可打断，或「守势」减伤 ${guardPct}%。`
          : `命中率 ${hit}% · 预计 ${heavyDamage}；敌方先结算，本回合无法用预判打断，请用「守势」减伤 ${guardPct}%。`
      };
    }
    const critChance = battleCritChance(foe);
    const critDamage = Math.ceil(normalDamage * BATTLE_CRIT_MULT);
    const extra = tactic?.kind === 'interference' ? `；命中后令你下一次攻击命中率 −${tactic.amount}%` : '';
    return {
      kind: tactic?.kind === 'interference' ? 'interference' : 'attack',
      title: tactic?.kind === 'interference' ? '普通攻击 · 附带干扰' : '普通攻击',
      text: `命中率 ${hit}% · 伤害 ${normalDamage}（暴击 ${critDamage}，概率 ${critChance}%）${extra}`
    };
  }

  function renderBattle() {
    const battle = state.battle;
    if (!battle) {
      battleBody.innerHTML = '';
      battleGearSlot.innerHTML = '';
      return;
    }
    const node = EXPEDITION_BY_ID[battle.nodeId];
    const snap = battleSnapshot(battle);
    const victory = battle.phase === 'victory';
    const playerPct = Math.max(0, Math.min(100, Math.round((snap.playerHp / battle.player.hpMax) * 100)));
    const foePct = Math.max(0, Math.min(100, Math.round((snap.foeHp / battle.foe.hpMax) * 100)));
    const tactic = battle.tactic;
    const statsHTML = (unit) => `
      <div class="battle-stats">
        <span><i>输出载荷</i><b>${unit.output}</b></span>
        <span><i>缓冲基线</i><b>${unit.buffer}</b></span>
        <span><i>机动幅值</i><b>${unit.mobility}</b></span>
        <span><i>校准精度</i><b>${unit.calibration}</b></span>
        <span><i>偏移余量</i><b>${unit.evasion}</b></span>
        <span><i>概率容差</i><b>${unit.tolerance}</b></span>
      </div>`;
    const gear = battle.gear;
    const gearPanelHTML = gear ? `<details class="battle-gear">
        <summary><span>装备特效</span><b>${gear.specials.length}</b><small>展开查看本场生效效果</small></summary>
        <div class="battle-gear-list">
          ${gear.specials.map((effect) => `<div class="battle-gear-row is-special"><span class="battle-gear-tag">专属</span><span>${escapeHTML(effect.text)}</span><small>${escapeHTML(effect.itemName)}</small></div>`).join('')}
        </div>
      </details>` : '';
    const logHTML = battle.events.map(battleEventHTML).join('');
    const outcomeLine = victory
      ? `自动战斗胜利 · 共 ${battle.rounds} 回合`
      : battle.reachedRoundLimit
        ? '回合已满，未能通过'
        : '本场挑战失败';
    const footHTML = victory
      ? `<span class="battle-foot-state is-victory">自动战斗完成 · 胜利</span><button class="btn btn-primary" type="button" data-action="battle-confirm">确认战果</button>`
      : `<span class="battle-foot-state is-defeat">${outcomeLine} · 关卡未通过</span><button class="btn" type="button" data-action="close-battle">返回副本</button>`;

    battleKicker.textContent = `AUTO BATTLE / ${battle.nodeId}`;
    battleTitle.textContent = `自动战斗 · ${battle.nodeName}`;
    battleGearSlot.innerHTML = gearPanelHTML;
    battleBody.innerHTML = `
      <div class="battle-plan">
        <div>
          <span>当前关卡</span>
          <b>${escapeHTML(battle.nodeId)} ${escapeHTML(battle.nodeName)}</b>
          <small>${battle.preparedNames?.length ? `战前补给：${escapeHTML(battle.preparedNames.join('、'))}` : '一关一场 · 自动打完'}</small>
        </div>
        <p>${escapeHTML(node?.gist || '')}</p>
      </div>

      <div class="battle-auto-banner ${victory ? 'is-victory' : 'is-defeat'}">
        <span>AUTO RESOLVE / 自动结算</span>
        <strong>${victory ? '胜' : '败'}</strong>
        <p>${outcomeLine}。自动使用本场全部预判次数，其余普通出手；不再需要每回合选择普通 / 预判 / 守势。结果由当前装备决定。</p>
      </div>
      ${tactic ? `<div class="battle-tactic is-${tactic.kind}">
        <span>敌方战技</span>
        <b>${escapeHTML(tactic.name)}</b>
        <small>${escapeHTML(tactic.text)}</small>
      </div>` : ''}

      <div class="battle-arena">
        <article class="battle-fighter is-player">
          <header class="battle-fighter-head">
            <span>执行者</span>
            <h3>你</h3>
          </header>
          <div class="battle-hp-row"><span>生命稳态</span><b>${snap.playerHp} / ${battle.player.hpMax}</b></div>
          <div class="battle-bar is-player" role="progressbar" aria-label="你的生命稳态" aria-valuemin="0" aria-valuemax="${battle.player.hpMax}" aria-valuenow="${snap.playerHp}"><span style="width:${playerPct}%"></span></div>
          ${statsHTML(battle.player)}
        </article>

        <div class="battle-center" aria-label="战斗结果">
          <span>RESULT</span>
          <b>${victory ? '胜' : '败'}</b>
          <small>${battle.rounds} 回合</small>
        </div>

        <article class="battle-fighter is-foe">
          <header class="battle-fighter-head">
            <span>对抗目标</span>
            <h3>${escapeHTML(battle.foe.name)}</h3>
          </header>
          <div class="battle-hp-row"><span>稳态</span><b>${snap.foeHp} / ${battle.foe.hpMax}</b>${snap.foeShield > 0 ? `<em class="battle-shield-chip">护盾 ${snap.foeShield}</em>` : ''}</div>
          <div class="battle-bar is-foe" role="progressbar" aria-label="对方稳态" aria-valuemin="0" aria-valuemax="${battle.foe.hpMax}" aria-valuenow="${snap.foeHp}"><span style="width:${foePct}%"></span></div>
          ${statsHTML(battle.foe)}
        </article>
      </div>

      <div class="battle-summary">
        <span>暴击 <b>${battle.stats.critHits}</b></span>
        <span>预判命中 <b>${battle.stats.precogHits}</b></span>
        <span>打断蓄势 <b>${battle.stats.interrupts}</b></span>
        <span>敌方重击 <b>${battle.stats.heavyHits}</b></span>
        <span>护盾吸收 <b>${battle.stats.shieldAbsorbed}</b></span>
        ${battle.stats.gearTriggers > 0 ? `<span>装备特效触发 <b>${battle.stats.gearTriggers}</b></span>` : ''}
        ${battle.stats.interferenceHits > 0 ? `<span>受到干扰 <b>${battle.stats.interferenceHits}</b></span>` : ''}
      </div>

      <details class="battle-report">
        <summary>查看自动战斗记录 <small>${battle.events.length} 条</small></summary>
        <div class="battle-log" aria-label="自动战斗记录">${logHTML}</div>
      </details>

      <p class="battle-disclaimer">演示口径：生命稳态只在这场战斗内消耗，战后不写入人物档案；跨关卡损耗与疗养未接入。本场使用当前装备属性作为战斗快照。</p>
      <div class="battle-foot">${footHTML}</div>`;

    const logEl = battleBody.querySelector('.battle-log');
    if (logEl) logEl.scrollTop = logEl.scrollHeight;
  }

  function battleNextRoll(battle) {
    battle.rng = (Math.imul(battle.rng, 1664525) + 1013904223) >>> 0;
    return 1 + Math.floor((battle.rng / 4294967296) * 100);
  }

  function battlePushEvent(battle, event) {
    battle.events.push({ round: battle.round, ...event, ...battleSnapshot(battle) });
    battle.visible = battle.events.length;
  }

  function focusBattleAction() {
    requestAnimationFrame(() => {
      if (!state.battle) return;
      if (state.battle.phase === 'player') {
        battlePanel.focus({ preventScroll: true });
        return;
      }
      const preferred = battleBody.querySelector('[data-action="battle-confirm"], [data-action="close-battle"]');
      if (preferred) preferred.focus({ preventScroll: true });
    });
  }

  function finishTurnBattle(outcome, reachedRoundLimit = false) {
    const battle = state.battle;
    if (!battle) return;
    battle.outcome = outcome;
    battle.phase = outcome;
    battle.reachedRoundLimit = reachedRoundLimit;
    battle.rounds = battle.round;
    battle.visible = battle.events.length;
    renderBattle();
    focusBattleAction();
  }

  function battleFoeAct(battle, guarding = false) {
    const { player, foe, tactic, stats } = battle;
    const round = battle.round;
    if (foe.chargeInterruptedRound === round) {
      foe.chargeInterruptedRound = 0;
      return;
    }
    if (foe.charging) {
      if (foe.chargeStartedRound === round) return;
      foe.charging = false;
      const threshold = battleHitThreshold(foe, player);
      const roll = battleNextRoll(battle);
      if (roll <= threshold) {
        const before = player.hp;
        const normalDamage = battleDamage(foe, player);
        let damage = Math.ceil(normalDamage * tactic.mult);
        if (guarding) damage = battleGuardDamage(battle, damage);
        battleApplyDamage(player, damage);
        stats.heavyHits += 1;
        battlePushEvent(battle, {
          kind: 'heavy', side: 'foe',
          text: `命中率 ${threshold}%，掷出 ${roll} → 「${tactic.name}」重击命中；输出载荷 ${foe.output} − 你的缓冲基线 ${player.buffer} = ${normalDamage}，重击 ×${tactic.mult} → ${Math.ceil(normalDamage * tactic.mult)}${guarding ? `；守势减免 → ${damage}` : ''}；你 ${before} → ${player.hp}`
        });
      } else {
        battlePushEvent(battle, {
          kind: 'miss', side: 'foe',
          text: `命中率 ${threshold}%，掷出 ${roll} →「${tactic.name}」重击落空`
        });
      }
      return;
    }
    const threshold = battleHitThreshold(foe, player);
    const roll = battleNextRoll(battle);
    if (roll <= threshold) {
      const critChance = battleCritChance(foe);
      const critRoll = battleNextRoll(battle);
      const critical = critRoll <= critChance;
      const before = player.hp;
      const normalDamage = battleDamage(foe, player);
      let damage = critical ? Math.ceil(normalDamage * BATTLE_CRIT_MULT) : normalDamage;
      if (guarding) damage = battleGuardDamage(battle, damage);
      battleApplyDamage(player, damage);
      if (critical) stats.foeCritHits += 1;
      let drainText = '';
      if (tactic?.kind === 'interference') {
        player.hitPenalty = Math.max(player.hitPenalty || 0, tactic.amount);
        stats.interferenceHits += 1;
        drainText = `；「${tactic.name}」使你下一次攻击命中率 −${tactic.amount}%`;
      }
      battlePushEvent(battle, {
        kind: critical ? 'crit' : 'hit', side: 'foe',
        text: `命中率 ${threshold}%，掷出 ${roll} → 命中；暴击率 ${critChance}%，掷出 ${critRoll} → ${critical ? '暴击' : '未暴击'}；输出载荷 ${foe.output} − 你的缓冲基线 ${player.buffer} = ${normalDamage}${critical ? `，暴击 ×1.5 → ${Math.ceil(normalDamage * BATTLE_CRIT_MULT)}` : ''}${guarding ? `；守势减免 → ${damage}` : ''}；你 ${before} → ${player.hp}${drainText}`
      });
    } else {
      battlePushEvent(battle, {
        kind: 'miss', side: 'foe',
        text: `命中率 ${threshold}%，掷出 ${roll} → 落空`
      });
    }
  }

  function beginTurnBattleRound(round) {
    const battle = state.battle;
    if (!battle) return;
    battle.round = round;
    battle.rounds = round;
    battle.foe.chargeInterruptedRound = 0;
    battlePushEvent(battle, { kind: 'round', text: `第 ${round} 回合` });
    const tactic = battle.tactic;
    if (battleTacticTriggered(tactic, round)) {
      if (tactic.kind === 'charge' && !battle.foe.charging) {
        battle.foe.charging = true;
        battle.foe.chargeStartedRound = round;
        battlePushEvent(battle, {
          kind: 'charge', side: 'foe',
          text: `${battle.foe.name} 发动「${tactic.name}」开始蓄势；本回合不进行普通攻击。下一回合若未被预判命中打断，将发动 ${tactic.mult} 倍重击。`
        });
      } else if (tactic.kind === 'shield') {
        const before = battle.foe.shield;
        const gain = Math.ceil(battle.foe.hpMax * tactic.ratio);
        battle.foe.shield = Math.max(battle.foe.shield, gain);
        battlePushEvent(battle, {
          kind: 'shield', side: 'foe',
          text: `${battle.foe.name} 发动「${tactic.name}」：护盾 ${before} → ${battle.foe.shield}（先吸收本回合的稳态损耗）。`
        });
      }
    }
    battle.phase = 'player';
    renderBattle();
    focusBattleAction();
  }

  function startBattleTurnRound() {
    const battle = state.battle;
    if (!battle || battle.phase !== 'intro') return;
    state.bag.prepared = [];
    beginTurnBattleRound(1);
  }

  function takeBattleTurn(action) {
    const battle = state.battle;
    if (!battle || battle.phase !== 'player') return;
    if (!['normal', 'precog', 'guard'].includes(action)) return;
    const { player, foe, tactic, stats } = battle;
    const guarding = action === 'guard';
    let focusBonus = 0;
    const freePrecog = Boolean(battle.gear.mods.firstPrecogFree) && !battle.gear.firstPrecogFreeUsed;

    if (action === 'precog') {
      if (battle.precogLeft <= 0 && !freePrecog) return;
      if (freePrecog) {
        battle.gear.firstPrecogFreeUsed = true;
        stats.gearTriggers += 1;
        battlePushEvent(battle, {
          kind: 'effect', side: 'player',
          text: '装备特效：本场第一次预判不消耗预判次数。'
        });
      } else {
        battle.precogLeft -= 1;
      }
      focusBonus = BATTLE_PRECOG_BONUS;
      battlePushEvent(battle, {
        kind: 'precog', side: 'player',
        text: `预判出手：余 ${battle.precogLeft} / ${battle.precogMax} 次，本击命中率 +${BATTLE_PRECOG_BONUS}${foe.charging ? '；命中可打断蓄势' : ''}`
      });
    } else if (guarding) {
      stats.guardUses += 1;
      battlePushEvent(battle, {
        kind: 'guard', side: 'player',
        text: `守势：本回合不出手；本回合受到的伤害减免 ${Math.round(battleGuardReduction(battle) * 100)}%`
      });
    }

    if (!battle.playerFirst) {
      battleFoeAct(battle, guarding);
      if (player.hp <= 0) { finishTurnBattle('defeat'); return; }
    }

    if (!guarding) {
      const threshold = battlePlayerHitChance(battle, focusBonus);
      const usedMissRecovery = Boolean(battle.gear.missRecoveryReady);
      battle.gear.missRecoveryReady = false;
      const usedPenalty = player.hitPenalty || 0;
      player.hitPenalty = 0;
      const recoveryText = usedMissRecovery ? `（装备特效 +${battle.gear.mods.missRecoveryHitBonus}%）` : '';
      const penaltyText = usedPenalty ? `（干扰 −${usedPenalty}%）` : '';
      const roll = battleNextRoll(battle);
      if (roll <= threshold) {
        const beforeHp = foe.hp;
        const beforeShield = foe.shield;
        const normalDamage = battleDamage(player, foe);
        let damage = normalDamage;
        let critical = false;
        let critChance = 0;
        let critRoll = 0;
        let firstCritical = false;
        let critMultiplier = BATTLE_CRIT_MULT;
        if (action === 'precog') {
          damage = Math.ceil(normalDamage * BATTLE_PRECOG_MULT);
          stats.precogHits += 1;
        } else {
          critChance = battlePlayerCritChance(battle);
          critRoll = battleNextRoll(battle);
          critical = critRoll <= critChance;
          if (critical) {
            if (!battle.gear.firstCritUsed) {
              firstCritical = true;
              critMultiplier += battle.gear.mods.firstCritDamageBonus || 0;
              battle.gear.firstCritUsed = true;
            }
            damage = Math.ceil(normalDamage * critMultiplier);
            stats.critHits += 1;
          }
        }
        const dealt = battleApplyDamage(foe, damage);
        stats.shieldAbsorbed += dealt.absorbed;
        let interrupted = false;
        if (action === 'precog' && foe.charging && foe.hp > 0) {
          foe.charging = false;
          foe.chargeInterruptedRound = battle.round;
          stats.interrupts += 1;
          interrupted = true;
        }
        const shieldText = beforeShield > 0 || foe.shield > 0 ? `；护盾 ${beforeShield} → ${foe.shield}` : '';
        const critText = action === 'precog'
          ? `；预判 ×1.25 → ${damage}`
          : critical
            ? `；暴击率 ${critChance}%，掷出 ${critRoll} → 暴击，×${firstCritical ? critMultiplier.toFixed(2) : '1.5'} → ${damage}`
            : `；暴击率 ${critChance}%，掷出 ${critRoll} → 未暴击`;
        battlePushEvent(battle, {
          kind: action === 'precog' ? 'precog' : critical ? 'crit' : 'hit', side: 'player',
          text: `命中率 ${threshold}%${recoveryText}${penaltyText}，掷出 ${roll} → ${action === 'precog' ? '预判命中' : '命中'}${critText}；输出载荷 ${player.output} − 对方缓冲基线 ${foe.buffer} = ${normalDamage}${shieldText}；${foe.name} 稳态 ${beforeHp} → ${foe.hp}`
        });
        if (interrupted) {
          battlePushEvent(battle, {
            kind: 'interrupt', side: 'player',
            text: `预判命中打断「${tactic.name}」的蓄势；${foe.name} 本回合无法行动。`
          });
        }
      } else {
        battlePushEvent(battle, {
          kind: 'miss', side: 'player',
          text: `命中率 ${threshold}%${recoveryText}${penaltyText}，掷出 ${roll} → 落空`
        });
        if (battle.gear.mods.missRecoveryHitBonus && !battle.gear.missRecoveryUsed) {
          battle.gear.missRecoveryUsed = true;
          battle.gear.missRecoveryReady = true;
          stats.gearTriggers += 1;
          battlePushEvent(battle, {
            kind: 'effect', side: 'player',
            text: `装备特效：下一次玩家攻击命中率 +${battle.gear.mods.missRecoveryHitBonus}%。`
          });
        }
      }
    }
    if (foe.hp <= 0) { finishTurnBattle('victory'); return; }
    if (battle.playerFirst) {
      battleFoeAct(battle, guarding);
      if (player.hp <= 0) { finishTurnBattle('defeat'); return; }
    }
    if (battle.round >= BATTLE_MAX_ROUNDS) { finishTurnBattle('defeat', true); return; }
    beginTurnBattleRound(battle.round + 1);
  }

  function openExpeditionBattle() {
    const node = EXPEDITION_BY_ID[state.expedition.selectedNode];
    if (!node) return;
    const nodeState = expeditionNodeState(node);
    if (nodeState !== 'available' && nodeState !== 'done') {
      showToast('这一关现在还不能挑战。');
      return;
    }
    const plan = buildBattlePlan(node);
    previousFocus = document.activeElement;
    const lastEvent = plan.events[plan.events.length - 1] || {};
    state.bag.prepared = [];
    state.battle = {
      ...plan,
      player: { ...plan.player, hp: lastEvent.playerHp ?? plan.player.hp },
      foe: {
        ...plan.foe,
        hp: lastEvent.foeHp ?? plan.foe.hp,
        shield: lastEvent.foeShield || 0,
        charging: Boolean(lastEvent.foeCharging) && (lastEvent.foeHp ?? plan.foe.hp) > 0
      },
      stats: { ...plan.stats },
      events: plan.events.map((event) => ({ ...event })),
      outcome: plan.outcome,
      phase: plan.outcome,
      precogLeft: lastEvent.playerPrecog ?? plan.precogLeft,
      rounds: plan.rounds,
      round: plan.rounds,
      reachedRoundLimit: Boolean(plan.reachedRoundLimit),
      open: true,
      visible: plan.events.length
    };
    updateModalState();
    renderBattle();
    battlePanel.focus({ preventScroll: true });
  }

  function closeBattle() {
    if (!state.battle) return;
    state.battle = null;
    updateModalState();
    battleBody.innerHTML = '';
    battleGearSlot.innerHTML = '';
    if (previousFocus && document.contains(previousFocus)) previousFocus.focus({ preventScroll: true });
    previousFocus = null;
  }

  function confirmBattleVictory() {
    const battle = state.battle;
    if (!battle || battle.phase !== 'victory') return;
    state.battle = null;
    updateModalState();
    battleBody.innerHTML = '';
    battleGearSlot.innerHTML = '';
    previousFocus = null;
    const node = EXPEDITION_BY_ID[battle.nodeId];
    if (node) {
      state.expedition.selectedNode = node.id;
      completeExpeditionSelected();
    }
  }

  function handleMergeTier(tierId) {
    if (!MERGE_TIERS.includes(tierId)) return;
    state.merge.tier = tierId;
    state.merge.lastResult = null;
    state.merge.selected = defaultMergeSelection(tierId);
    renderMerge();
  }

  function handleMergeItem(itemId) {
    const item = ITEM_BY_ID[itemId];
    if (!item || item.tier !== state.merge.tier) return;
    if (state.merge.lastResult) state.merge.lastResult = null;
    if (state.merge.selected.length >= 5) {
      showToast('叠格台最多放五件；可用「撤回上一件」调整。');
      return;
    }
    const picked = state.merge.selected.filter((id) => id === itemId).length;
    if (picked >= inventoryCount(itemId)) {
      showToast(`「${item.name}」的可用件数已经放完了。`);
      return;
    }
    state.merge.selected.push(itemId);
    renderMerge();
  }

  function resetMergeSelection() {
    state.merge.lastResult = null;
    state.merge.selected = [];
    renderMerge();
  }

  function onDocumentClick(event) {
    const target = event.target;
    if (!(target instanceof Element)) return;

    if (target === codexBackdrop) { closeCodex(); return; }
    if (target === mergeBackdrop) { closeMerge(); return; }
    if (target === residueShopBackdrop) { closeResidueShop(); return; }
    if (target === battleBackdrop) { closeBattle(); return; }
    if (target === rewardBackdrop) { closeReward(); return; }
    if (target === currencyBackdrop) { closeCurrencyLedger(); return; }
    if (target === bagItemBackdrop) { closeConsumableDetail(); return; }
    if (target === guideBackdrop) { closeGuide(); return; }
    if (target === gearPreviewBackdrop) { closeGearPreview(); return; }

    const guideStepButton = target.closest('[data-guide-go]');
    if (guideStepButton) { guideGo(guideStepButton.dataset.guideGo); return; }

    const viewButton = target.closest('[data-view]');
    if (viewButton) { setView(viewButton.dataset.view); return; }

    const careerNodeButton = target.closest('[data-career-node]');
    if (careerNodeButton) { selectCareerPosition(careerNodeButton.dataset.careerNode); return; }

    const bagGearButton = target.closest('[data-bag-gear]');
    if (bagGearButton) { openEquipmentItem(bagGearButton.dataset.bagGear); return; }

    const consumableButton = target.closest('[data-consumable-open]');
    if (consumableButton) { openConsumableDetail(consumableButton.dataset.consumableOpen); return; }

    const expNodeButton = target.closest('[data-exp-node]');
    if (expNodeButton) { selectExpeditionNode(expNodeButton.dataset.expNode); return; }

    const codexButton = target.closest('#codexBtn');
    if (codexButton) { openCodex(state.codex.entryId || 'hp'); return; }

    const categoryButton = target.closest('[data-codex-cat]');
    if (categoryButton) {
      state.codex.category = categoryButton.dataset.codexCat;
      renderCodexBody();
      return;
    }

    const codexEntryButton = target.closest('[data-codex-entry]');
    if (codexEntryButton) {
      state.codex.entryId = codexEntryButton.dataset.codexEntry;
      renderCodexBody();
      return;
    }

    const codexTrigger = target.closest('[data-codex]');
    if (codexTrigger) { openCodex(codexTrigger.dataset.codex); return; }

    const actionButton = target.closest('[data-action]');
    if (actionButton) {
      const action = actionButton.dataset.action;
      if (action === 'close-codex') { closeCodex(); return; }
      if (action === 'toggle-terms') { toggleTermMode(); return; }
      if (action === 'close-merge') { closeMerge(); return; }
      if (action === 'open-merge') { openMerge(); return; }
      if (action === 'open-residue-shop') { openResidueShop(); return; }
      if (action === 'close-residue-shop') { closeResidueShop(); return; }
      if (action === 'open-gear-preview') { openGearPreview(actionButton.dataset.item, actionButton.dataset.origin || 'workshop'); return; }
      if (action === 'close-gear-preview') { closeGearPreview(); return; }
      if (action === 'shop-buy-shard') { buyResidueShard(); return; }
      if (action === 'shop-buy-gear') { buyResidueGear(actionButton.dataset.item, actionButton.dataset.limited === 'true'); return; }
      if (action === 'enhance-selected') { enhanceSelected(); return; }
      if (action === 'star-up-selected') { starUpSelected(); return; }
      if (action === 'dismantle-ask') { askDismantleSelected(); return; }
      if (action === 'dismantle-cancel') { cancelDismantle(); return; }
      if (action === 'dismantle-confirm') { confirmDismantleSelected(); return; }
      if (action === 'open-equipment') { setView('equipment'); return; }
      if (action === 'phone-tab') { setPhonePane(actionButton.dataset.phoneView, actionButton.dataset.phoneTab); return; }
      if (action === 'show-all-items') { state.filter = 'all'; renderAll(); return; }
      if (action === 'equip-selected') { equipSelected(); return; }
      if (action === 'unequip-selected') { unequipSelected(); return; }
      if (action === 'merge-tier') { handleMergeTier(actionButton.dataset.tier); return; }
      if (action === 'merge-reset') { resetMergeSelection(); return; }
      if (action === 'merge-confirm') { performMerge(); return; }
      if (action === 'merge-continue') { continueAfterMerge(); return; }
      if (action === 'merge-undo') { undoMergeItem(); return; }
      if (action === 'expedition-battle') { openExpeditionBattle(); return; }
      if (action === 'battle-start') { startBattleTurnRound(); return; }
      if (action === 'battle-normal') { takeBattleTurn('normal'); return; }
      if (action === 'battle-precog') { takeBattleTurn('precog'); return; }
      if (action === 'battle-guard') { takeBattleTurn('guard'); return; }
      if (action === 'battle-confirm') { confirmBattleVictory(); return; }
      if (action === 'close-battle') { closeBattle(); return; }
      if (action === 'reward-close') { closeReward(); return; }
      if (action === 'open-currency') { openCurrencyLedger(); return; }
      if (action === 'close-currency') { closeCurrencyLedger(); return; }

      if (action === 'career-promote') { promoteToCareerPosition(state.career.selectedPositionId); return; }
      if (action === 'use-consumable') { useConsumable(actionButton.dataset.item); return; }
      if (action === 'close-bag-item') { closeConsumableDetail(); return; }
      if (action === 'open-guide') { openGuide(); return; }
      if (action === 'close-guide') { closeGuide(); return; }
    }

    const mergeItemButton = target.closest('[data-merge-item]');
    if (mergeItemButton) { handleMergeItem(mergeItemButton.dataset.mergeItem); return; }

    const itemButton = target.closest('[data-item]');
    if (itemButton) { selectItem(itemButton.dataset.item); return; }

    const slotButton = target.closest('[data-slot]');
    if (slotButton) { handleSlotClick(slotButton.dataset.slot); }
  }

  function onKeyDown(event) {
    if (event.key === 'Escape') {
      if (state.gearPreview) { event.preventDefault(); closeGearPreview(); return; }
      if (state.tutorial.open) { event.preventDefault(); closeGuide(); return; }
      if (state.reward) { event.preventDefault(); closeReward(); return; }
      if (state.battle?.open) { event.preventDefault(); closeBattle(); return; }
      if (state.merge.open) { event.preventDefault(); closeMerge(); return; }
      if (state.residueShopOpen) { event.preventDefault(); closeResidueShop(); return; }
      if (state.codex.open) { event.preventDefault(); closeCodex(); return; }
      if (state.currencyLedgerOpen) { event.preventDefault(); closeCurrencyLedger(); return; }
      if (state.bagItemDetailId) { event.preventDefault(); closeConsumableDetail(); return; }
    }
    if (state.battle?.open || state.reward || state.currencyLedgerOpen || state.bagItemDetailId || state.tutorial.open || state.residueShopOpen || state.gearPreview) return;
    const target = event.target;
    const typing = target instanceof Element && (
      target.matches('input, textarea, select') || target.closest('[contenteditable="true"]')
    );
    if (typing) return;

    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      if (state.codex.open) closeCodex();
      else if (!state.merge.open) openCodex(state.codex.entryId || 'hp');
      return;
    }
    if (!event.ctrlKey && !event.metaKey && !event.altKey && event.key.toLowerCase() === 'k' && !state.codex.open && !state.merge.open) {
      event.preventDefault();
      openCodex(state.codex.entryId || 'hp');
    }
  }

  window.addEventListener('hashchange', () => {
    if (state.codex.open || state.merge.open || state.residueShopOpen || state.gearPreview || state.battle?.open || state.reward || state.currencyLedgerOpen || state.bagItemDetailId || state.tutorial.open) return;
    const next = hashToView();
    if (next !== state.view) {
      state.view = next;
      renderAll();
    }
  });

  codexSearch.addEventListener('input', (event) => {
    state.codex.query = event.target.value;
    renderCodexBody();
  });

  document.addEventListener('click', onDocumentClick);
  document.addEventListener('keydown', onKeyDown);

  let termLocalizationScheduled = false;
  function queueTermLocalization() {
    if (termLocalizationScheduled) return;
    termLocalizationScheduled = true;
    queueMicrotask(() => {
      termLocalizationScheduled = false;
      localizeTerms(document.body);
    });
  }

  renderCodexCats();
  renderAll();
  if (!state.tutorial.welcomeDismissed) openGuide();
  localizeTerms(document.body);
  new MutationObserver(queueTermLocalization).observe(document.body, {
    childList: true,
    subtree: true,
    characterData: true
  });

  /* QA / 作者调试接口。只操作这个样机的局部状态。 */
  window.__idlePrototype = {
    getState() {
      return {
        view: state.view,
        phoneCharacterPane: state.phoneCharacterPane,
        phoneEquipPane: state.phoneEquipPane,
        termMode: state.termMode,
        attributes: computeTotals(),
        items: ITEMS.map((item) => ({
          id: item.id,
          name: item.name,
          slot: item.slot,
          tier: item.tier,
          tierName: TIER_BY_ID[item.tier].name,
          tierOrder: TIER_BY_ID[item.tier].order,
          type: item.type ?? null,
          effects: { ...item.effects },
          desc: item.desc
        })),
        gearTraits: Object.fromEntries(ITEMS.map((item) => {
          const trait = gearTraitFor(item);
          return [item.id, { id: trait?.id || null, text: trait?.text || '', mods: trait?.mods || {} }];
        })),
        equipped: { ...state.equipped },
        memoryTotal: state.memoryTotal,
        memoryAvailable: state.memoryAvailable,
        unlockedSlots: SLOTS.filter(isSlotUnlocked).map((slot) => slot.id),
        selectedSlot: state.selectedSlot,
        filter: state.filter,
        selectedItem: state.selectedItem,
        codexOpen: state.codex.open,
        codexEntryId: state.codex.entryId,
        codexCategory: state.codex.category,
        codexQuery: state.codex.query,
        codexTotal: CODEX_ENTRIES.length,
        mergeOpen: state.merge.open,
        mergeTier: state.merge.tier,
        mergeSelected: [...state.merge.selected],
        mergeSuccessRate: MERGE_SUCCESS_RATE[state.merge.tier] || 0,
        mergeCost: mergeCost(),
        mergeOutcomes: mergeOutcomeGroups().map((group) => ({
          targetId: group.targetId,
          targetName: group.item.name,
          count: group.count,
          percent: group.percent,
          sources: [...group.sources]
        })),
        mergeRolls: state.merge.rolls,
        residue: state.residue,
        synthesisSpent: state.synthesisSpent,
        upgradeMaterials: state.upgradeMaterials,
        growth: Object.fromEntries(Object.entries(state.growth).map(([itemId, growth]) => [itemId, { ...growth }])),
        residueShopOpen: state.residueShopOpen,
        residueShopPurchased: { ...state.residueShopPurchased },
        gearPreview: state.gearPreview ? { ...state.gearPreview } : null,
        dismantleConfirmId: state.dismantleConfirmId,
        mergeLastResult: state.merge.lastResult
          ? { ...state.merge.lastResult, consumed: [...state.merge.lastResult.consumed] }
          : null,
        inventory: { ...state.inventory },
        expedition: {
          selectedNode: state.expedition.selectedNode,
          done: [...state.expedition.done],
          cleared: state.expedition.done.length,
          clears: { ...state.expedition.clears },
          canClose: expeditionCanClose(),
          nextNode: expeditionNextNode()?.id || null,
          nodes: EXPEDITION.nodes.map((node) => ({
            id: node.id,
            name: node.name,
            state: expeditionNodeState(node),
            bounty: node.bounty,
            foeName: node.foe.name,
            tactic: FOE_TACTICS[node.id]?.name || null
          }))
        },
        battle: state.battle ? (() => {
          const snap = battleSnapshot(state.battle);
          return {
            open: state.battle.open,
            phase: state.battle.phase,
            nodeId: state.battle.nodeId,
            visible: state.battle.visible,
            events: state.battle.events.length,
            outcome: state.battle.outcome,
            rounds: state.battle.rounds,
            playerHp: snap.playerHp,
            playerHpMax: state.battle.player.hpMax,
            foeHp: snap.foeHp,
            playerPrecog: snap.playerPrecog,
            precogLeft: state.battle.precogLeft,
            precogMax: state.battle.precogMax,
            round: snap.round,
            foeShield: snap.foeShield || 0,
            foeCharging: Boolean(snap.foeCharging),
            playerFirst: state.battle.playerFirst,
            normalHit: battlePlayerHitChance(state.battle),
            precogHit: battlePlayerHitChance(state.battle, BATTLE_PRECOG_BONUS),
            critChance: battlePlayerCritChance(state.battle),
            guardReduction: Math.round(battleGuardReduction(state.battle) * 100),
            intent: battleEnemyIntent(state.battle),
            tactic: state.battle.tactic ? { kind: state.battle.tactic.kind, name: state.battle.tactic.name, text: state.battle.tactic.text } : null,
            stats: { ...state.battle.stats },
            gear: state.battle.gear ? {
              mods: { ...state.battle.gear.mods },
              firstCritUsed: Boolean(state.battle.gear.firstCritUsed),
              firstPrecogFreeUsed: Boolean(state.battle.gear.firstPrecogFreeUsed),
              missRecoveryUsed: Boolean(state.battle.gear.missRecoveryUsed),
              missRecoveryReady: Boolean(state.battle.gear.missRecoveryReady),
              specials: state.battle.gear.specials.map((effect) => ({ ...effect, mods: { ...effect.mods } }))
            } : null,
            prepared: [...(state.battle.preparedNames || [])]
          };
        })() : null,
        reward: state.reward ? {
          nodeId: state.reward.nodeId,
          nodeName: state.reward.nodeName,
          star: state.reward.star,
          drop: { ...state.reward.drop },
          bonusDrop: state.reward.bonusDrop ? { ...state.reward.bonusDrop } : null,
          newlyRevealed: [...state.reward.newlyRevealed],
          firstClear: state.reward.firstClear !== false,
          clearCount: state.reward.clearCount || 1,
          walletStar: state.reward.walletStar
        } : null,
        currency: {
          star: state.currency.star,
          memoryAvailable: state.memoryAvailable,
          memoryTotal: state.memoryTotal
        },
        currencyLedger: state.currencyLedger.map((entry) => ({ ...entry })),
        currencyLedgerOpen: state.currencyLedgerOpen,
        bagItemDetailId: state.bagItemDetailId,
        career: {
          positionId: state.career.positionId,
          positionTitle: careerCurrentPosition().title,
          selectedPositionId: state.career.selectedPositionId,
          candidateIds: CAREER_POSITIONS.filter(careerIsNextPosition).map((position) => position.id),
          eligibleIds: CAREER_POSITIONS.filter((position) => careerIsNextPosition(position) && careerRequirementsMet(position)).map((position) => position.id),
          history: [...state.career.history]
        },
        bag: {
          consumables: { ...state.bag.consumables },
          prepared: [...state.bag.prepared],
          gear: { ...state.bag.gear },
          gearCount: Object.values(state.bag.gear).reduce((sum, value) => sum + value, 0),
          rolls: state.bag.rolls,
          log: state.bag.log.map((entry) => ({ ...entry })),
          guaranteedDrop: true,
          baseDropChance: GEAR_DROP_BASE_CHANCE,
          dropTiers: [...CHAPTER1_DROP_TIERS],
          finalFirstClearBonusTier: CHAPTER1_FINAL_FIRST_CLEAR_BONUS_TIER
        },
        tutorial: {
          open: state.tutorial.open,
          welcomeDismissed: state.tutorial.welcomeDismissed,
          guideSeen: hasSeenFirstRunGuide(),
          flags: { ...state.tutorial.flags },
          progress: tutorialDoneCount()
        }
      };
    },
    setView,
    toggleTermMode,
    selectSlot: handleSlotClick,
    selectItem,
    equipSelected,
    unequipSelected,
    openCodex,
    closeCodex,
    openMerge,
    closeMerge,
    selectExpeditionNode,
    completeExpeditionSelected,
    openExpeditionBattle,
    previewBattle,
    startBattleTurnRound,
    takeBattleTurn,
    confirmBattleVictory,
    closeBattle,
    closeReward,
    openCurrencyLedger,
    closeCurrencyLedger,
    selectCareerPosition,
    promoteToCareerPosition,
    useConsumable,
    openConsumableDetail,
    closeConsumableDetail,
    openGearPreview,
    closeGearPreview,
    openGuide,
    closeGuide,
    openEquipmentItem,
    setMemory(total) {
      state.memoryTotal = Math.max(0, Number(total) || 0);
      for (const slot of SLOTS) {
        if (slot.threshold && state.memoryTotal < slot.threshold && state.equipped[slot.id]) state.equipped[slot.id] = null;
      }
      renderAll();
    },
    setResidue(amount) {
      state.residue = Math.max(0, Math.floor(Number(amount) || 0));
      renderAll();
    },
    setUpgradeMaterials(amount) {
      state.upgradeMaterials = Math.max(0, Math.floor(Number(amount) || 0));
      renderAll();
    },
    setInventoryCount(itemId, count) {
      const item = ITEM_BY_ID[itemId];
      if (!item) return;
      state.inventory[itemId] = Math.max(0, Math.floor(Number(count) || 0));
      if (state.inventory[itemId] === 0) {
        resetGearGrowth(itemId);
        if (state.equipped[item.slot] === itemId) state.equipped[item.slot] = null;
      }
      syncBagGearExtras();
      renderAll();
    },
    reset() {
      state = initialState();
      state.view = 'character';
      previousFocus = null;
      try { window.history.replaceState(null, '', '#character'); } catch { /* ignore */ }
      document.body.style.overflow = '';
      root.dataset.currentView = 'character';
      battleBody.innerHTML = '';
      battleGearSlot.innerHTML = '';
      rewardBody.innerHTML = '';
      currencyBody.innerHTML = '';
      bagItemBody.innerHTML = '';
      bagItemPanel.removeAttribute('data-tier');
      gearPreviewBody.innerHTML = '';
      gearPreviewPanel.removeAttribute('data-tier');
      gearPreviewReturnFocus = null;
      guideBody.innerHTML = '';
      renderAll();
    }
  };
})();
