import { BUG_SPECS, COMBAT, HEAL_SPECS, LOOT_SPECS, PHYSICS, SCORE_RATES, STAMINA } from './config';
import { createBugEntity, createHealEntity, createLootEntity } from './spawner';
import type { ActiveEntity, ActiveShuriken, BugKind, GameMode, HealKind, LootKind, RunSummary } from './types';

interface StageDom {
  stage: HTMLElement;
  jumper: HTMLElement;
  sprite: HTMLElement;
  entityLane: HTMLElement;
  shurikenLane: HTMLElement;
  coinsEl: HTMLElement | null;
  staminaFill: HTMLElement | null;
  hpFill: HTMLElement | null;
  hpDeltaEl: HTMLElement | null;
  livesEl: HTMLElement | null;
  livesDeltaEl: HTMLElement | null;
  pauseBtn: HTMLButtonElement | null;
}

export function mountNinjaRunner(stage: HTMLElement): void {
  const dom = queryStageDom(stage);
  if (!dom) return;

  const state = {
    mode: 'attract' as GameMode,
    altitude: 0,
    vy: 0,
    jumpsUsed: 0,
    doubleJumpCount: 0,
    isHolding: false,
    isFluttering: false,
    flutterEndsAt: 0,
    stamina: 100,
    cooldownUntil: 0,
    shurikenCooldownUntil: 0,
    lives: COMBAT.MAX_LIVES,
    hp: COMBAT.MAX_HP_PER_LIFE,
    ghostUntil: 0,
    slowUntil: 0,
    elapsedSec: 0,
    coins: 0,
    hpHealed: 0,
    hpLost: 0,
    npeHits: 0,
    stackHits: 0,
    oomHits: 0,
    stompCount: 0,
    nextEntityId: 1,
    nextBugSpawnIn: 0.7,
    nextLootSpawnIn: 1.1,
    nextHealSpawnIn: 5.5,
    demoResetIn: 24,
    lastTick: performance.now(),
    hpDeltaClearTimer: 0,
    livesDeltaClearTimer: 0,
    hitAnimTimer: 0,
    kneelTimer: 0,
    reviveTimer: 0,
    entities: [] as ActiveEntity[],
    shurikens: [] as ActiveShuriken[],
  };

  const getScrollSpeed = (now: number): number => {
    const progressBonus = Math.min(COMBAT.MAX_SPEED_BONUS, state.elapsedSec * 1.6);
    const base = COMBAT.BASE_SCROLL_SPEED + progressBonus;
    return now < state.slowUntil ? base * COMBAT.OOM_SLOW_MULTIPLIER : base;
  };

  const getNextBugDelay = (): number => {
    const reduction = Math.min(
      COMBAT.BUG_SPAWN_BASE_SEC - COMBAT.BUG_SPAWN_MIN_SEC,
      state.elapsedSec * COMBAT.BUG_SPAWN_RAMP_PER_SEC
    );
    const baseDelay = Math.max(COMBAT.BUG_SPAWN_MIN_SEC, COMBAT.BUG_SPAWN_BASE_SEC - reduction);
    return baseDelay + Math.random() * COMBAT.BUG_SPAWN_JITTER_SEC;
  };

  const flashHpDelta = (label: string, positive: boolean) => {
    if (!dom.hpDeltaEl) return;
    dom.hpDeltaEl.textContent = label;
    dom.hpDeltaEl.dataset.tone = positive ? 'plus' : 'minus';
    window.clearTimeout(state.hpDeltaClearTimer);
    state.hpDeltaClearTimer = window.setTimeout(() => {
      if (dom.hpDeltaEl) dom.hpDeltaEl.textContent = '';
    }, 1100);
  };

  const flashLivesDelta = (label: string) => {
    if (!dom.livesDeltaEl) return;
    dom.livesDeltaEl.textContent = label;
    window.clearTimeout(state.livesDeltaClearTimer);
    state.livesDeltaClearTimer = window.setTimeout(() => {
      if (dom.livesDeltaEl) dom.livesDeltaEl.textContent = '';
    }, 1250);
  };

  const triggerHitFlash = (severe: boolean) => {
    const cls = severe ? 'hit-flash-heavy' : 'hit-flash-light';
    const duration = severe ? 720 : 420;
    stage.classList.remove('hit-flash-light', 'hit-flash-heavy');
    void stage.offsetWidth;
    stage.classList.add(cls);
    window.clearTimeout(state.hitAnimTimer);
    state.hitAnimTimer = window.setTimeout(() => {
      stage.classList.remove('hit-flash-light', 'hit-flash-heavy');
    }, duration);
  };

  const triggerRubberBandShake = (severe: boolean) => {
    const cls = severe ? 'is-rubberband-heavy' : 'is-rubberband-light';
    const duration = severe ? 360 : 260;
    dom.sprite.classList.remove('is-rubberband-light', 'is-rubberband-heavy');
    void dom.sprite.offsetWidth;
    dom.sprite.classList.add(cls);
    window.clearTimeout(state.kneelTimer);
    state.kneelTimer = window.setTimeout(() => {
      dom.sprite.classList.remove('is-rubberband-light', 'is-rubberband-heavy');
    }, duration);
  };

  const triggerFallKneelAndGetUp = (now: number) => {
    state.isHolding = false;
    state.isFluttering = false;
    state.altitude = 0;
    state.vy = 0;
    state.jumpsUsed = 0;
    dom.jumper.style.transform = 'translate3d(0, 0px, 0)';

    state.ghostUntil = now + COMBAT.RECOVERY_GHOST_DURATION_MS;
    stage.dataset.reviving = 'true';
    stage.dataset.hpRefilling = 'true';

    state.hp = COMBAT.MAX_HP_PER_LIFE;
    if (dom.hpFill) {
      dom.hpFill.style.width = '100%';
    }
    flashLivesDelta('--');

    dom.sprite.classList.remove('is-rubberband-light', 'is-rubberband-heavy', 'is-fall-kneel-up');
    void dom.sprite.offsetWidth;
    dom.sprite.classList.add('is-fall-kneel-up');

    window.clearTimeout(state.reviveTimer);
    state.reviveTimer = window.setTimeout(() => {
      dom.sprite.classList.remove('is-fall-kneel-up');
      stage.dataset.reviving = 'false';
      stage.dataset.hpRefilling = 'false';
    }, 780);
  };

  const clearActors = () => {
    state.entities.forEach((e) => e.el.remove());
    state.shurikens.forEach((s) => s.el.remove());
    state.entities = [];
    state.shurikens = [];
  };

  const resetRunState = (mode: GameMode) => {
    clearActors();
    window.clearTimeout(state.kneelTimer);
    window.clearTimeout(state.reviveTimer);
    state.mode = mode;
    state.altitude = 0;
    state.vy = 0;
    state.jumpsUsed = 0;
    state.doubleJumpCount = 0;
    state.isHolding = false;
    state.isFluttering = false;
    state.stamina = 100;
    state.cooldownUntil = 0;
    state.lives = COMBAT.MAX_LIVES;
    state.hp = COMBAT.MAX_HP_PER_LIFE;
    state.ghostUntil = 0;
    state.slowUntil = 0;
    state.elapsedSec = 0;
    state.coins = 0;
    state.hpHealed = 0;
    state.hpLost = 0;
    state.npeHits = 0;
    state.stackHits = 0;
    state.oomHits = 0;
    state.stompCount = 0;
    state.nextBugSpawnIn = 0.65;
    state.nextLootSpawnIn = 0.95;
    state.nextHealSpawnIn = 5.0;
    state.demoResetIn = 22;
    stage.dataset.reviving = 'false';
    stage.dataset.hpRefilling = 'false';
    stage.classList.remove('is-paused', 'hit-flash-light', 'hit-flash-heavy');
    dom.sprite.classList.remove('is-rubberband-light', 'is-rubberband-heavy', 'is-fall-kneel-up');
    if (dom.hpDeltaEl) dom.hpDeltaEl.textContent = '';
    if (dom.livesDeltaEl) dom.livesDeltaEl.textContent = '';
  };

  const getLiveScore = (): number => {
    const rawLive =
      state.coins * SCORE_RATES.PER_COIN +
      state.stompCount * SCORE_RATES.STOMP_BONUS -
      state.npeHits * SCORE_RATES.NPE_PENALTY -
      state.stackHits * SCORE_RATES.STACK_PENALTY -
      state.oomHits * SCORE_RATES.OOM_PENALTY;
    return Math.max(0, rawLive);
  };

  const buildSummary = (): RunSummary => {
    const netHp = state.hpHealed - state.hpLost;
    const rawScore =
      Math.round(state.elapsedSec * SCORE_RATES.PER_SECOND) +
      state.coins * SCORE_RATES.PER_COIN +
      netHp * SCORE_RATES.PER_NET_HP +
      state.stompCount * SCORE_RATES.STOMP_BONUS -
      state.npeHits * SCORE_RATES.NPE_PENALTY -
      state.stackHits * SCORE_RATES.STACK_PENALTY -
      state.oomHits * SCORE_RATES.OOM_PENALTY;

    return {
      elapsedSec: Number(state.elapsedSec.toFixed(1)),
      coins: state.coins,
      hpHealed: state.hpHealed,
      hpLost: state.hpLost,
      npeHits: state.npeHits,
      stackHits: state.stackHits,
      oomHits: state.oomHits,
      stompCount: state.stompCount,
      finalScore: Math.max(0, rawScore),
    };
  };

  const triggerGameOver = () => {
    if (state.mode === 'attract') {
      stage.classList.add('demo-fade');
      window.setTimeout(() => {
        resetRunState('attract');
        stage.classList.remove('demo-fade');
      }, 240);
      return;
    }

    state.mode = 'gameover';
    state.isHolding = false;
    state.isFluttering = false;
    stage.dataset.reviving = 'false';
    stage.dataset.hpRefilling = 'false';
    stage.classList.add('is-paused');
    stage.dispatchEvent(
      new CustomEvent('runner:gameover', { bubbles: true, detail: buildSummary() })
    );
  };

  const applyDamage = (amount: number, now: number) => {
    state.hpLost += amount;
    state.hp = Math.max(0, state.hp - amount);
    state.ghostUntil = now + COMBAT.GHOST_DURATION_MS;
    stage.dataset.ghosted = 'true';
    flashHpDelta(`-${amount}`, false);

    const lostLife = state.hp <= 0;
    const severe = amount >= 20 || lostLife;
    triggerHitFlash(severe);

    if (lostLife) {
      state.lives -= 1;
      if (state.lives <= 0) {
        state.lives = 0;
        triggerRubberBandShake(true);
        triggerGameOver();
      } else {
        triggerFallKneelAndGetUp(now);
      }
    } else {
      triggerRubberBandShake(severe);
    }
  };

  const applyHeal = (kind: HealKind) => {
    const spec = HEAL_SPECS[kind];

    if (spec.healHp) {
      const wasFullHp = state.hp >= COMBAT.MAX_HP_PER_LIFE;
      const before = state.hp;
      state.hp = Math.min(COMBAT.MAX_HP_PER_LIFE, state.hp + spec.healHp);
      const actualHealed = Math.max(spec.healHp, state.hp - before);
      state.hpHealed += actualHealed;
      if (!wasFullHp) {
        flashHpDelta(`+${spec.healHp}`, true);
      }
    }

    if (spec.healStamina) {
      state.stamina = Math.min(100, state.stamina + spec.healStamina);
      if (spec.clearCooldown) {
        state.cooldownUntil = 0;
        state.doubleJumpCount = 0;
      }
    }
  };

  const syncHud = (now: number) => {
    const exhausted = state.stamina < STAMINA.MIN_FLUTTER_START || now < state.cooldownUntil;
    stage.dataset.exhausted = String(exhausted);
    stage.dataset.airborne = String(state.altitude > 0);
    stage.dataset.flutters = String(state.isFluttering);
    stage.dataset.ghosted = String(now < state.ghostUntil);
    stage.dataset.slowed = String(now < state.slowUntil);
    stage.dataset.elapsed = state.elapsedSec.toFixed(1);
    stage.dataset.lives = String(state.lives);

    if (dom.staminaFill) {
      dom.staminaFill.style.width = `${Math.round(state.stamina)}%`;
    }
    if (dom.hpFill) {
      dom.hpFill.style.width = `${Math.round((state.hp / COMBAT.MAX_HP_PER_LIFE) * 100)}%`;
    }
    if (dom.coinsEl) {
      dom.coinsEl.textContent = String(getLiveScore()).padStart(4, '0');
    }
    if (dom.livesEl) {
      dom.livesEl.textContent = `x${state.lives}`;
    }
    if (dom.pauseBtn) {
      dom.pauseBtn.textContent = state.mode === 'paused' ? '▶' : 'II';
      dom.pauseBtn.setAttribute('aria-label', state.mode === 'paused' ? 'Resume game' : 'Pause game');
    }
  };

  const startJumpOrFlutter = (now: number) => {
    if (stage.dataset.reviving === 'true') return;
    state.isHolding = true;

    if (state.altitude <= 0 && state.jumpsUsed === 0) {
      state.jumpsUsed = 1;
      state.vy = PHYSICS.INITIAL_JUMP_VEL;
      state.isFluttering = false;
      return;
    }

    if (
      state.altitude > 0 &&
      state.jumpsUsed === 1 &&
      state.stamina >= STAMINA.MIN_FLUTTER_START &&
      now >= state.cooldownUntil
    ) {
      state.jumpsUsed = 2;
      state.doubleJumpCount += 1;
      state.stamina = Math.max(0, state.stamina - STAMINA.FLUTTER_START_COST);
      state.isFluttering = true;
      state.flutterEndsAt = now + PHYSICS.FLUTTER_MAX_HOLD_MS;

      const overused =
        state.doubleJumpCount >= STAMINA.MAX_DOUBLE_JUMPS ||
        state.stamina < STAMINA.MIN_FLUTTER_START;
      state.cooldownUntil = now + (overused ? STAMINA.OVERUSE_COOLDOWN_MS : STAMINA.COOLDOWN_MS);
      if (overused) state.doubleJumpCount = 0;

      state.vy = Math.max(state.vy * 0.35 + PHYSICS.FLUTTER_LIFT_IMPULSE, PHYSICS.FLUTTER_LIFT_IMPULSE);
    }
  };

  const endJumpOrFlutter = () => {
    state.isHolding = false;
    state.isFluttering = false;
  };

  const throwShuriken = (now: number) => {
    if (stage.dataset.reviving === 'true') return;
    if (now < state.shurikenCooldownUntil) return;
    state.shurikenCooldownUntil = now + COMBAT.SHURIKEN_COOLDOWN_MS;

    const stageRect = stage.getBoundingClientRect();
    const ninjaRect = dom.jumper.getBoundingClientRect();
    const rawX = ninjaRect.right - stageRect.left - 2;
    const startX = Number.isFinite(rawX) && rawX > 0 ? rawX : Math.round(stage.clientWidth * 0.24);
    const startY = 14 + state.altitude;

    const el = document.createElement('span');
    el.className = 'shuriken';
    el.textContent = '*';
    el.style.left = `${startX.toFixed(1)}px`;
    el.style.bottom = `${startY.toFixed(1)}px`;
    dom.shurikenLane.appendChild(el);

    state.shurikens.push({
      id: state.nextEntityId++,
      x: startX,
      y: startY,
      el,
    });
  };

  const runAttractAi = (now: number) => {
    const stageRect = stage.getBoundingClientRect();
    const ninjaRect = dom.jumper.getBoundingClientRect();
    const ninjaFrontX = ninjaRect.right - stageRect.left;

    for (const ent of state.entities) {
      if (ent.category !== 'bug') continue;
      const dist = ent.x - ninjaFrontX;
      if (dist > 45 && dist < 130 && Math.random() < 0.08) {
        throwShuriken(now);
      }
      if (dist > 14 && dist < 64 && state.altitude <= 0) {
        startJumpOrFlutter(now);
        window.setTimeout(() => endJumpOrFlutter(), 120);
        break;
      }
    }
  };

  const stepSpawners = (dt: number, now: number) => {
    const spawnX = stage.clientWidth + 28;
    const speed = getScrollSpeed(now);

    state.nextBugSpawnIn -= dt;
    if (state.nextBugSpawnIn <= 0) {
      const activeBugs = state.entities.filter((e) => e.category === 'bug').length;
      if (activeBugs < COMBAT.MAX_ACTIVE_BUGS) {
        const bug = createBugEntity(state.nextEntityId++, spawnX, speed, state.elapsedSec);
        dom.entityLane.appendChild(bug.el);
        state.entities.push(bug);
      }
      state.nextBugSpawnIn = getNextBugDelay();
    }

    state.nextLootSpawnIn -= dt;
    if (state.nextLootSpawnIn <= 0) {
      const loot = createLootEntity(state.nextEntityId++, spawnX + 18, speed);
      dom.entityLane.appendChild(loot.el);
      state.entities.push(loot);
      state.nextLootSpawnIn = 1.2 + Math.random() * 1.35;
    }

    state.nextHealSpawnIn -= dt;
    if (state.nextHealSpawnIn <= 0) {
      const heal = createHealEntity(state.nextEntityId++, spawnX + 24, speed);
      dom.entityLane.appendChild(heal.el);
      state.entities.push(heal);
      state.nextHealSpawnIn = 6.5 + Math.random() * 5.5;
    }
  };

  const stepPhysics = (dt: number, now: number) => {
    if (
      state.isFluttering &&
      state.isHolding &&
      state.altitude > 0 &&
      state.stamina > 0 &&
      now < state.flutterEndsAt
    ) {
      state.stamina = Math.max(0, state.stamina - STAMINA.DRAIN_PER_SEC * dt);
      if (state.altitude < PHYSICS.FLUTTER_CUTOFF_ALTITUDE) {
        state.vy = Math.min(215, state.vy + PHYSICS.FLUTTER_SUSTAIN_ACCEL * dt);
      } else {
        state.isFluttering = false;
        if (state.vy > 0) state.vy = 0;
      }
      if (state.stamina <= 0) {
        state.isFluttering = false;
        state.cooldownUntil = Math.max(state.cooldownUntil, now + STAMINA.OVERUSE_COOLDOWN_MS);
      }
    } else {
      state.isFluttering = false;
      state.stamina = Math.min(100, state.stamina + STAMINA.REGEN_PER_SEC * dt);
      if (state.stamina >= 100) state.doubleJumpCount = 0;
    }

    if (state.altitude > 0 || state.vy > 0) {
      const activeFlutter =
        state.jumpsUsed >= 2 &&
        state.isFluttering &&
        state.isHolding &&
        now < state.flutterEndsAt &&
        state.stamina > 0;
      const flutterHanging = activeFlutter && state.vy <= 0;
      const baseGravity =
        state.jumpsUsed >= 2 ? PHYSICS.GRAVITY_DOWN : PHYSICS.GRAVITY_DOWN * 1.15;
      const accel = flutterHanging ? PHYSICS.GRAVITY_FLUTTER_HANG : baseGravity;
      state.vy -= accel * dt;
      state.altitude += state.vy * dt;

      if (state.altitude >= PHYSICS.MAX_ALTITUDE) {
        state.altitude = PHYSICS.MAX_ALTITUDE;
        if (state.vy > 0) state.vy = 0;
        state.isFluttering = false;
      }
      if (state.altitude <= 0) {
        state.altitude = 0;
        state.vy = 0;
        state.jumpsUsed = 0;
        state.isFluttering = false;
      }
    }

    dom.jumper.style.transform = `translate3d(0, ${(-state.altitude).toFixed(1)}px, 0)`;
  };

  const stepProjectilesAndCollisions = (dt: number, now: number) => {
    const stageWidth = stage.clientWidth;
    const stageRect = stage.getBoundingClientRect();
    const ninjaRect = dom.jumper.getBoundingClientRect();
    const nLeft = ninjaRect.left - stageRect.left + 8;
    const nRight = ninjaRect.right - stageRect.left - 8;
    const nBottom = state.altitude;
    const nTop = state.altitude + 42;
    const isGhosted = now < state.ghostUntil;

    for (let i = state.shurikens.length - 1; i >= 0; i--) {
      const s = state.shurikens[i];
      s.x += COMBAT.SHURIKEN_SPEED * dt;
      s.el.style.left = `${s.x.toFixed(1)}px`;

      let consumed = s.x > stageWidth + 24;
      if (!consumed) {
        for (let j = state.entities.length - 1; j >= 0; j--) {
          const ent = state.entities[j];
          if (ent.category !== 'bug') continue;
          const hitX = s.x + 12 >= ent.x && s.x <= ent.x + ent.width;
          const hitY = s.y + 10 >= ent.y && s.y <= ent.y + ent.height + 6;
          if (hitX && hitY) {
            consumed = true;
            ent.hp -= 1;
            ent.el.classList.add('is-damaged');
            window.setTimeout(() => ent.el.classList.remove('is-damaged'), 90);
            if (ent.hp <= 0) {
              ent.el.remove();
              state.entities.splice(j, 1);
            }
            break;
          }
        }
      }

      if (consumed) {
        s.el.remove();
        state.shurikens.splice(i, 1);
      }
    }

    const slowFactor = now < state.slowUntil ? COMBAT.OOM_SLOW_MULTIPLIER : 1;

    for (let i = state.entities.length - 1; i >= 0; i--) {
      const ent = state.entities[i];
      ent.x -= ent.speed * slowFactor * dt;
      const bobOffset = ent.category === 'loot' ? Math.sin(now * 0.006 + ent.bobPhase) * 2.5 : 0;
      ent.el.style.transform = `translate3d(${ent.x.toFixed(1)}px, ${(-ent.y - bobOffset).toFixed(1)}px, 0)`;

      if (ent.x < -48) {
        ent.el.remove();
        state.entities.splice(i, 1);
        continue;
      }

      const overlapsX = ent.x < nRight && ent.x + ent.width > nLeft;
      const overlapsY = ent.y < nTop && ent.y + ent.height > nBottom;
      if (!overlapsX || !overlapsY) continue;

      if (ent.category === 'loot') {
        if (!isGhosted) {
          const spec = LOOT_SPECS[ent.kind as LootKind];
          state.coins += spec.coins;
          ent.el.remove();
          state.entities.splice(i, 1);
        }
        continue;
      }

      if (ent.category === 'heal') {
        applyHeal(ent.kind as HealKind);
        ent.el.remove();
        state.entities.splice(i, 1);
        continue;
      }

      const bugKind = ent.kind as BugKind;
      if (bugKind === 'stackoverflow' && state.vy < 0 && nBottom >= ent.height * 0.55) {
        state.vy = PHYSICS.BOUNCE_VEL;
        state.jumpsUsed = 1;
        state.stompCount += 1;
        ent.el.remove();
        state.entities.splice(i, 1);
        continue;
      }

      if (isGhosted) continue;

      if (bugKind === 'oom') {
        state.oomHits += 1;
        state.slowUntil = now + COMBAT.OOM_SLOW_DURATION_MS;
        applyDamage(BUG_SPECS.oom.damage, now);
      } else if (bugKind === 'stackoverflow') {
        state.stackHits += 1;
        applyDamage(BUG_SPECS.stackoverflow.damage, now);
      } else {
        state.npeHits += 1;
        applyDamage(BUG_SPECS.npe.damage, now);
      }

      ent.el.remove();
      state.entities.splice(i, 1);
    }
  };

  const loop = (now: number) => {
    const dt = Math.min(0.05, (now - state.lastTick) / 1000);
    state.lastTick = now;

    if (state.mode === 'playing' || state.mode === 'attract') {
      state.elapsedSec += dt;

      if (state.mode === 'attract') {
        runAttractAi(now);
        state.demoResetIn -= dt;
        if (state.demoResetIn <= 0) {
          triggerGameOver();
        }
      }

      stepSpawners(dt, now);
      stepPhysics(dt, now);
      stepProjectilesAndCollisions(dt, now);
    }

    syncHud(now);
    window.requestAnimationFrame(loop);
  };

  const root = stage.closest<HTMLElement>('[data-attract-root]');

  bindStageEvents(stage, root, dom, {
    getMode: () => state.mode,
    onJumpStart: () => startJumpOrFlutter(performance.now()),
    onJumpEnd: endJumpOrFlutter,
    onShoot: () => throwShuriken(performance.now()),
    onTogglePause: () => {
      if (state.mode === 'playing') {
        stage.dispatchEvent(new CustomEvent('runner:request-pause', { bubbles: true }));
      } else if (state.mode === 'paused') {
        stage.dispatchEvent(new CustomEvent('runner:request-resume', { bubbles: true }));
      }
    },
  });

  root?.addEventListener('attract:start', () => {
    if (state.mode === 'attract' || state.mode === 'gameover') {
      resetRunState('playing');
    } else {
      state.mode = 'playing';
      stage.classList.remove('is-paused');
    }
    state.lastTick = performance.now();
    (document.activeElement as HTMLElement | null)?.blur?.();
    stage.focus({ preventScroll: true });
  });

  root?.addEventListener('attract:pause', () => {
    if (state.mode === 'playing') {
      state.mode = 'paused';
      endJumpOrFlutter();
      stage.classList.add('is-paused');
    }
  });

  root?.addEventListener('attract:restart', () => {
    resetRunState('playing');
    state.lastTick = performance.now();
    (document.activeElement as HTMLElement | null)?.blur?.();
    stage.focus({ preventScroll: true });
  });

  root?.addEventListener('attract:demo', () => {
    resetRunState('attract');
    state.lastTick = performance.now();
  });

  resetRunState('attract');
  syncHud(performance.now());
  window.requestAnimationFrame(loop);
}

function queryStageDom(stage: HTMLElement): StageDom | null {
  const jumper = stage.querySelector<HTMLElement>('.ninja-jump-box');
  const sprite = stage.querySelector<HTMLElement>('.ninja-sprite');
  const entityLane = stage.querySelector<HTMLElement>('[data-entity-lane]');
  const shurikenLane = stage.querySelector<HTMLElement>('[data-shuriken-lane]');
  if (!jumper || !sprite || !entityLane || !shurikenLane) return null;

  return {
    stage,
    jumper,
    sprite,
    entityLane,
    shurikenLane,
    coinsEl: stage.querySelector<HTMLElement>('[data-coins]'),
    staminaFill: stage.querySelector<HTMLElement>('[data-stamina-fill]'),
    hpFill: stage.querySelector<HTMLElement>('[data-hp-fill]'),
    hpDeltaEl: stage.querySelector<HTMLElement>('[data-hp-delta]'),
    livesEl: stage.querySelector<HTMLElement>('[data-lives]'),
    livesDeltaEl: stage.querySelector<HTMLElement>('[data-lives-delta]'),
    pauseBtn: stage.querySelector<HTMLButtonElement>('[data-pause-btn]'),
  };
}

function isTypingTarget(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  return Boolean(
    el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)
  );
}

function bindStageEvents(
  stage: HTMLElement,
  root: HTMLElement | null,
  dom: StageDom,
  handlers: {
    getMode: () => GameMode;
    onJumpStart: () => void;
    onJumpEnd: () => void;
    onShoot: () => void;
    onTogglePause: () => void;
  }
): void {
  dom.pauseBtn?.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
  });

  dom.pauseBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    handlers.onTogglePause();
  });

  const handleShootPointer = (e: PointerEvent) => {
    if (handlers.getMode() !== 'playing') return;
    if ((e.target as HTMLElement | null)?.closest('button')) return;
    if (e.button === 0) {
      handlers.onShoot();
    }
  };

  stage.addEventListener('pointerdown', handleShootPointer);
  root?.addEventListener('pointerdown', handleShootPointer);

  stage.addEventListener('contextmenu', (e: MouseEvent) => {
    const mode = handlers.getMode();
    if (mode === 'playing' || mode === 'paused') {
      e.preventDefault();
      e.stopPropagation();
      handlers.onTogglePause();
    }
  });

  window.addEventListener('keydown', (e: KeyboardEvent) => {
    if (isTypingTarget(e.target)) return;
    if (handlers.getMode() !== 'playing') return;
    if (e.code === 'Space' || e.key === ' ') {
      e.preventDefault();
      if (!e.repeat) handlers.onJumpStart();
    }
  });

  window.addEventListener('keyup', (e: KeyboardEvent) => {
    if (e.code === 'Space' || e.key === ' ') {
      handlers.onJumpEnd();
    }
  });

  window.addEventListener('blur', handlers.onJumpEnd);
}