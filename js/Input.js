// ============================================================
//  TACTICAL LINK: REDLINE — Input.js
//  ホールド/ドラッグ操作（Pointer Events）
// ============================================================

const Input = (() => {
  const HOLD_THRESHOLD = 200; // ms
  const MOVE_DEADZONE = 8;   // px — movement within this won't cancel hold

  let holdTimer = null;
  let isHolding = false;
  let dragTarget = null;
  let dragOffset = { x: 0, y: 0 };
  let pointerStartPos = { x: 0, y: 0 };
  let guideGraphics = null;
  let linkGraphics = null;
  let allyTeam = [];
  let enemyTeam = [];
  let allySprites = [];
  let onLinksChanged = null;
  let gameState = 'SETUP';

  function init(options) {
    guideGraphics = options.guideGraphics;
    linkGraphics = options.linkGraphics;
    allyTeam = options.allyTeam;
    enemyTeam = options.enemyTeam;
    allySprites = options.allySprites;
    onLinksChanged = options.onLinksChanged;
  }

  function setGameState(state) {
    gameState = state;
  }

  function bindPlayer(sprite, app) {
    if (sprite.playerData.team !== 'ally') return;
    if (sprite.playerData.role === 'GK') {
      sprite.interactive = false;
      sprite.cursor = 'default';
      return;
    }

    sprite.on('pointerdown', (e) => onPointerDown(e, sprite, app));
  }

  function onPointerDown(e, sprite, app) {
    if (gameState !== 'SETUP') return;

    const pos = e.data.getLocalPosition(sprite.parent);
    pointerStartPos = { x: pos.x, y: pos.y };
    // Store the exact slot position where the player started
    sprite._originalPos = { x: sprite.x, y: sprite.y };
    dragOffset = { x: sprite.x - pos.x, y: sprite.y - pos.y };

    // Start hold timer
    clearTimeout(holdTimer);
    holdTimer = setTimeout(() => {
      startHold(sprite, app);
    }, HOLD_THRESHOLD);

    // Listen for move/up on stage
    const onMove = (ev) => onPointerMove(ev, sprite, app);
    const onUp = (ev) => {
      onPointerUp(ev, sprite, app);
      app.stage.off('pointermove', onMove);
      app.stage.off('pointerup', onUp);
      app.stage.off('pointerupoutside', onUp);
    };

    app.stage.on('pointermove', onMove);
    app.stage.on('pointerup', onUp);
    app.stage.on('pointerupoutside', onUp);
  }

  function onPointerMove(e, sprite, app) {
    const pos = e.data.getLocalPosition(sprite.parent);

    if (!isHolding) {
      // Check if moved too far before hold registered
      const dx = pos.x - pointerStartPos.x;
      const dy = pos.y - pointerStartPos.y;
      if (Math.sqrt(dx * dx + dy * dy) > MOVE_DEADZONE) {
        clearTimeout(holdTimer);
        // Treat as immediate drag
        startHold(sprite, app);
      }
      return;
    }

    // Dragging
    sprite.x = pos.x + dragOffset.x;
    sprite.y = pos.y + dragOffset.y;

    // Update player data position
    sprite.playerData.x = sprite.x;
    sprite.playerData.y = sprite.y;

    // Recalculate links in real time
    if (onLinksChanged) onLinksChanged();
  }

  function onPointerUp(e, sprite, app) {
    clearTimeout(holdTimer);

    if (isHolding && dragTarget === sprite) {
      // Snap to nearest slot
      const slots = Tactics.ALLY_SLOTS;
      let nearestSlot = null;
      let nearestDist = Infinity;

      for (const slot of slots) {
        const d = Tactics.distance(sprite, slot);
        if (d < nearestDist) {
          nearestDist = d;
          nearestSlot = slot;
        }
      }

      if (nearestSlot) {
        // Check if another ally already occupies this slot
        // We look for a sprite whose playerData x/y matches the slot exactly (snap position)
        const occupant = allySprites.find(
          (s) => s !== sprite &&
          Math.abs(s.playerData.x - nearestSlot.x) < 5 &&
          Math.abs(s.playerData.y - nearestSlot.y) < 5
        );

        if (occupant) {
          // Swap logic: Dragged player goes to new slot, occupant goes to dragged player's original slot
          const targetX = nearestSlot.x;
          const targetY = nearestSlot.y;
          const swapX = sprite._originalPos.x;
          const swapY = sprite._originalPos.y;

          UI.animateSnapTo(sprite, targetX, targetY, () => {
            sprite.playerData.x = targetX;
            sprite.playerData.y = targetY;
            if (onLinksChanged) onLinksChanged();
          });

          UI.animateSnapTo(occupant, swapX, swapY, () => {
            occupant.playerData.x = swapX;
            occupant.playerData.y = swapY;
            if (onLinksChanged) onLinksChanged();
          });
        } else {
          UI.animateSnapTo(sprite, nearestSlot.x, nearestSlot.y, () => {
            sprite.playerData.x = nearestSlot.x;
            sprite.playerData.y = nearestSlot.y;
            if (onLinksChanged) onLinksChanged();
          });
        }
      }

      // End hold
      UI.animateHoldEnd(sprite);
      UI.clearPlacementGuide(guideGraphics);
      sprite.zIndex = 10;
    }

    isHolding = false;
    dragTarget = null;
  }

  function startHold(sprite, app) {
    isHolding = true;
    dragTarget = sprite;
    sprite.zIndex = 100; // bring to front

    UI.animateHoldStart(sprite);
    UI.drawPlacementGuide(guideGraphics, Tactics.ALLY_SLOTS);
  }

  // --- Public API ---
  return {
    init,
    bindPlayer,
    setGameState,
  };
})();
