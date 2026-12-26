import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PLAYER_H,
  applyTeleport,
  buildWorldMap,
  getLabScenario,
  needsDoorAlignment,
  runScenario,
  shouldJumpStep,
  shouldReplanDoorOnSetback,
  stepHeights,
  stepPlayerTick,
  sweepFrom,
  wantChunks,
} from './mobilityPhysics.ts';
import { getAllScenarios } from './physicsSim.ts';

test('sweepFrom reverses fall direction on v7.25 and clamps to 0 on v7.28', () => {
  const world = buildWorldMap([{ x: 1, y: 64, z: 0, kind: 'slab_bottom' }]);
  const yInside = 64.5 - 5e-8;
  const oldRes = sweepFrom(world, 1.5, yInside, 0.5, PLAYER_H, 1, -0.0784, 'v725', true);
  const newRes = sweepFrom(world, 1.5, yInside, 0.5, PLAYER_H, 1, -0.0784, 'v728', true);

  assert.equal(oldRes.reversed, true);
  assert.ok(oldRes.delta > 0, `expected positive reversal on v7.25, got ${oldRes.delta}`);
  assert.equal(newRes.reversed, false);
  assert.equal(newRes.delta, 0);
});

test('sweepFrom reverses forward walk on v7.25 micro-penetration and clamps on v7.28', () => {
  const world = buildWorldMap([{ x: 2, y: 64, z: 0, kind: 'solid' }]);
  const xInside = 2.0 - 0.30000001192092896 + 5e-8;
  const oldRes = sweepFrom(world, xInside, 64, 0.5, PLAYER_H, 0, 0.215, 'v725', true);
  const newRes = sweepFrom(world, xInside, 64, 0.5, PLAYER_H, 0, 0.215, 'v728', true);

  assert.equal(oldRes.reversed, true);
  assert.ok(oldRes.delta < 0);
  assert.equal(newRes.reversed, false);
  assert.equal(newRes.delta, 0);
});

test('stepHeights omits 0.0 on vColl in v7.28 and keeps double step precision', () => {
  const world = buildWorldMap([
    { x: 1, y: 64, z: 0, kind: 'slab_bottom' },
    { x: 2, y: 64, z: 0, kind: 'stairs_east' },
  ]);
  const oldCandidates = stepHeights(world, 2.15, 64.5, 0.5, PLAYER_H, 0.2, 0, true, Math.fround(-0.03), 'v725', true);
  const newCandidates = stepHeights(world, 2.15, 64.5, 0.5, PLAYER_H, 0.2, 0, true, 0.0, 'v728', true);

  assert.ok(oldCandidates.includes(0), `v7.25 includes 0.0 candidate on landing tick, got ${oldCandidates}`);
  assert.ok(!newCandidates.includes(0), `v7.28 excludes 0.0 candidate on vColl, got ${newCandidates}`);
  assert.ok(newCandidates.includes(0.5), `v7.28 keeps exact +0.5 step candidate, got ${newCandidates}`);
});

test('v7.28 drop-back sweep keeps player grounded on lower slab when stepping across lip', () => {
  const world = buildWorldMap([
    { x: 0, y: 63, z: 0, kind: 'solid' },
    { x: 1, y: 63, z: 0, kind: 'solid' },
    { x: 2, y: 63, z: 0, kind: 'solid' },
    { x: 1, y: 64, z: 0, kind: 'carpet' },
    { x: 2, y: 64, z: 0, kind: 'slab_bottom' },
  ]);
  const res = stepPlayerTick(
    world,
    {
      x: 1.65,
      y: 64.0625,
      z: 0.5,
      vx: 0.25,
      vy: -0.0784,
      vz: 0,
      onGround: true,
      hCollide: false,
      fallDistance: 0,
      sprinting: false,
      sneaking: false,
      crouchPose: false,
      hNow: PLAYER_H,
      shapesKnown: true,
      setbackCount: 0,
    },
    'v728',
    { forward: 1, jump: false, sneak: false, sprint: false },
  );
  assert.ok(res.state.y >= 64.499, `expected step onto slab at 64.5, got y=${res.state.y}`);
  assert.equal(res.state.onGround, true, 'expected grounded state after drop-back sweep onto slab');
});

test('landing-step-skip climbs slab to solid cleanly in v7.28', () => {
  const spec = getLabScenario('landing-step-skip');
  const patched = runScenario(spec, 'v728');
  const last = patched[patched.length - 1];
  assert.ok(last.y >= 64.99, `expected player on solid block top, got y=${last.y}`);
  assert.ok(last.x >= spec.goalX, `expected forward progress past ${spec.goalX}, got x=${last.x}`);
});

test('far-coords (-2771683, -2747852) preserves double precision slab step-up', () => {
  const spec = getLabScenario('far-coords');
  const patched = runScenario(spec, 'v728');
  const last = patched[patched.length - 1];
  assert.ok(last.y >= 64.99);
  assert.ok(last.x >= spec.goalX);
});

test('ModNav.shouldJumpStep skips jump for <=0.6 rise unless blocked', () => {
  assert.equal(shouldJumpStep(64.5, 65, 64, false, true, true, false, 'v725'), true);
  assert.equal(shouldJumpStep(64.5, 65, 64, false, true, true, false, 'v728'), false);
  assert.equal(shouldJumpStep(64.5, 65, 64, false, true, true, true, 'v728'), true);
  assert.equal(shouldJumpStep(64.0, 65, 64, false, true, true, false, 'v728'), true);
  assert.equal(shouldJumpStep(64.5, 65, 64, false, false, true, true, 'v728'), false);
});

test('Play mode keeps wantChunks enabled even when minimap and view3d are off', () => {
  assert.equal(wantChunks(false, false, true, 'v725'), false);
  assert.equal(wantChunks(false, false, true, 'v728'), true);
  assert.equal(wantChunks(false, false, false, 'v728'), false);
});

test('door setback re-planning is bounded by retries and doorUntil deadline in v7.28', () => {
  assert.equal(shouldReplanDoorOnSetback(0, 1000, 5000, 0.2, 'v728'), true);
  assert.equal(shouldReplanDoorOnSetback(1, 1000, 5000, 0.2, 'v728'), true);
  assert.equal(shouldReplanDoorOnSetback(2, 1000, 5000, 0.2, 'v728'), false);
  assert.equal(shouldReplanDoorOnSetback(0, 5500, 5000, 0.2, 'v728'), false);
  assert.equal(shouldReplanDoorOnSetback(5, 9999, 5000, 0.2, 'v725'), true);
});

test('door alignment centers 0.12 offset near stair doorway without flat > 0.65 gating', () => {
  assert.equal(needsDoorAlignment(0.12, true, 0.4, 'v725'), false);
  assert.equal(needsDoorAlignment(0.12, true, 0.4, 'v728'), true);
  assert.equal(needsDoorAlignment(0.05, true, 0.4, 'v728'), false);
});

test('applyTeleport clears fallDistance and sprinting on v7.28', () => {
  const base = {
    x: 2.2,
    y: 64.5,
    z: 0.5,
    vx: 0.2,
    vy: -0.3,
    vz: 0,
    onGround: true,
    hCollide: true,
    fallDistance: 3.4,
    sprinting: true,
    sneaking: false,
    crouchPose: false,
    hNow: PLAYER_H,
    shapesKnown: true,
    setbackCount: 0,
  };
  const oldTp = applyTeleport(base, 1.5, 64.5, 0.5, 'v725');
  const newTp = applyTeleport(base, 1.5, 64.5, 0.5, 'v728');

  assert.equal(oldTp.fallDistance, 3.4);
  assert.equal(oldTp.sprinting, true);
  assert.equal(newTp.fallDistance, 0);
  assert.equal(newTp.sprinting, false);
  assert.equal(newTp.onGround, false);
  assert.equal(newTp.hCollide, false);
});

test('missing Shapes.known() traps player inside bottom slab box', () => {
  const spec = getLabScenario('shapes-missing');
  const trapped = runScenario(spec, 'v728', { shapesKnown: false });
  const freed = runScenario(spec, 'v728', { shapesKnown: true });
  assert.ok(trapped[trapped.length - 1].x < 2.2, 'expected full-cube fallback to impede progress');
  assert.ok(freed[freed.length - 1].x > trapped[trapped.length - 1].x, 'loading real shapes restores movement');
});

test('all Physics Check scenarios pass on v7.28 patched build', () => {
  const scenarios = getAllScenarios();
  assert.ok(scenarios.length >= 8);
  for (const s of scenarios) {
    assert.equal(s.patchedPassed, true, `expected patched scenario ${s.id} to pass`);
  }
});
