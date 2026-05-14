// ============================================================
//  TACTICAL LINK: REDLINE — UI.js
//  GSAP演出・PixiJS描画・プロシージャルサウンド
// ============================================================

const UI = (() => {
  // --- Color constants ---
  const COLORS = {
    bg: 0x0A0E14,
    pitchLine: 0x1E2A38,
    pitchLineBright: 0x2A3A4E,
    positive: 0x00F2FF,
    negative: 0xFF0055,
    highlight: 0xF2FF00,
    white: 0xFFFFFF,
    allyBody: 0x00F2FF,
    enemyBody: 0xFF0055,
    neutral: 0x667788,
  };

  const ATTR_COLORS = {
    FIRE: 0xFF4422,
    WATER: 0x2288FF,
    WOOD: 0x22DD66,
  };

  // --- Audio Context (lazy init) ---
  let audioCtx = null;
  function getAudioCtx() {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    return audioCtx;
  }

  function playTone(freq, duration, type = 'sine', volume = 0.15) {
    try {
      const ctx = getAudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      gain.gain.setValueAtTime(volume, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + duration);
    } catch (e) { /* ignore audio errors */ }
  }

  function playHoverSound() {
    playTone(1800, 0.08, 'square', 0.06);
  }

  function playLinkSound() {
    playTone(2400, 0.2, 'sine', 0.10);
    setTimeout(() => playTone(3200, 0.15, 'sine', 0.08), 60);
  }

  function playGoalSound() {
    playTone(120, 0.5, 'sawtooth', 0.25);
    setTimeout(() => playTone(80, 0.8, 'sawtooth', 0.3), 100);
    setTimeout(() => playTone(200, 0.3, 'square', 0.15), 200);
  }

  function playSnapSound() {
    playTone(1200, 0.1, 'triangle', 0.1);
  }

  // --- Pitch Drawing ---
  function drawPitch(graphics) {
    const W = Tactics.PITCH_W;
    const H = Tactics.PITCH_H;
    const PX = Tactics.PITCH_PAD_X;
    const PY = Tactics.PITCH_PAD_Y;
    const FW = Tactics.FIELD_W;
    const FH = Tactics.FIELD_H;

    graphics.clear();

    // Background grid (tactical device feel)
    graphics.lineStyle(1, COLORS.pitchLine, 0.15);
    const gridSize = 60;
    for (let x = 0; x <= W; x += gridSize) {
      graphics.moveTo(x, 0);
      graphics.lineTo(x, H);
    }
    for (let y = 0; y <= H; y += gridSize) {
      graphics.moveTo(0, y);
      graphics.lineTo(W, y);
    }

    // Pitch outline
    graphics.lineStyle(2, COLORS.pitchLineBright, 0.7);
    graphics.drawRect(PX, PY, FW, FH);

    // Half line
    const cx = W / 2;
    const cy = H / 2;
    graphics.moveTo(cx, PY);
    graphics.lineTo(cx, PY + FH);

    // Center circle
    graphics.drawCircle(cx, cy, 80);

    // Center dot
    graphics.beginFill(COLORS.pitchLineBright, 0.7);
    graphics.drawCircle(cx, cy, 5);
    graphics.endFill();

    // Penalty areas (left)
    const paW = 180;
    const paH = 400;
    graphics.drawRect(PX, cy - paH / 2, paW, paH);
    // Goal area (left)
    graphics.drawRect(PX, cy - 150, 70, 300);

    // Penalty areas (right)
    graphics.drawRect(PX + FW - paW, cy - paH / 2, paW, paH);
    // Goal area (right)
    graphics.drawRect(PX + FW - 70, cy - 150, 70, 300);

    // Penalty arcs
    graphics.arc(PX + paW, cy, 80, -Math.PI / 3, Math.PI / 3, false);
    graphics.moveTo(0, 0);
    graphics.arc(PX + FW - paW, cy, 80, Math.PI - Math.PI / 3, Math.PI + Math.PI / 3, false);

    // Scanline overlay effect
    graphics.lineStyle(1, COLORS.positive, 0.02);
    for (let y = 0; y < H; y += 3) {
      graphics.moveTo(0, y);
      graphics.lineTo(W, y);
    }
  }

  // --- Placement guide grid ---
  function drawPlacementGuide(graphics, slots) {
    graphics.clear();
    graphics.lineStyle(1, COLORS.highlight, 0.25);

    for (const slot of slots) {
      // Diamond shape at each slot
      const s = 22;
      graphics.moveTo(slot.x, slot.y - s);
      graphics.lineTo(slot.x + s, slot.y);
      graphics.lineTo(slot.x, slot.y + s);
      graphics.lineTo(slot.x - s, slot.y);
      graphics.lineTo(slot.x, slot.y - s);

      // Outer ring
      graphics.drawCircle(slot.x, slot.y, 30);
    }
  }

  function clearPlacementGuide(graphics) {
    graphics.clear();
  }

  // --- Player Sprite Creation ---
  function createPlayerVisual(player, container) {
    const group = new PIXI.Container();
    group.x = player.x;
    group.y = player.y;
    group.interactive = true;
    group.buttonMode = true;
    group.cursor = 'pointer';
    group.sortableChildren = true;

    // Hit area
    group.hitArea = new PIXI.Circle(0, 0, 32);

    // Outer glow ring
    const glow = new PIXI.Graphics();
    const glowColor = player.team === 'ally' ? COLORS.allyBody : COLORS.enemyBody;
    glow.beginFill(glowColor, 0.08);
    glow.drawCircle(0, 0, 36);
    glow.endFill();
    glow.zIndex = 0;
    group.addChild(glow);

    // Body circle
    const body = new PIXI.Graphics();
    const bodyColor = player.team === 'ally' ? COLORS.allyBody : COLORS.enemyBody;
    body.lineStyle(2, bodyColor, 0.9);
    body.beginFill(COLORS.bg, 0.9);
    body.drawCircle(0, 0, 26);
    body.endFill();
    body.zIndex = 1;
    group.addChild(body);

    // Attribute indicator (small colored dot)
    const attrDot = new PIXI.Graphics();
    attrDot.beginFill(ATTR_COLORS[player.attribute], 1);
    attrDot.drawCircle(0, -18, 5);
    attrDot.endFill();
    attrDot.zIndex = 2;
    group.addChild(attrDot);

    // Jersey number
    const numText = new PIXI.Text(String(player.id % 11 + 1), {
      fontFamily: 'Orbitron, sans-serif',
      fontSize: 16,
      fontWeight: '700',
      fill: player.team === 'ally' ? '#00F2FF' : '#FF0055',
      align: 'center',
    });
    numText.anchor.set(0.5, 0.5);
    numText.y = 2;
    numText.zIndex = 3;
    group.addChild(numText);

    // Name label below
    const nameText = new PIXI.Text(player.name, {
      fontFamily: 'Orbitron, sans-serif',
      fontSize: 9,
      fontWeight: '400',
      fill: '#8899AA',
      align: 'center',
    });
    nameText.anchor.set(0.5, 0);
    nameText.y = 30;
    nameText.zIndex = 3;
    group.addChild(nameText);

    // Store references
    group.playerData = player;
    group._glow = glow;
    group._body = body;
    group._numText = numText;

    container.addChild(group);
    return group;
  }

  // --- Link Lines Drawing ---
  let linkPulseTimelines = [];

  function drawLinks(graphics, allyLinks, faceoffs) {
    graphics.clear();

    // Kill old GSAP pulses
    for (const tl of linkPulseTimelines) {
      tl.kill();
    }
    linkPulseTimelines = [];

    // All links (Ally and Faceoff)
    const allLinks = [
      ...allyLinks.map(l => ({ from: l.from, to: l.to, advantage: l.advantage, weight: 2 })),
      ...faceoffs.map(f => ({ from: f.ally, to: f.enemy, advantage: f.advantage, weight: 2, dashed: true }))
    ];

    for (const link of allLinks) {
      const color = link.advantage === 'positive' ? COLORS.positive :
                    link.advantage === 'negative' ? COLORS.negative :
                    COLORS.white;
      
      const alpha = 0.6;
      graphics.lineStyle(link.weight, color, alpha);

      if (link.dashed) {
        const steps = 10;
        const dx = link.to.x - link.from.x;
        const dy = link.to.y - link.from.y;
        for (let i = 0; i < steps; i += 2) {
          const t0 = i / steps;
          const t1 = (i + 1) / steps;
          graphics.moveTo(link.from.x + dx * t0, link.from.y + dy * t0);
          graphics.lineTo(link.from.x + dx * t1, link.from.y + dy * t1);
        }
      } else {
        graphics.moveTo(link.from.x, link.from.y);
        graphics.lineTo(link.to.x, link.to.y);
      }
    }

    // Pulse animation
    const pulseObj = { alpha: 0.6 };
    const tl = gsap.to(pulseObj, {
      alpha: 1,
      duration: 0.8,
      repeat: -1,
      yoyo: true,
      ease: 'sine.inOut',
      onUpdate: () => {
        graphics.alpha = pulseObj.alpha;
      },
    });
    linkPulseTimelines.push(tl);
  }

  function clearLinks(graphics) {
    graphics.clear();
    for (const tl of linkPulseTimelines) tl.kill();
    linkPulseTimelines = [];
  }

  // --- HUD ---
  function createHUD(app) {
    const hud = new PIXI.Container();
    hud.sortableChildren = true;

    // Top bar background
    const topBar = new PIXI.Graphics();
    topBar.beginFill(0x0A0E14, 0.85);
    topBar.drawRect(0, 0, 1920, 55);
    topBar.endFill();
    topBar.lineStyle(1, COLORS.positive, 0.3);
    topBar.moveTo(0, 55);
    topBar.lineTo(1920, 55);
    hud.addChild(topBar);

    // Title
    const title = new PIXI.Text('TACTICAL LINK : REDLINE', {
      fontFamily: 'Orbitron, sans-serif',
      fontSize: 18,
      fontWeight: '700',
      fill: '#00F2FF',
      letterSpacing: 4,
    });
    title.x = 30;
    title.y = 16;
    hud.addChild(title);

    // Team names
    const allyName = new PIXI.Text('◆ TEAM ALPHA', {
      fontFamily: 'Orbitron, sans-serif',
      fontSize: 14,
      fill: '#00F2FF',
    });
    allyName.x = 500;
    allyName.y = 18;
    hud.addChild(allyName);

    const vsText = new PIXI.Text('VS', {
      fontFamily: 'Orbitron, sans-serif',
      fontSize: 16,
      fontWeight: '700',
      fill: '#F2FF00',
    });
    vsText.anchor.set(0.5, 0);
    vsText.x = 960;
    vsText.y = 16;
    hud.addChild(vsText);

    const enemyName = new PIXI.Text('TEAM OMEGA ◆', {
      fontFamily: 'Orbitron, sans-serif',
      fontSize: 14,
      fill: '#FF0055',
    });
    enemyName.x = 1300;
    enemyName.y = 18;
    hud.addChild(enemyName);

    // Power gauge (Bottom bar)
    const bottomGaugeBg = new PIXI.Graphics();
    bottomGaugeBg.beginFill(0x1E2A38, 0.5);
    bottomGaugeBg.drawRect(400, 1030, 1120, 30);
    bottomGaugeBg.endFill();
    hud.addChild(bottomGaugeBg);

    const allyPowerBar = new PIXI.Graphics();
    hud.addChild(allyPowerBar);

    const enemyPowerBar = new PIXI.Graphics();
    hud.addChild(enemyPowerBar);

    // Power gauge labels
    const allyPowerText = new PIXI.Text('ALPHA POWER: ---', {
      fontFamily: 'Orbitron, sans-serif',
      fontSize: 14,
      fontWeight: '700',
      fill: '#00F2FF',
    });
    allyPowerText.x = 400;
    allyPowerText.y = 1010;
    hud.addChild(allyPowerText);

    const enemyPowerText = new PIXI.Text('OMEGA POWER: ---', {
      fontFamily: 'Orbitron, sans-serif',
      fontSize: 14,
      fontWeight: '700',
      fill: '#FF0055',
    });
    enemyPowerText.x = 1520;
    enemyPowerText.y = 1010;
    enemyPowerText.anchor.set(1, 0);
    hud.addChild(enemyPowerText);

    // Score display (hidden until simulation)
    const scoreText = new PIXI.Text('0 - 0', {
      fontFamily: 'Orbitron, sans-serif',
      fontSize: 42,
      fontWeight: '900',
      fill: '#FFFFFF',
      letterSpacing: 6,
    });
    scoreText.anchor.set(0.5, 0.5);
    scoreText.x = 960;
    scoreText.y = 540;
    scoreText.visible = false;
    scoreText.zIndex = 100;
    hud.addChild(scoreText);

    // Result text
    const resultText = new PIXI.Text('', {
      fontFamily: 'Orbitron, sans-serif',
      fontSize: 56,
      fontWeight: '900',
      fill: '#F2FF00',
      letterSpacing: 8,
      dropShadow: true,
      dropShadowColor: '#000000',
      dropShadowDistance: 4,
    });
    resultText.anchor.set(0.5, 0.5);
    resultText.x = 960;
    resultText.y = 540;
    resultText.visible = false;
    resultText.zIndex = 101;
    hud.addChild(resultText);

    // --- SIMULATE Button ---
    const btnContainer = new PIXI.Container();
    btnContainer.x = 960;
    btnContainer.y = 1040;
    btnContainer.interactive = true;
    btnContainer.buttonMode = true;
    btnContainer.cursor = 'pointer';

    const btnBg = new PIXI.Graphics();
    btnBg.lineStyle(2, COLORS.highlight, 0.9);
    btnBg.beginFill(COLORS.bg, 0.9);
    btnBg.drawRoundedRect(-100, -20, 200, 40, 6);
    btnBg.endFill();
    btnContainer.addChild(btnBg);

    const btnText = new PIXI.Text('▶ SIMULATE', {
      fontFamily: 'Orbitron, sans-serif',
      fontSize: 14,
      fontWeight: '700',
      fill: '#F2FF00',
      letterSpacing: 3,
    });
    btnText.anchor.set(0.5, 0.5);
    btnContainer.addChild(btnText);

    // Hover effect
    btnContainer.on('pointerover', () => {
      gsap.to(btnContainer.scale, { x: 1.08, y: 1.08, duration: 0.2 });
      playHoverSound();
    });
    btnContainer.on('pointerout', () => {
      gsap.to(btnContainer.scale, { x: 1, y: 1, duration: 0.2 });
    });

    hud.addChild(btnContainer);

    // --- RETRY Button (hidden initially) ---
    const retryContainer = new PIXI.Container();
    retryContainer.x = 960;
    retryContainer.y = 640;
    retryContainer.interactive = true;
    retryContainer.buttonMode = true;
    retryContainer.cursor = 'pointer';
    retryContainer.visible = false;
    retryContainer.zIndex = 102;

    const retryBg = new PIXI.Graphics();
    retryBg.lineStyle(2, COLORS.positive, 0.9);
    retryBg.beginFill(COLORS.bg, 0.9);
    retryBg.drawRoundedRect(-90, -18, 180, 36, 6);
    retryBg.endFill();
    retryContainer.addChild(retryBg);

    const retryText = new PIXI.Text('↻ RETRY', {
      fontFamily: 'Orbitron, sans-serif',
      fontSize: 14,
      fontWeight: '700',
      fill: '#00F2FF',
      letterSpacing: 3,
    });
    retryText.anchor.set(0.5, 0.5);
    retryContainer.addChild(retryText);

    retryContainer.on('pointerover', () => {
      gsap.to(retryContainer.scale, { x: 1.08, y: 1.08, duration: 0.2 });
      playHoverSound();
    });
    retryContainer.on('pointerout', () => {
      gsap.to(retryContainer.scale, { x: 1, y: 1, duration: 0.2 });
    });

    hud.addChild(retryContainer);

    return {
      container: hud,
      allyPowerText,
      enemyPowerText,
      scoreText,
      resultText,
      simulateBtn: btnContainer,
      retryBtn: retryContainer,
      btnText,
      allyPowerBar,
      enemyPowerBar,
    };
  }

  function updatePowerDisplay(hud, allyPower, enemyPower) {
    hud.allyPowerText.text = `ALPHA POWER: ${Math.floor(allyPower)}`;
    hud.enemyPowerText.text = `OMEGA POWER: ${Math.floor(enemyPower)}`;

    // Update Bars
    const total = allyPower + enemyPower;
    const allyRatio = allyPower / total;
    const barWidth = 1120;

    hud.allyPowerBar.clear();
    hud.allyPowerBar.beginFill(COLORS.positive, 0.8);
    hud.allyPowerBar.drawRect(400, 1030, barWidth * allyRatio, 30);
    hud.allyPowerBar.endFill();
    hud.allyPowerBar.lineStyle(1, 0xFFFFFF, 0.5);
    hud.allyPowerBar.drawRect(400, 1030, barWidth * allyRatio, 30);

    hud.enemyPowerBar.clear();
    hud.enemyPowerBar.beginFill(COLORS.negative, 0.8);
    hud.enemyPowerBar.drawRect(400 + barWidth * allyRatio, 1030, barWidth * (1 - allyRatio), 30);
    hud.enemyPowerBar.endFill();
    hud.enemyPowerBar.lineStyle(1, 0xFFFFFF, 0.5);
    hud.enemyPowerBar.drawRect(400 + barWidth * allyRatio, 1030, barWidth * (1 - allyRatio), 30);
  }

  // --- Simulation Animation ---
  function playSimulation(app, allySprites, enemySprites, matchResult, hud, onComplete) {
    const tl = gsap.timeline({
      onComplete: () => {
        if (onComplete) onComplete();
      },
    });

    // Dim pitch
    tl.to({}, { duration: 0.3 });

    // Flash the screen
    const flashOverlay = new PIXI.Graphics();
    flashOverlay.beginFill(COLORS.positive, 0.15);
    flashOverlay.drawRect(0, 0, 1920, 1080);
    flashOverlay.endFill();
    flashOverlay.alpha = 0;
    flashOverlay.zIndex = 50;
    app.stage.addChild(flashOverlay);

    // Show score
    hud.scoreText.text = '0 - 0';
    hud.scoreText.visible = true;
    hud.scoreText.alpha = 0;
    tl.to(hud.scoreText, { alpha: 1, duration: 0.5 });

    let currentAllyScore = 0;
    let currentEnemyScore = 0;

    // For each event
    matchResult.events.forEach((event, i) => {
      const delay = 0.8 + i * 1.2;

      // Random player movement burst
      const sprites = event.team === 'ally' ? allySprites : enemySprites;
      const targetSprites = event.team === 'ally' ? enemySprites : allySprites;
      const mover = sprites[Math.floor(Math.random() * sprites.length)];
      const target = targetSprites[Math.floor(Math.random() * targetSprites.length)];

      // Move toward target
      tl.to(mover, {
        x: mover.x + (target.x - mover.x) * 0.3,
        y: mover.y + (target.y - mover.y) * 0.3,
        duration: 0.4,
        ease: 'power2.out',
      }, delay);

      // Return
      tl.to(mover, {
        x: mover.playerData.x,
        y: mover.playerData.y,
        duration: 0.3,
        ease: 'power2.inOut',
      }, delay + 0.5);

      // Screen flash on event
      tl.to(flashOverlay, {
        alpha: event.type === 'goal' ? 0.4 : 0.1,
        duration: 0.08,
      }, delay + 0.3);
      tl.to(flashOverlay, {
        alpha: 0,
        duration: 0.3,
      }, delay + 0.4);

      if (event.type === 'goal') {
        if (event.team === 'ally') currentAllyScore++;
        else currentEnemyScore++;

        const aScore = currentAllyScore;
        const eScore = currentEnemyScore;

        // Screen shake
        tl.to(app.stage, {
          x: '+=20',
          y: '+=20',
          duration: 0.05,
          repeat: 10,
          yoyo: true,
          ease: 'none',
        }, delay + 0.35);

        // Reset stage position
        tl.set(app.stage, { x: 0, y: 0 }, delay + 0.9);

        // Update score
        tl.call(() => {
          hud.scoreText.text = `${aScore} - ${eScore}`;
          playGoalSound();
        }, [], delay + 0.4);

        // Score pulse
        tl.to(hud.scoreText.scale, {
          x: 1.4, y: 1.4, duration: 0.15, ease: 'back.out(2)',
        }, delay + 0.4);
        tl.to(hud.scoreText.scale, {
          x: 1, y: 1, duration: 0.3,
        }, delay + 0.6);
      }
    });

    // Final result
    const totalDuration = 0.8 + matchResult.events.length * 1.2 + 0.5;

    tl.call(() => {
      hud.scoreText.visible = false;

      // Result text
      const allyWon = matchResult.allyScore > matchResult.enemyScore;
      const draw = matchResult.allyScore === matchResult.enemyScore;

      if (draw) {
        hud.resultText.text = 'DRAW';
        hud.resultText.style.fill = '#F2FF00';
      } else if (allyWon) {
        hud.resultText.text = 'VICTORY';
        hud.resultText.style.fill = '#00F2FF';
      } else {
        hud.resultText.text = 'DEFEAT';
        hud.resultText.style.fill = '#FF0055';
      }

      hud.resultText.visible = true;
      hud.resultText.alpha = 0;
      hud.resultText.scale.set(0.5);

      const finalScore = `${matchResult.allyScore} - ${matchResult.enemyScore}`;
      hud.scoreText.text = finalScore;
      hud.scoreText.y = 600;
      hud.scoreText.visible = true;
      hud.scoreText.alpha = 0;
      hud.scoreText.style.fontSize = 28;

      gsap.to(hud.resultText, { alpha: 1, duration: 0.6 });
      gsap.to(hud.resultText.scale, { x: 1, y: 1, duration: 0.6, ease: 'back.out(1.7)' });
      gsap.to(hud.scoreText, { alpha: 0.8, duration: 0.6, delay: 0.3 });

      hud.retryBtn.visible = true;
      hud.retryBtn.alpha = 0;
      gsap.to(hud.retryBtn, { alpha: 1, duration: 0.4, delay: 0.6 });
    }, [], totalDuration);

    // Remove flash overlay after simulation
    tl.call(() => {
      app.stage.removeChild(flashOverlay);
      flashOverlay.destroy();
    }, [], totalDuration + 2);

    return tl;
  }

  // --- Hold Animation ---
  function animateHoldStart(sprite) {
    gsap.to(sprite.scale, {
      x: 1.2, y: 1.2,
      duration: 0.3,
      ease: 'back.out(1.7)',
    });
    gsap.to(sprite._glow, {
      alpha: 1,
      duration: 0.3,
    });
    playHoverSound();
  }

  function animateHoldEnd(sprite) {
    gsap.to(sprite.scale, {
      x: 1, y: 1,
      duration: 0.25,
      ease: 'power2.out',
    });
    gsap.to(sprite._glow, {
      alpha: 0.5,
      duration: 0.25,
    });
  }

  function animateSnapTo(sprite, targetX, targetY, onComplete) {
    gsap.to(sprite, {
      x: targetX,
      y: targetY,
      duration: 0.35,
      ease: 'back.out(1.7)',
      onComplete,
    });
    playSnapSound();
  }

  // --- Public API ---
  return {
    COLORS,
    ATTR_COLORS,
    drawPitch,
    drawPlacementGuide,
    clearPlacementGuide,
    createPlayerVisual,
    drawLinks,
    clearLinks,
    createHUD,
    updatePowerDisplay,
    playSimulation,
    animateHoldStart,
    animateHoldEnd,
    animateSnapTo,
    playHoverSound,
    playLinkSound,
    playGoalSound,
    playSnapSound,
  };
})();
