// ============================================================
//  TACTICAL LINK: REDLINE — main.js
//  PixiJS初期化・ゲームループ・全体統合
// ============================================================

(function () {
  'use strict';

  // --- Game State ---
  let gameState = 'SETUP'; // SETUP | SIMULATING | RESULT
  let allyTeam = [];
  let enemyTeam = [];
  let allySprites = [];
  let enemySprites = [];
  let hud = null;

  // --- PixiJS Application ---
  const app = new PIXI.Application({
    width: 1920,
    height: 1080,
    backgroundColor: 0x0A0E14,
    antialias: true,
    resolution: window.devicePixelRatio || 1,
    autoDensity: true,
  });

  const container = document.getElementById('game-container');
  container.appendChild(app.view);

  // Make canvas fill container
  app.view.style.width = '100%';
  app.view.style.height = '100%';

  // Enable stage interaction
  app.stage.interactive = true;
  app.stage.hitArea = new PIXI.Rectangle(0, 0, 1920, 1080);
  app.stage.sortableChildren = true;

  // --- Layer containers ---
  const pitchLayer = new PIXI.Container();
  pitchLayer.zIndex = 0;
  app.stage.addChild(pitchLayer);

  const guideLayer = new PIXI.Container();
  guideLayer.zIndex = 1;
  guideLayer.interactiveChildren = false; // Prevent guide from blocking clicks
  app.stage.addChild(guideLayer);

  const linkLayer = new PIXI.Container();
  linkLayer.zIndex = 2;
  linkLayer.interactiveChildren = false; // Prevent links from blocking player clicks
  app.stage.addChild(linkLayer);

  const playerLayer = new PIXI.Container();
  playerLayer.zIndex = 10;
  playerLayer.sortableChildren = true;
  app.stage.addChild(playerLayer);

  const hudLayer = new PIXI.Container();
  hudLayer.zIndex = 20;
  app.stage.addChild(hudLayer);

  // --- Draw Pitch ---
  const pitchGraphics = new PIXI.Graphics();
  pitchLayer.addChild(pitchGraphics);
  UI.drawPitch(pitchGraphics);

  // --- Placement Guide Graphics ---
  const guideGraphics = new PIXI.Graphics();
  guideLayer.addChild(guideGraphics);

  // --- Link Graphics ---
  const linkGraphics = new PIXI.Graphics();
  linkLayer.addChild(linkGraphics);

  // --- Generate Teams ---
  function initTeams() {
    allyTeam = Tactics.generateTeam('ally');
    enemyTeam = Tactics.generateTeam('enemy');

    // Clear old sprites
    playerLayer.removeChildren();
    allySprites = [];
    enemySprites = [];

    // Create sprites
    allyTeam.forEach((player) => {
      const sprite = UI.createPlayerVisual(player, playerLayer);
      sprite.zIndex = 10;
      allySprites.push(sprite);
      
      // GK is not interactive as per user request
      if (player.role === 'GK') {
        sprite.interactive = false;
        sprite.buttonMode = false;
        sprite.cursor = 'default';
      }
    });

    enemyTeam.forEach((player) => {
      const sprite = UI.createPlayerVisual(player, playerLayer);
      sprite.zIndex = 10;
      // Enemy players are not interactive
      sprite.interactive = false;
      sprite.cursor = 'default';
      enemySprites.push(sprite);
    });

    // Bind input to ally sprites (except GK)
    allySprites.forEach((sprite) => {
      if (sprite.playerData.role !== 'GK') {
        Input.bindPlayer(sprite, app);
      }
    });
  }

  // --- Link Recalculation ---
  function recalcLinks() {
    const allyLinks = Tactics.computeAllyLinks(allyTeam);
    const faceoffs = Tactics.computeEnemyFaceoffs(allyTeam, enemyTeam);

    UI.drawLinks(linkGraphics, allyLinks, faceoffs);

    // Compute power
    const allyPower = Tactics.computeTeamPower(allyTeam, allyLinks, faceoffs);

    // Enemy power (simplified — just stats, no interactive links)
    const enemyLinks = Tactics.computeAllyLinks(enemyTeam);
    const enemyFaceoffs = Tactics.computeEnemyFaceoffs(enemyTeam, allyTeam);
    const enemyPower = Tactics.computeTeamPower(enemyTeam, enemyLinks, enemyFaceoffs);

    UI.updatePowerDisplay(hud, allyPower, enemyPower);

    return { allyPower, enemyPower };
  }

  // --- HUD Setup ---
  hud = UI.createHUD(app);
  hudLayer.addChild(hud.container);

  // --- SIMULATE Button ---
  hud.simulateBtn.on('pointerdown', () => {
    if (gameState !== 'SETUP') return;

    gameState = 'SIMULATING';
    Input.setGameState('SIMULATING');

    // Hide simulate button
    hud.simulateBtn.visible = false;

    // Compute final powers
    const { allyPower, enemyPower } = recalcLinks();

    // Run simulation
    const matchResult = Tactics.simulateMatch(allyPower, enemyPower);

    // Clear links during simulation
    UI.clearLinks(linkGraphics);

    // Play simulation animation
    UI.playSimulation(app, allySprites, enemySprites, matchResult, hud, () => {
      gameState = 'RESULT';
      Input.setGameState('RESULT');
    });
  });

  // --- RETRY Button ---
  hud.retryBtn.on('pointerdown', () => {
    if (gameState !== 'RESULT') return;

    // Reset
    gameState = 'SETUP';
    Input.setGameState('SETUP');

    hud.resultText.visible = false;
    hud.scoreText.visible = false;
    hud.scoreText.y = 540;
    hud.scoreText.style.fontSize = 42;
    hud.retryBtn.visible = false;
    hud.simulateBtn.visible = true;

    // Regenerate teams
    initTeams();

    // Init input system
    Input.init({
      guideGraphics,
      linkGraphics,
      allyTeam,
      enemyTeam,
      allySprites,
      onLinksChanged: recalcLinks,
    });

    // Initial link calculation
    recalcLinks();
  });

  // --- Initialize ---
  initTeams();

  Input.init({
    guideGraphics,
    linkGraphics,
    allyTeam,
    enemyTeam,
    allySprites,
    onLinksChanged: recalcLinks,
  });

  // Initial link calculation
  recalcLinks();

  // --- Game Loop ---
  // (Links are recalculated on demand via Input callbacks,
  //  but we can add ambient effects here)
  let elapsed = 0;
  app.ticker.add((delta) => {
    elapsed += delta;

    // Subtle ambient glow pulse on enemy sprites
    if (gameState === 'SETUP') {
      const pulse = 0.6 + Math.sin(elapsed * 0.03) * 0.15;
      enemySprites.forEach((s) => {
        if (s._glow) s._glow.alpha = pulse;
      });
    }
  });

  // --- Boot animation ---
  // Fade in the whole stage
  app.stage.alpha = 0;
  gsap.to(app.stage, { alpha: 1, duration: 1.2, ease: 'power2.out' });

  // Scanline sweep effect on title
  gsap.from(hud.container, {
    y: -60,
    duration: 0.8,
    ease: 'power3.out',
    delay: 0.3,
  });

  console.log('[TACTICAL LINK: REDLINE] Initialized.');
})();
