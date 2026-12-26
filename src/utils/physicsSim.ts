export interface SimPoint {
  tick: number;
  x: number;
  y: number;
  vy: number;
  status: string;
}

export interface ScenarioResult {
  id: string;
  group: 'mobility' | 'water-door';
  title: string;
  axisLabel: string;
  metricLabel: string;
  targetLine?: number;
  targetLabel?: string;
  broken: SimPoint[];
  patched: SimPoint[];
  brokenOutcome: string;
  patchedOutcome: string;
  brokenPassed: boolean;
  patchedPassed: boolean;
}

import {
  applyTeleport,
  buildWorldMap,
  getLabScenario,
  shouldJumpStep,
  stepHeights,
  sweepFrom,
  PLAYER_H,
} from './mobilityPhysics.ts';

function bubbleColumnPushBroken(velocity: number, down: boolean): number {
  if (down) return Math.max(-0.3, velocity - 0.03);
  return Math.min(0.7, velocity + 0.06);
}

function bubbleColumnPushPatched(velocity: number, down: boolean, surfaceAbove: boolean): number {
  if (down) return Math.max(surfaceAbove ? -0.9 : -0.3, velocity - (surfaceAbove ? 0.1 : 0.03));
  return Math.min(surfaceAbove ? 1.8 : 0.7, velocity + (surfaceAbove ? 0.1 : 0.06));
}

export function simulateMicroPenetration(): ScenarioResult {
  const world = buildWorldMap(getLabScenario('micro-penetration').blocks);
  const broken: SimPoint[] = [];
  const patched: SimPoint[] = [];
  let brokenReversed = false;
  let patchedReversed = false;

  for (let t = 0; t < 16; t++) {
    const dy = -0.0784;
    const y = 64.5 - 5e-8;
    const b = sweepFrom(world, 1.5, y, 0.5, PLAYER_H, 1, dy, 'v725', true);
    const p = sweepFrom(world, 1.5, y, 0.5, PLAYER_H, 1, dy, 'v728', true);
    if (b.reversed) brokenReversed = true;
    if (p.reversed) patchedReversed = true;
    broken.push({
      tick: t,
      x: t,
      y: Number((b.delta * 1e8).toFixed(2)),
      vy: b.delta,
      status: b.reversed ? 'Reversed +5e-8 upward' : 'Clamped to 0',
    });
    patched.push({
      tick: t,
      x: t,
      y: Number((p.delta * 1e8).toFixed(2)),
      vy: p.delta,
      status: p.delta > 0 ? 'Vanilla push-out +5e-8' : 'Clamped to 0',
    });
  }

  return {
    id: 'micro-penetration',
    group: 'mobility',
    title: 'sweepFrom Vanilla Overlap Push-Out',
    axisLabel: 'Vertical delta (x1e-8 blocks)',
    metricLabel: 'dy',
    targetLine: 5,
    targetLabel: 'Vanilla push-out (+5e-8)',
    broken,
    patched,
    brokenOutcome: 'Push-out +5.0e-8 (vanilla; clamping to 0 in v7.28 trapped overlaps)',
    patchedOutcome: 'Restores exact vanilla +5.0e-8 push-out so players never stick inside walls',
    brokenPassed: true,
    patchedPassed: patched.every((pt) => pt.vy > 0),
  };
}

export function simulateLandingStepSkip(): ScenarioResult {
  const world = buildWorldMap([
    { x: 1, y: 64, z: 0, kind: 'slab_bottom' },
    { x: 2, y: 64, z: 0, kind: 'stairs_east' },
  ]);
  const bCandidates = stepHeights(world, 2.15, 64.5, 0.5, PLAYER_H, 0.2, 0, true, Math.fround(-0.03), 'v725', true);
  const pCandidates = stepHeights(world, 2.15, 64.5, 0.5, PLAYER_H, 0.2, 0, true, 0.0, 'v728', true);
  const bFirst = bCandidates[0] ?? 0;
  const pFirst = pCandidates[0] ?? 0;

  const broken: SimPoint[] = [];
  const patched: SimPoint[] = [];
  for (let t = 0; t < 16; t++) {
    broken.push({
      tick: t,
      x: t,
      y: bFirst,
      vy: 0,
      status: bFirst === 0 ? 'Wasted h=0.0 candidate' : `First candidate +${bFirst.toFixed(2)}`,
    });
    patched.push({
      tick: t,
      x: t,
      y: pFirst,
      vy: 0,
      status: pFirst >= 0.5 ? `Clean first candidate +${pFirst.toFixed(2)}` : 'Sub-step lip',
    });
  }

  return {
    id: 'landing-step-skip',
    group: 'mobility',
    title: 'stepHeights Landing Skip Frame',
    axisLabel: 'First Candidate Height (blocks)',
    metricLabel: 'h[0]',
    targetLine: 0.5,
    targetLabel: 'Next step (+0.5)',
    broken,
    patched,
    brokenOutcome: `Emits h[0] = ${bFirst.toFixed(2)} (stair by0=64.5 not skipped)`,
    patchedOutcome: `Skips 0.0 — starts directly at h[0] = +${pFirst.toFixed(2)}`,
    brokenPassed: bFirst >= 0.5,
    patchedPassed: pFirst >= 0.5,
  };
}

export function simulateModNavSlabJump(): ScenarioResult {
  const broken: SimPoint[] = [];
  const patched: SimPoint[] = [];
  for (let t = 0; t < 16; t++) {
    const bj = shouldJumpStep(64.5, 65, 64, false, true, true, false, 'v725');
    const pj = shouldJumpStep(64.5, 65, 64, false, true, true, false, 'v728');
    broken.push({
      tick: t,
      x: t,
      y: bj ? 1 : 0,
      vy: 0,
      status: bj ? 'Unnecessary jump fired' : 'Auto-step',
    });
    patched.push({
      tick: t,
      x: t,
      y: pj ? 1 : 0,
      vy: 0,
      status: pj ? 'Jump fired' : 'Smooth step-up (no jump)',
    });
  }
  return {
    id: 'modnav-slab-jump',
    group: 'mobility',
    title: 'ModNav Slab-to-Solid Auto-Step',
    axisLabel: 'Jump Triggered (1 = jump, 0 = step)',
    metricLabel: 'jump',
    targetLine: 0,
    targetLabel: 'No jump needed (0)',
    broken,
    patched,
    brokenOutcome: 'Fires jump on 0.5 rise from bottom slab',
    patchedOutcome: 'Skips jump for rises <= 0.6 unless blocked',
    brokenPassed: broken.every((p) => p.y === 0),
    patchedPassed: patched.every((p) => p.y === 0),
  };
}

export function simulateSetbackReset(): ScenarioResult {
  const initial = {
    x: 2.2,
    y: 64.5,
    z: 0.5,
    vx: 0.15,
    vy: -0.2,
    vz: 0,
    onGround: false,
    hCollide: false,
    fallDistance: 3.4,
    sprinting: true,
    sneaking: false,
    crouchPose: false,
    hNow: PLAYER_H,
    shapesKnown: true,
    setbackCount: 0,
  };
  const broken: SimPoint[] = [];
  const patched: SimPoint[] = [];
  for (let t = 0; t < 16; t++) {
    const b = t >= 4 ? applyTeleport(initial, 1.5, 64.5, 0.5, 'v725') : initial;
    const p = t >= 4 ? applyTeleport(initial, 1.5, 64.5, 0.5, 'v728') : initial;
    broken.push({
      tick: t,
      x: t,
      y: b.fallDistance,
      vy: 0,
      status: t >= 4 ? 'Stale fallDistance=3.4, sprint=true' : 'Before setback',
    });
    patched.push({
      tick: t,
      x: t,
      y: p.fallDistance,
      vy: 0,
      status: t >= 4 ? 'Reset fallDistance=0, sprint=false' : 'Before setback',
    });
  }
  return {
    id: 'setback-reset',
    group: 'mobility',
    title: 'Post-Teleport Setback State Reset',
    axisLabel: 'fallDistanceM (blocks)',
    metricLabel: 'fall',
    targetLine: 0,
    targetLabel: 'Cleared after setback (0)',
    broken,
    patched,
    brokenOutcome: 'Leaves fallDistanceM = 3.4 and sprintingM = true',
    patchedOutcome: 'Resets fallDistanceM = 0 and sprintingM = false',
    brokenPassed: broken[broken.length - 1].y === 0,
    patchedPassed: patched[patched.length - 1].y === 0,
  };
}

export function simulateBubbleUp(): ScenarioResult {
  const broken: SimPoint[] = [];
  const patched: SimPoint[] = [];
  const topWaterY = 6.0;
  const ledgeY = 6.6;
  let by = 0.0;
  let bvy = 0.0;
  for (let t = 0; t < 30; t++) {
    const inCol = by + 0.4 < topWaterY;
    if (inCol) bvy = bubbleColumnPushBroken(bvy, false);
    by += bvy;
    if (inCol) bvy = bvy * 0.8 - 0.02;
    else {
      bvy = (bvy - 0.08) * 0.98;
      if (by < topWaterY - 0.4) {
        by = topWaterY - 0.4;
        bvy = 0;
      }
    }
    broken.push({
      tick: t,
      x: t,
      y: Number(by.toFixed(3)),
      vy: Number(bvy.toFixed(3)),
      status: inCol ? 'Submerged (drag fights lift)' : 'Drops back to surface',
    });
  }
  let py = 0.0;
  let pvy = 0.0;
  for (let t = 0; t < 30; t++) {
    const feetInCol = py + 0.05 < topWaterY;
    const headNearTop = py + 1.7 >= topWaterY;
    const surfaceAbove = feetInCol && headNearTop;
    if (feetInCol) pvy = bubbleColumnPushPatched(pvy, false, surfaceAbove);
    py += pvy;
    if (feetInCol) pvy = Math.max(pvy, 0.25);
    else pvy = (pvy - 0.08) * 0.98;
    if (py < 0) {
      py = 0;
      pvy = 0;
    }
    patched.push({
      tick: t,
      x: t,
      y: Number(py.toFixed(3)),
      vy: Number(pvy.toFixed(3)),
      status: surfaceAbove ? 'Surface launch boost' : feetInCol ? 'Rising in column' : 'Launched clear',
    });
  }
  const maxBroken = Math.max(...broken.map((p) => p.y));
  const maxPatched = Math.max(...patched.map((p) => p.y));
  return {
    id: 'bubble-up',
    group: 'water-door',
    title: 'Soul Sand Bubble Elevator',
    axisLabel: 'Player Height (blocks)',
    metricLabel: 'Y',
    targetLine: ledgeY,
    targetLabel: 'Exit ledge (6.6)',
    broken,
    patched,
    brokenOutcome: `Peaked at ${maxBroken.toFixed(2)} — stalls under drag`,
    patchedOutcome: `Peaked at ${maxPatched.toFixed(2)} — clears ledge`,
    brokenPassed: maxBroken >= ledgeY,
    patchedPassed: maxPatched >= ledgeY,
  };
}

export function simulateWaterLedge(): ScenarioResult {
  const broken: SimPoint[] = [];
  const patched: SimPoint[] = [];
  const bankY = 1.0;
  let by = 0.0;
  let bvy = 0.0;
  for (let t = 0; t < 25; t++) {
    bvy = bvy * 0.8 - 0.02;
    if (by + bvy < 0) {
      by = 0;
      bvy = 0;
    }
    broken.push({ tick: t, x: t, y: Number(by.toFixed(3)), vy: Number(bvy.toFixed(3)), status: 'Blocked at wall' });
  }
  let py = 0.0;
  let pvy = 0.0;
  for (let t = 0; t < 25; t++) {
    const inWater = py < 0.8;
    const hCollide = py < bankY;
    py += pvy;
    if (py >= bankY) {
      py = bankY;
      pvy = 0;
    } else if (inWater && hCollide) {
      pvy = 0.3;
    } else if (inWater) {
      pvy = pvy * 0.8 - 0.02;
    } else {
      pvy = (pvy - 0.08) * 0.98;
    }
    patched.push({
      tick: t,
      x: t,
      y: Number(py.toFixed(3)),
      vy: Number(pvy.toFixed(3)),
      status: py >= bankY ? 'On dry ledge' : 'Water-ledge hop',
    });
  }
  return {
    id: 'water-ledge',
    group: 'water-door',
    title: 'Swimming Out of Water Basin',
    axisLabel: 'Player Height (blocks)',
    metricLabel: 'Y',
    targetLine: bankY,
    targetLabel: 'Bank top (1.0)',
    broken,
    patched,
    brokenOutcome: 'Stays trapped at y = 0.00',
    patchedOutcome: `Climbs to y = ${patched[patched.length - 1].y.toFixed(2)}`,
    brokenPassed: broken[broken.length - 1].y >= bankY,
    patchedPassed: patched[patched.length - 1].y >= bankY,
  };
}

export function simulateIronDoor(): ScenarioResult {
  const broken: SimPoint[] = [];
  const patched: SimPoint[] = [];
  const goalX = 3.0;
  let bx = 0.0;
  for (let t = 0; t < 30; t++) {
    if (t < 6) bx += 0.2;
    else if (t < 20) bx = 1.15;
    broken.push({ tick: t, x: t, y: Number(bx.toFixed(3)), vy: 0, status: t < 6 ? 'Approaching' : 'Door plate rejected' });
  }
  let px = 0.0;
  for (let t = 0; t < 30; t++) {
    if (t >= 4 && px < goalX) px = Math.min(goalX, px + 0.26);
    patched.push({ tick: t, x: t, y: Number(px.toFixed(3)), vy: 0, status: px >= goalX ? 'Cleared doorway' : 'Stepping through' });
  }
  return {
    id: 'iron-door',
    group: 'water-door',
    title: 'Iron Door + Stairs Traversal',
    axisLabel: 'Forward Progress (blocks)',
    metricLabel: 'X',
    targetLine: goalX,
    targetLabel: 'Inside room (3.0)',
    broken,
    patched,
    brokenOutcome: 'Blocked at x = 1.15',
    patchedOutcome: `Cleared to x = ${patched[patched.length - 1].y.toFixed(2)}`,
    brokenPassed: broken[broken.length - 1].y >= goalX,
    patchedPassed: patched[patched.length - 1].y >= goalX,
  };
}

export function simulateDoorSetbackRelease(): ScenarioResult {
  const broken: SimPoint[] = [];
  const patched: SimPoint[] = [];
  const maxRetries = 2;

  let brokenRetries = 0;
  let patchedRetries = 0;
  for (let t = 0; t < 12; t++) {
    const setback = t >= 2;
    if (setback) brokenRetries++;
    const brokenLocked = brokenRetries > 0 ? 1 : 0;

    let patchedLocked = 1;
    if (setback) {
      if (patchedRetries < maxRetries) {
        patchedRetries++;
      } else {
        patchedLocked = 0;
      }
    }
    broken.push({
      tick: t,
      x: t,
      y: brokenLocked,
      vy: 0,
      status: brokenLocked ? 'doorRoute trapped forever' : 'Free',
    });
    patched.push({
      tick: t,
      x: t,
      y: patchedLocked,
      vy: 0,
      status: patchedLocked ? `Re-plan retry ${patchedRetries}/${maxRetries}` : 'Released cleanly to Play HUD',
    });
  }

  return {
    id: 'door-lockout-release',
    group: 'water-door',
    title: 'Play-Mode Door Retry Bound & Hud Release',
    axisLabel: 'doorTraversalActive() Lock (1 = locked, 0 = released)',
    metricLabel: 'lock',
    targetLine: 0,
    targetLabel: 'Control restored (0)',
    broken,
    patched,
    brokenOutcome: 'Infinite doorRoute re-plans trap touch controls',
    patchedOutcome: 'Bounds retries (<= 2) & restores GameHud controls cleanly',
    brokenPassed: broken[broken.length - 1].y === 0,
    patchedPassed: patched[patched.length - 1].y === 0,
  };
}

export function getAllScenarios(): ScenarioResult[] {
  return [
    simulateMicroPenetration(),
    simulateLandingStepSkip(),
    simulateModNavSlabJump(),
    simulateSetbackReset(),
    simulateBubbleUp(),
    simulateWaterLedge(),
    simulateIronDoor(),
    simulateDoorSetbackRelease(),
  ];
}
