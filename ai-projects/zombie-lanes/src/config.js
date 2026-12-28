// 所有数值按 375 宽的设计坐标写，画面整体缩放到实际屏幕
module.exports = {
  W: 375,
  LANES: 3,
  ROAD_INSET: 26, // 道路左右各留出的路肩宽度
  HERO_Y: 0.84, // 主角脚底所在高度，占屏高的比例
  SCROLL: 165, // 地面和道具向下滚动的速度 px/s
  LANE_TIME: 0.13, // 换一道耗时
  INVULN: 0.9, // 受伤后的无敌时间
  ATTACK_GAP: 0.8, // 贴身僵尸两次攻击的间隔
  HERO: { maxHp: 5 },

  // rate 射击间隔，count 每次几发，spread 横向散布，pierce 可穿透几个僵尸
  WEAPONS: {
    pistol: { name: '手枪', rate: 0.36, dmg: 1, speed: 640, ammo: Infinity, count: 1, spread: 0, size: 4, len: 10, pierce: 1, color: '#ffe9a8' },
    rifle: { name: '步枪', rate: 0.12, dmg: 1, speed: 780, ammo: 48, count: 1, spread: 16, size: 3.5, len: 12, pierce: 1, color: '#ffd25a' },
    shotgun: { name: '霰弹枪', rate: 0.7, dmg: 1, speed: 600, ammo: 14, count: 4, spread: 60, size: 4, len: 8, pierce: 1, color: '#ffb067' },
    laser: { name: '激光', rate: 0.55, dmg: 5, speed: 1500, ammo: 12, count: 1, spread: 0, size: 5, len: 70, pierce: Infinity, color: '#62e6ff' },
    flamer: { name: '喷火器', rate: 0.05, dmg: 0.4, speed: 320, ammo: 160, count: 1, spread: 46, size: 9, len: 0, pierce: Infinity, range: 170, color: '#ff8a3d' }
  },

  GEAR: {
    vest: { name: '防弹衣', armor: 3 },
    shield: { name: '护盾', charges: 2 },
    medkit: { name: '急救包', heal: 2 }
  },

  ZOMBIES: {
    walker: { hp: 2, speed: [52, 70], w: 34, h: 58, score: 10, dmg: 1 },
    runner: { hp: 1, speed: [120, 140], w: 28, h: 50, score: 15, dmg: 1 },
    brute: { hp: 9, speed: [34, 42], w: 52, h: 82, score: 40, dmg: 2 }
  }
};
