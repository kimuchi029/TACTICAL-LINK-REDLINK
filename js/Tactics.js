// ============================================================
//  TACTICAL LINK: REDLINE — Tactics.js
//  相性計算・シミュレーションロジック
// ============================================================

const Tactics = (() => {
  // --- 属性三すくみ定義 ---
  // FIRE > WOOD > WATER > FIRE
  const ATTRIBUTES = ['FIRE', 'WATER', 'WOOD'];

  const ADVANTAGE_MAP = {
    FIRE: 'WOOD',
    WOOD: 'WATER',
    WATER: 'FIRE',
  };

  // --- 選手名データ ---
  const PLAYER_NAMES_ALLY = [
    'REINER', 'KAEL', 'ZION', 'VOSS', 'HAZE',
    'DRAKE', 'SHEN', 'RIKU', 'BLAZE', 'NOVA', 'AXEL',
  ];
  const PLAYER_NAMES_ENEMY = [
    'WOLF', 'TITAN', 'SHADE', 'VIPER', 'STORM',
    'RAZOR', 'PHANTOM', 'FLUX', 'IRON', 'BOLT', 'CRUX',
  ];

  // --- ポジション定義 (4-4-2) for 1920x1080 pitch area ---
  // Pitch occupies roughly x:[160..960], y:[60..1020] for ally (left half)
  // and x:[960..1760], y:[60..1020] for enemy (right half)
  const FORMATION_442 = [
    // GK
    { role: 'GK', baseX: 0.08, baseY: 0.5 },
    // DF
    { role: 'LB', baseX: 0.20, baseY: 0.15 },
    { role: 'CB', baseX: 0.18, baseY: 0.38 },
    { role: 'CB', baseX: 0.18, baseY: 0.62 },
    { role: 'RB', baseX: 0.20, baseY: 0.85 },
    // MF
    { role: 'LM', baseX: 0.34, baseY: 0.15 },
    { role: 'CM', baseX: 0.32, baseY: 0.38 },
    { role: 'CM', baseX: 0.32, baseY: 0.62 },
    { role: 'RM', baseX: 0.34, baseY: 0.85 },
    // FW
    { role: 'ST', baseX: 0.44, baseY: 0.35 },
    { role: 'ST', baseX: 0.44, baseY: 0.65 },
  ];

  // --- スロット座標（ピクセル値）を生成 ---
  const PITCH_W = 1920;
  const PITCH_H = 1080;
  const PITCH_PAD_X = 120;
  const PITCH_PAD_Y = 60;
  const FIELD_W = PITCH_W - PITCH_PAD_X * 2;
  const FIELD_H = PITCH_H - PITCH_PAD_Y * 2;

  function generateSlots(isEnemy) {
    return FORMATION_442.map((pos) => {
      let x = PITCH_PAD_X + pos.baseX * FIELD_W;
      let y = PITCH_PAD_Y + pos.baseY * FIELD_H;
      if (isEnemy) {
        x = PITCH_W - x; // mirror
      }
      return { x, y, role: pos.role };
    });
  }

  const ALLY_SLOTS = generateSlots(false);
  const ENEMY_SLOTS = generateSlots(true);

  // --- 選手データ生成 ---
  function createPlayer(id, name, slot, attribute, team) {
    const base = team === 'ally' ? 65 : 60;
    const variance = () => Math.floor(Math.random() * 25);
    return {
      id,
      name,
      team,
      role: slot.role,
      attribute,
      stats: {
        speed: base + variance(),
        pass: base + variance(),
        shoot: base + variance(),
        defense: base + variance(),
      },
      x: slot.x,
      y: slot.y,
      originSlotIndex: id % 11,
    };
  }

  function generateTeam(team) {
    const names = team === 'ally' ? PLAYER_NAMES_ALLY : PLAYER_NAMES_ENEMY;
    const slots = team === 'ally' ? ALLY_SLOTS : ENEMY_SLOTS;
    return names.map((name, i) => {
      const attr = ATTRIBUTES[i % 3];
      const id = team === 'ally' ? i : i + 11;
      return createPlayer(id, name, slots[i], attr, team);
    });
  }

  // --- 相性判定 ---
  function getAdvantage(attrA, attrB) {
    if (attrA === attrB) return 'neutral';
    if (ADVANTAGE_MAP[attrA] === attrB) return 'positive';
    return 'negative';
  }

  // --- リンク計算 ---
  const LINK_RANGE = 300;  // px
  const FACE_ANGLE = Math.PI / 3; // 60° each side = 120° cone

  function distance(a, b) {
    return Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2);
  }

  /**
   * 味方同士のリンクを計算
   * @returns {Array} [{from, to, dist, power, sameAttr}]
   */
  function computeAllyLinks(allyTeam) {
    const links = [];
    for (let i = 0; i < allyTeam.length; i++) {
      for (let j = i + 1; j < allyTeam.length; j++) {
        const d = distance(allyTeam[i], allyTeam[j]);
        if (d < LINK_RANGE) {
          const advantage = getAdvantage(allyTeam[i].attribute, allyTeam[j].attribute);
          const basePower = Math.max(0, 1 - d / LINK_RANGE);
          const power = advantage === 'positive' ? basePower * 1.2 : (advantage === 'negative' ? basePower * 0.8 : basePower);
          links.push({
            from: allyTeam[i],
            to: allyTeam[j],
            dist: d,
            power,
            advantage,
            type: 'ally',
          });
        }
      }
    }
    return links;
  }

  /**
   * 敵との対面リンクを計算
   * 味方選手の前方（右方向）120°内に敵がいれば判定
   * @returns {Array} [{ally, enemy, advantage, dist}]
   */
  function computeEnemyFaceoffs(allyTeam, enemyTeam) {
    const faceoffs = [];
    for (const ally of allyTeam) {
      for (const enemy of enemyTeam) {
        const d = distance(ally, enemy);
        if (d > LINK_RANGE * 1.5) continue;
        // facing direction: ally faces right (+x)
        const dx = enemy.x - ally.x;
        const dy = enemy.y - ally.y;
        const angle = Math.atan2(dy, dx);
        if (Math.abs(angle) < FACE_ANGLE) {
          const advantage = getAdvantage(ally.attribute, enemy.attribute);
          faceoffs.push({ ally, enemy, advantage, dist: d });
        }
      }
    }
    return faceoffs;
  }

  /**
   * チーム総合力を計算
   */
  function computeTeamPower(allyTeam, allyLinks, faceoffs) {
    // Base power from stats
    let totalPower = 0;
    for (const p of allyTeam) {
      totalPower += (p.stats.speed + p.stats.pass + p.stats.shoot + p.stats.defense) / 4;
    }
    // Link bonus
    for (const link of allyLinks) {
      totalPower += link.power * 30;
    }
    // Faceoff bonus/penalty
    for (const f of faceoffs) {
      if (f.advantage === 'positive') totalPower += 15;
      else if (f.advantage === 'negative') totalPower -= 10;
    }
    return Math.max(0, totalPower);
  }

  /**
   * 試合シミュレーション — 得点イベントを生成
   */
  function simulateMatch(allyPower, enemyPower) {
    const total = allyPower + enemyPower;
    const allyRatio = allyPower / total;
    const events = [];
    const numEvents = 4 + Math.floor(Math.random() * 4); // 4~7 events

    let allyScore = 0;
    let enemyScore = 0;
    const scorers = [];

    for (let i = 0; i < numEvents; i++) {
      const time = Math.floor(((i + 1) / (numEvents + 1)) * 90);
      const isAllyGoal = Math.random() < allyRatio;
      // ~40% chance each event is actually a goal
      const isGoal = Math.random() < 0.40;
      if (isGoal) {
        if (isAllyGoal) {
          allyScore++;
          events.push({ time, team: 'ally', type: 'goal' });
        } else {
          enemyScore++;
          events.push({ time, team: 'enemy', type: 'goal' });
        }
      } else {
        events.push({
          time,
          team: isAllyGoal ? 'ally' : 'enemy',
          type: 'chance',
        });
      }
    }

    return { allyScore, enemyScore, events };
  }

  // --- Public API ---
  return {
    ATTRIBUTES,
    ALLY_SLOTS,
    ENEMY_SLOTS,
    LINK_RANGE,
    PITCH_W,
    PITCH_H,
    PITCH_PAD_X,
    PITCH_PAD_Y,
    FIELD_W,
    FIELD_H,
    generateTeam,
    getAdvantage,
    computeAllyLinks,
    computeEnemyFaceoffs,
    computeTeamPower,
    simulateMatch,
    distance,
  };
})();
