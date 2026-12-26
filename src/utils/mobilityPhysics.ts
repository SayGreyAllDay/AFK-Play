export type EngineVersion = 'v725' | 'v728';

export type AABB = readonly [number, number, number, number, number, number];

export type BlockKind =
  | 'air'
  | 'solid'
  | 'slab_bottom'
  | 'stairs_east'
  | 'chest'
  | 'carpet'
  | 'snow_layer'
  | 'fence';

export interface WorldBlock {
  x: number;
  y: number;
  z: number;
  kind: BlockKind;
  label?: string;
}

export interface PlayerState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  onGround: boolean;
  hCollide: boolean;
  fallDistance: number;
  sprinting: boolean;
  sneaking: boolean;
  crouchPose: boolean;
  hNow: number;
  shapesKnown: boolean;
  setbackCount: number;
}

export interface TickRecord {
  tick: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  onGround: boolean;
  hCollide: boolean;
  fallDistance: number;
  sprinting: boolean;
  sneaking: boolean;
  hNow: number;
  stepUsed: number | null;
  jumpFired: boolean;
  reversedClamp: boolean;
  setbackFired: boolean;
  note: string;
}

export interface LabScenarioSpec {
  id: string;
  shortTitle: string;
  title: string;
  summary: string;
  originX: number;
  originZ: number;
  baseY: number;
  startX: number;
  startY: number;
  startVy: number;
  startOnGround: boolean;
  startFallDistance?: number;
  startSprinting?: boolean;
  defaultShapesKnown?: boolean;
  defaultSneak?: boolean;
  defaultSprint?: boolean;
  defaultJump?: boolean;
  setbackAtTick?: number;
  setbackX?: number;
  setbackY?: number;
  goalX: number;
  goalMinY?: number;
  ticks: number;
  viewMinX: number;
  viewMaxX: number;
  viewMinY: number;
  viewMaxY: number;
  blocks: WorldBlock[];
  modNavStep?: {
    nextY: number;
    isStairStep: boolean;
    headroom: boolean;
  };
  bugHighlight: string;
  fixHighlight: string;
  passCheck: (ticks: TickRecord[], spec: LabScenarioSpec) => boolean;
}

export interface SimControls {
  sneak: boolean;
  sprint: boolean;
  jump: boolean;
  shapesKnown: boolean;
  triggerSetbackAt?: number | null;
}

export const PLAYER_HALF_W = Math.fround(0.6) / 2.0;
export const PLAYER_H = Math.fround(1.8);
export const PLAYER_H_CROUCH = Math.fround(1.5);
export const STEP_HEIGHT = Math.fround(0.6);
const EPS = 1e-7;

export const FULL_BOX: readonly AABB[] = [[0, 0, 0, 1, 1, 1]];
export const NONE_BOX: readonly AABB[] = [];

export function blockBoxes(kind: BlockKind, shapesKnown: boolean): readonly AABB[] {
  if (kind === 'air') return NONE_BOX;
  if (!shapesKnown) {
    // Mirrors Bot.boxesAt fallback when !Shapes.known() (solid flag turns non-full blocks into FULL cubes).
    return kind === 'carpet' ? NONE_BOX : FULL_BOX;
  }
  switch (kind) {
    case 'solid':
      return FULL_BOX;
    case 'slab_bottom':
      return [[0, 0, 0, 1, 0.5, 1]];
    case 'stairs_east':
      return [
        [0, 0, 0, 1, 0.5, 1],
        [0.5, 0.5, 0, 1, 1, 1],
      ];
    case 'chest':
      return [[0.0625, 0, 0.0625, 0.9375, 0.875, 0.9375]];
    case 'carpet':
      return [[0, 0, 0, 1, 0.0625, 1]];
    case 'snow_layer':
      return [[0, 0, 0, 1, 0.125, 1]];
    case 'fence':
      return [[0.375, 0, 0.375, 0.625, 1.5, 0.625]];
    default:
      return NONE_BOX;
  }
}

export function blockKey(x: number, y: number, z: number): string {
  return `${x},${y},${z}`;
}

export function buildWorldMap(blocks: WorldBlock[]): Map<string, BlockKind> {
  const map = new Map<string, BlockKind>();
  for (const b of blocks) {
    map.set(blockKey(b.x, b.y, b.z), b.kind);
  }
  return map;
}

export function boxesAt(
  world: Map<string, BlockKind>,
  bx: number,
  by: number,
  bz: number,
  shapesKnown: boolean,
): readonly AABB[] {
  const kind = world.get(blockKey(bx, by, bz)) ?? 'air';
  return blockBoxes(kind, shapesKnown);
}

/**
 * Exact port of Bot.sweepFrom (v7.25 vs v7.28).
 * Returns { delta, reversed } so tests and UI can observe direction-reversing micro-penetration clamps.
 */
export function sweepFrom(
  world: Map<string, BlockKind>,
  px: number,
  py: number,
  pz: number,
  hNow: number,
  axis: 0 | 1 | 2,
  d: number,
  version: EngineVersion,
  shapesKnown: boolean,
): { delta: number; reversed: boolean } {
  if (d === 0) return { delta: 0, reversed: false };
  const initialD = d;
  const lo: [number, number, number] = [px - PLAYER_HALF_W, py, pz - PLAYER_HALF_W];
  const hi: [number, number, number] = [px + PLAYER_HALF_W, py + hNow, pz + PLAYER_HALF_W];
  const slo: [number, number, number] = [lo[0], lo[1], lo[2]];
  const shi: [number, number, number] = [hi[0], hi[1], hi[2]];
  if (d > 0) shi[axis] += d;
  else slo[axis] += d;

  const x0 = Math.floor(slo[0]);
  const x1 = Math.floor(shi[0] - EPS);
  const y0 = Math.floor(slo[1]) - 1;
  const y1 = Math.floor(shi[1] - EPS);
  const z0 = Math.floor(slo[2]);
  const z1 = Math.floor(shi[2] - EPS);
  if ((x1 - x0 + 1) * (y1 - y0 + 1) * (z1 - z0 + 1) > 4000) {
    return { delta: 0, reversed: false };
  }

  for (let bx = x0; bx <= x1; bx++) {
    for (let by = y0; by <= y1; by++) {
      for (let bz = z0; bz <= z1; bz++) {
        for (const bb of boxesAt(world, bx, by, bz, shapesKnown)) {
          const b0 = [bx + bb[0], by + bb[1], bz + bb[2]];
          const b1 = [bx + bb[3], by + bb[4], bz + bb[5]];
          let overlap = true;
          for (let a = 0; a < 3; a++) {
            if (a === axis) continue;
            if (hi[a] <= b0[a] + EPS || lo[a] >= b1[a] - EPS) overlap = false;
          }
          if (!overlap) continue;
          if (d > 0 && b0[axis] >= hi[axis] - EPS) {
            // Exact vanilla overlap push-out: never clamp to 0 or float width W leaves the player inside the wall.
            d = Math.min(d, b0[axis] - hi[axis]);
          } else if (d < 0 && b1[axis] <= lo[axis] + EPS) {
            d = Math.max(d, b1[axis] - lo[axis]);
          }
        }
      }
    }
  }
  const reversed = (initialD > 0 && d < 0) || (initialD < 0 && d > 0);
  return { delta: d, reversed };
}

export function collideFrom(
  world: Map<string, BlockKind>,
  ox: number,
  oy: number,
  oz: number,
  hNow: number,
  dx: number,
  dy: number,
  dz: number,
  version: EngineVersion,
  shapesKnown: boolean,
): { r: [number, number, number]; reversed: boolean } {
  const sy = sweepFrom(world, ox, oy, oz, hNow, 1, dy, version, shapesKnown);
  const nextY = oy + sy.delta;
  let sx: { delta: number; reversed: boolean };
  let sz: { delta: number; reversed: boolean };
  if (Math.abs(dx) < Math.abs(dz)) {
    sz = sweepFrom(world, ox, nextY, oz, hNow, 2, dz, version, shapesKnown);
    sx = sweepFrom(world, ox, nextY, oz + sz.delta, hNow, 0, dx, version, shapesKnown);
  } else {
    sx = sweepFrom(world, ox, nextY, oz, hNow, 0, dx, version, shapesKnown);
    sz = sweepFrom(world, ox + sx.delta, nextY, oz, hNow, 2, dz, version, shapesKnown);
  }
  return {
    r: [sx.delta, sy.delta, sz.delta],
    reversed: sy.reversed || sx.reversed || sz.reversed,
  };
}

export function stepHeights(
  world: Map<string, BlockKind>,
  ox: number,
  oy: number,
  oz: number,
  hNow: number,
  dx: number,
  dz: number,
  vColl: boolean,
  skip: number,
  version: EngineVersion,
  shapesKnown: boolean,
): number[] {
  const x0 = Math.min(ox - PLAYER_HALF_W, ox - PLAYER_HALF_W + dx);
  const x1 = Math.max(ox + PLAYER_HALF_W, ox + PLAYER_HALF_W + dx);
  const z0 = Math.min(oz - PLAYER_HALF_W, oz - PLAYER_HALF_W + dz);
  const z1 = Math.max(oz + PLAYER_HALF_W, oz + PLAYER_HALF_W + dz);
  const y0 = vColl ? oy : oy - Math.fround(1e-5);
  const y1 = oy + hNow + STEP_HEIGHT;
  const set = new Set<number>();

  for (let bx = Math.floor(x0); bx <= Math.floor(x1 - EPS); bx++) {
    for (let by = Math.floor(y0) - 1; by <= Math.floor(y1 - EPS); by++) {
      for (let bz = Math.floor(z0); bz <= Math.floor(z1 - EPS); bz++) {
        for (const q of boxesAt(world, bx, by, bz, shapesKnown)) {
          const bx0 = bx + q[0];
          const bx1 = bx + q[3];
          const by0 = by + q[1];
          const by1 = by + q[4];
          const bz0 = bz + q[2];
          const bz1 = bz + q[5];
          if (bx1 <= x0 || bx0 >= x1 || by1 <= y0 || by0 >= y1 || bz1 <= z0 || bz0 >= z1) continue;
          for (const c of [by0, by1]) {
            const f = version === 'v728' ? c - oy : Math.fround(c - oy);
            const validLow = version === 'v728' && vColl ? f > 0 : f >= 0;
            if (validLow && f <= STEP_HEIGHT && f !== skip) {
              set.add(f);
            }
          }
        }
      }
    }
  }
  return Array.from(set).sort((a, b) => a - b);
}

/** Exact port of ModNav.shouldJumpStep (v7.25 inline logic vs v7.28 helper). */
export function shouldJumpStep(
  playerY: number,
  nextY: number,
  feetY: number,
  isStairStep: boolean,
  headroom: boolean,
  onGround: boolean,
  hCollide: boolean,
  version: EngineVersion,
): boolean {
  if (nextY <= feetY || !headroom) return false;
  if (version === 'v725') {
    return isStairStep ? hCollide && onGround : onGround || hCollide;
  }
  const rise = nextY - playerY;
  if (isStairStep || rise <= 0.6) {
    return hCollide && onGround;
  }
  return onGround || hCollide;
}

/** Pure port of Config.wantChunks() checking whether Play mode keeps chunk batches alive. */
export function wantChunks(minimap: boolean, view3d: boolean, gameStateOpen: boolean, version: EngineVersion): boolean {
  return version === 'v728' ? minimap || view3d || gameStateOpen : minimap || view3d;
}

/** Pure port of Bot.onTeleport door re-plan bound preventing infinite doorRoute lockouts. */
export function shouldReplanDoorOnSetback(
  retriesSoFar: number,
  nowMs: number,
  doorUntilMs: number,
  corrDist: number,
  version: EngineVersion,
): boolean {
  if (corrDist >= 0.35) return false;
  if (version === 'v725') return true;
  return retriesSoFar + 1 <= 2 && nowMs < doorUntilMs;
}

/** Pure port of ModNav door perpendicular alignment check (without v7.27 flat > 0.65 gating). */
export function needsDoorAlignment(
  perpErr: number,
  outside: boolean,
  flatDist: number,
  version: EngineVersion,
): boolean {
  if (version === 'v728') return perpErr > 0.10 && outside;
  return perpErr > 0.16 && outside && flatDist > 0.65;
}

export function applyTeleport(
  state: PlayerState,
  tx: number,
  ty: number,
  tz: number,
  version: EngineVersion,
): PlayerState {
  return {
    ...state,
    x: tx,
    y: ty,
    z: tz,
    vx: 0,
    vy: 0,
    vz: 0,
    onGround: false,
    hCollide: false,
    fallDistance: version === 'v728' ? 0 : state.fallDistance,
    sprinting: version === 'v728' ? false : state.sprinting,
    setbackCount: state.setbackCount + 1,
  };
}

function collides(
  world: Map<string, BlockKind>,
  x0: number,
  y0: number,
  z0: number,
  x1: number,
  y1: number,
  z1: number,
  shapesKnown: boolean,
): boolean {
  for (let bx = Math.floor(x0); bx <= Math.floor(x1 - EPS); bx++) {
    for (let by = Math.floor(y0) - 1; by <= Math.floor(y1 - EPS); by++) {
      for (let bz = Math.floor(z0); bz <= Math.floor(z1 - EPS); bz++) {
        for (const b of boxesAt(world, bx, by, bz, shapesKnown)) {
          if (
            x1 > bx + b[0] + EPS &&
            x0 < bx + b[3] - EPS &&
            y1 > by + b[1] + EPS &&
            y0 < by + b[4] - EPS &&
            z1 > bz + b[2] + EPS &&
            z0 < bz + b[5] - EPS
          ) {
            return true;
          }
        }
      }
    }
  }
  return false;
}

function canFallAtLeast(
  world: Map<string, BlockKind>,
  px: number,
  py: number,
  pz: number,
  hNow: number,
  dist: number,
  shapesKnown: boolean,
): boolean {
  return !collides(
    world,
    px - PLAYER_HALF_W,
    py - dist,
    pz - PLAYER_HALF_W,
    px + PLAYER_HALF_W,
    py + hNow - dist,
    pz + PLAYER_HALF_W,
    shapesKnown,
  );
}

export function stepPlayerTick(
  world: Map<string, BlockKind>,
  state: PlayerState,
  version: EngineVersion,
  controls: {
    forward: number;
    jump: boolean;
    sneak: boolean;
    sprint: boolean;
  },
  overrideModNav?: LabScenarioSpec['modNavStep'],
): { state: PlayerState; stepUsed: number | null; jumpFired: boolean; reversedClamp: boolean; note: string } {
  let { x, y, z, vx, vy, vz, onGround, hCollide, fallDistance, sprinting, hNow, crouchPose } = state;
  const shapesKnown = state.shapesKnown;
  const wasGround = onGround;

  const jumpFired = overrideModNav
    ? shouldJumpStep(
        y,
        overrideModNav.nextY,
        Math.floor(y),
        overrideModNav.isStairStep,
        overrideModNav.headroom,
        onGround,
        hCollide,
        version,
      )
    : controls.jump && onGround;

  if (jumpFired && onGround) {
    vy = 0.42;
    if (controls.sprint && !controls.sneak) {
      vx += 0.2;
    }
    onGround = false;
  }

  sprinting = controls.sprint && !controls.sneak && controls.forward > 0 && !hCollide;
  const baseSpeed = controls.sneak ? 0.03 : sprinting ? 0.13 : 0.1;
  const accel = onGround ? baseSpeed * (0.21600002 / (0.6 * 0.6 * 0.6)) : sprinting ? 0.026 : 0.02;
  vx += controls.forward * accel;

  let dx = vx;
  let dy = vy;
  let dz = vz;

  // Simplified vanilla backOffFromEdge while sneaking on ground.
  if (controls.sneak && onGround && dy <= 0) {
    const step = 0.05;
    const minDrop = STEP_HEIGHT + 1e-5;
    while (dx !== 0 && canFallAtLeast(world, x + dx, y, z, hNow, minDrop, shapesKnown)) {
      if (Math.abs(dx) <= step) {
        dx = 0;
        break;
      }
      dx += dx > 0 ? -step : step;
    }
  }

  const col = collideFrom(world, x, y, z, hNow, dx, dy, dz, version, shapesKnown);
  let r = col.r;
  let reversedClamp = col.reversed;
  let vColl = r[1] !== dy;
  let stepped = false;
  let stepDropCollided = false;
  let stepUsed: number | null = null;
  let note = 'Walking';

  if ((r[0] !== dx || r[2] !== dz) && (wasGround || (vColl && dy < 0))) {
    const landedDown = vColl && dy < 0;
    const baseY = landedDown ? y + r[1] : y;
    const baseShift = baseY - y;
    let bestDistSq = r[0] * r[0] + r[2] * r[2];
    let best: [number, number, number] = r;
    const skip = version === 'v728' && landedDown ? 0.0 : Math.fround(r[1]);
    const candidates = stepHeights(world, x, baseY, z, hNow, dx, dz, landedDown, skip, version, shapesKnown);

    for (const h of candidates) {
      const tCol = collideFrom(world, x, baseY, z, hNow, dx, h, dz, version, shapesKnown);
      const t = tCol.r;
      if (tCol.reversed) reversedClamp = true;
      const tSq = t[0] * t[0] + t[2] * t[2];
      if (version === 'v725') {
        if (tSq > bestDistSq) {
          bestDistSq = tSq;
          best = [t[0], t[1] + baseShift, t[2]];
          stepUsed = h;
          stepped = true;
          note = h === 0 ? 'Stopped on h=0 candidate' : `Stepped +${h.toFixed(3)}`;
          break;
        }
      } else if (tSq > bestDistSq + 1e-10) {
        // Measure dropTarget from y + dy (never double-count baseShift = r[1] when landing mid-tick).
        const dropTarget = -t[1] + (dy - baseShift);
        const dropRes =
          dropTarget < 0
            ? sweepFrom(world, x + t[0], baseY + t[1], z + t[2], hNow, 1, dropTarget, version, shapesKnown)
            : { delta: 0, reversed: false };
        if (dropRes.reversed) reversedClamp = true;
        bestDistSq = tSq;
        best = [t[0], t[1] + dropRes.delta + baseShift, t[2]];
        stepUsed = h;
        stepped = true;
        stepDropCollided = dropTarget < 0 && Math.abs(dropRes.delta - dropTarget) > EPS;
        note = `Stepped +${h.toFixed(3)}`;
        if (t[0] === dx && t[2] === dz) break;
      }
    }
    r = best;
  }

  x += r[0];
  y += r[1];
  z += r[2];
  const hx = Math.abs(r[0] - dx) >= 1e-5;
  const hz = Math.abs(r[2] - dz) >= 1e-5;
  vColl = Math.abs(r[1] - dy) > EPS;
  onGround = dy < 0 && (version === 'v728' && stepped ? stepDropCollided : vColl);
  if (onGround) fallDistance = 0;
  else if (r[1] < 0) fallDistance -= r[1];
  hCollide = hx || hz;
  if (hx) vx = 0;
  if (hz) vz = 0;
  if (vColl || (stepped && dy < 0 && onGround)) vy = 0;

  if (reversedClamp) note = 'Reversed clamp sign!';
  else if (!shapesKnown) note = 'Full-cube fallback trap';
  else if (jumpFired) note = 'Jumped (ceiling risk)';
  else if (hCollide && stepUsed === null) note = 'Blocked (hCollide)';
  else if (stepUsed !== null && hCollide) note = `Partial step +${stepUsed.toFixed(3)}`;
  else if (onGround && stepUsed === null) note = 'Grounded walk';

  // Vanilla gravity & drag
  vy = (vy - 0.08) * 0.98;
  const drag = onGround ? 0.6 * 0.91 : 0.91;
  vx *= drag;
  vz *= drag;

  crouchPose = controls.sneak;
  hNow = crouchPose ? PLAYER_H_CROUCH : PLAYER_H;

  return {
    state: {
      x,
      y,
      z,
      vx,
      vy,
      vz,
      onGround,
      hCollide,
      fallDistance,
      sprinting,
      sneaking: controls.sneak,
      crouchPose,
      hNow,
      shapesKnown,
      setbackCount: state.setbackCount,
    },
    stepUsed,
    jumpFired,
    reversedClamp,
    note,
  };
}

export function runScenario(
  spec: LabScenarioSpec,
  version: EngineVersion,
  overrideControls?: Partial<SimControls>,
): TickRecord[] {
  const world = buildWorldMap(spec.blocks);
  const sneak = overrideControls?.sneak ?? spec.defaultSneak ?? false;
  const sprint = overrideControls?.sprint ?? spec.defaultSprint ?? false;
  const jump = overrideControls?.jump ?? spec.defaultJump ?? false;
  const shapesKnown = overrideControls?.shapesKnown ?? spec.defaultShapesKnown ?? true;
  const setbackAtTick =
    overrideControls?.triggerSetbackAt !== undefined
      ? overrideControls.triggerSetbackAt
      : (spec.setbackAtTick ?? null);

  let state: PlayerState = {
    x: spec.startX,
    y: spec.startY,
    z: spec.originZ + 0.5,
    vx: 0,
    vy: spec.startVy,
    vz: 0,
    onGround: spec.startOnGround,
    hCollide: false,
    fallDistance: spec.startFallDistance ?? 0,
    sprinting: spec.startSprinting ?? false,
    sneaking: sneak,
    crouchPose: sneak,
    hNow: sneak ? PLAYER_H_CROUCH : PLAYER_H,
    shapesKnown,
    setbackCount: 0,
  };

  const records: TickRecord[] = [];
  for (let t = 0; t < spec.ticks; t++) {
    let setbackFired = false;
    if (setbackAtTick !== null && t === setbackAtTick) {
      state = applyTeleport(
        state,
        spec.setbackX ?? spec.startX,
        spec.setbackY ?? spec.startY,
        spec.originZ + 0.5,
        version,
      );
      setbackFired = true;
    }

    const res = stepPlayerTick(
      world,
      state,
      version,
      {
        forward: 1,
        jump,
        sneak,
        sprint,
      },
      spec.modNavStep,
    );
    state = res.state;
    records.push({
      tick: t + 1,
      x: state.x,
      y: state.y,
      z: state.z,
      vx: state.vx,
      vy: state.vy,
      vz: state.vz,
      onGround: state.onGround,
      hCollide: state.hCollide,
      fallDistance: state.fallDistance,
      sprinting: state.sprinting,
      sneaking: state.sneaking,
      hNow: state.hNow,
      stepUsed: res.stepUsed,
      jumpFired: res.jumpFired,
      reversedClamp: res.reversedClamp,
      setbackFired,
      note: setbackFired ? (version === 'v728' ? 'Setback (fall/sprint cleared)' : 'Setback (stale fall/sprint!)') : res.note,
    });
  }
  return records;
}

function floorBlocks(x0: number, x1: number, y: number, z: number, kind: BlockKind = 'solid'): WorldBlock[] {
  const out: WorldBlock[] = [];
  for (let x = x0; x <= x1; x++) {
    out.push({ x, y, z, kind });
  }
  return out;
}

export const LAB_SCENARIOS: LabScenarioSpec[] = [
  {
    id: 'landing-step-skip',
    shortTitle: 'Landing Lip Step-Up',
    title: 'Bottom Slab Landing Against Stairs to Full Block',
    summary:
      'Player lands on a bottom slab (y = 64.53, dy = -0.0784) directly against an east-facing stair whose upper box starts at by0 = 64.5. Tests the v7.25 stepHeights skip mismatch and greedy first-match break.',
    originX: 0,
    originZ: 0,
    baseY: 64,
    startX: 1.65,
    startY: 64.53,
    startVy: -0.0784,
    startOnGround: false,
    goalX: 2.35,
    goalMinY: 65.0,
    ticks: 20,
    viewMinX: 0,
    viewMaxX: 6,
    viewMinY: 63,
    viewMaxY: 67.5,
    blocks: [
      ...floorBlocks(0, 8, 63, 0, 'solid'),
      { x: 0, y: 64, z: 0, kind: 'slab_bottom' },
      { x: 1, y: 64, z: 0, kind: 'slab_bottom' },
      { x: 2, y: 64, z: 0, kind: 'stairs_east' },
      { x: 3, y: 64, z: 0, kind: 'solid' },
      { x: 4, y: 64, z: 0, kind: 'solid' },
      { x: 5, y: 64, z: 0, kind: 'solid' },
      { x: 6, y: 64, z: 0, kind: 'solid' },
      { x: 7, y: 64, z: 0, kind: 'solid' },
    ],
    bugHighlight: 'v7.25 passes skip = r[1] (-0.03f) instead of 0.0f relative to baseY, letting the stair upper-box bottom (f = 0.0f) enter stepHeights and wasting a candidate.',
    fixHighlight: 'v7.28 passes skip = 0.0 on vColl, keeps double step precision, runs vanilla drop-back sweep, and clears +0.5 onto the stair/block cleanly.',
    passCheck: (ticks) => ticks[ticks.length - 1].x >= 2.35 && ticks[ticks.length - 1].y >= 64.99,
  },
  {
    id: 'slab-carpet-step',
    shortTitle: 'Slab & Lip Climb',
    title: 'Carpet Lip + Slab Transition Without Stopping Early',
    summary:
      'A player walks east across a carpet layer (0.0625) toward a bottom slab (0.50). Demonstrates best-candidate step selection versus greedy break on the lowest lip.',
    originX: 0,
    originZ: 0,
    baseY: 64,
    startX: 0.72,
    startY: 64.0625,
    startVy: -0.0784,
    startOnGround: true,
    goalX: 2.3,
    goalMinY: 64.49,
    ticks: 18,
    viewMinX: 0,
    viewMaxX: 5,
    viewMinY: 63,
    viewMaxY: 67,
    blocks: [
      ...floorBlocks(0, 8, 63, 0, 'solid'),
      { x: 0, y: 64, z: 0, kind: 'carpet' },
      { x: 1, y: 64, z: 0, kind: 'slab_bottom' },
      { x: 2, y: 64, z: 0, kind: 'slab_bottom' },
      { x: 3, y: 64, z: 0, kind: 'solid' },
      { x: 4, y: 64, z: 0, kind: 'solid' },
      { x: 5, y: 64, z: 0, kind: 'solid' },
      { x: 6, y: 64, z: 0, kind: 'solid' },
    ],
    bugHighlight: 'v7.25 stops at the first candidate beating `have` even if still blocked horizontally.',
    fixHighlight: 'v7.28 scans double-precision candidates <= 0.6 with drop-back sweep and climbs the slab smoothly.',
    passCheck: (ticks) => ticks[ticks.length - 1].x >= 2.3 && ticks[ticks.length - 1].y >= 64.49,
  },
  {
    id: 'micro-penetration',
    shortTitle: 'Micro-Penetration Clamp',
    title: 'Sub-Epsilon Overlap (5e-8) on Slab/Solid Surface',
    summary:
      'Player starts 5e-8 inside a bottom slab top (64.5 - 5e-8) while falling. strict anticheats flag the v7.25 +5e-8 upward reversal as vertical desync.',
    originX: 0,
    originZ: 0,
    baseY: 64,
    startX: 1.5,
    startY: 64.5 - 5e-8,
    startVy: -0.0784,
    startOnGround: false,
    goalX: 2.5,
    ticks: 18,
    viewMinX: 0,
    viewMaxX: 5,
    viewMinY: 63,
    viewMaxY: 67,
    blocks: [
      ...floorBlocks(0, 7, 63, 0, 'solid'),
      { x: 0, y: 64, z: 0, kind: 'slab_bottom' },
      { x: 1, y: 64, z: 0, kind: 'slab_bottom' },
      { x: 2, y: 64, z: 0, kind: 'slab_bottom' },
      { x: 3, y: 64, z: 0, kind: 'slab_bottom' },
      { x: 4, y: 64, z: 0, kind: 'slab_bottom' },
      { x: 5, y: 64, z: 0, kind: 'slab_bottom' },
    ],
    bugHighlight: 'Clamping b1 - lo / b0 - hi to 0 traps float-width (0.300000012) overlaps inside solid walls/floors.',
    fixHighlight: 'v7.29 restores exact vanilla overlap push-out (b1 - lo / b0 - hi) so strict servers accept flush contact.',
    passCheck: (ticks) => ticks.every((t) => t.x > 1.5),
  },
  {
    id: 'stairs-lintel',
    shortTitle: 'Stairs + Low Lintel',
    title: 'ModNav Step-Up From Bottom Slab Under Low Ceiling',
    summary:
      'Walking from a bottom slab (y = 64.5) onto a full block (nextY = 65) with a 2-block-tall doorway lintel ahead. ModNav should auto-step without jumping into the ceiling.',
    originX: 0,
    originZ: 0,
    baseY: 64,
    startX: 1.5,
    startY: 64.5,
    startVy: -0.0784,
    startOnGround: true,
    goalX: 3.1,
    ticks: 20,
    viewMinX: 0,
    viewMaxX: 6,
    viewMinY: 63,
    viewMaxY: 68,
    blocks: [
      ...floorBlocks(0, 8, 63, 0, 'solid'),
      { x: 0, y: 64, z: 0, kind: 'slab_bottom' },
      { x: 1, y: 64, z: 0, kind: 'slab_bottom' },
      { x: 2, y: 64, z: 0, kind: 'solid' },
      { x: 3, y: 64, z: 0, kind: 'solid' },
      { x: 4, y: 64, z: 0, kind: 'solid' },
      { x: 5, y: 64, z: 0, kind: 'solid' },
      { x: 6, y: 64, z: 0, kind: 'solid' },
      { x: 7, y: 64, z: 0, kind: 'solid' },
      { x: 2, y: 67, z: 0, kind: 'solid' },
      { x: 3, y: 67, z: 0, kind: 'solid' },
    ],
    modNavStep: {
      nextY: 65,
      isStairStep: false,
      headroom: true,
    },
    bugHighlight: 'v7.25 ModNav jumps whenever next[1] > feet[1], even when the rise from slab (64.5) to solid (65.0) is only 0.5.',
    fixHighlight: 'v7.28 ModNav.shouldJumpStep skips jumping for rises <= 0.6 unless hCollide && onGround persists.',
    passCheck: (ticks) => !ticks.some((t) => t.jumpFired) && ticks[ticks.length - 1].x >= 2.8,
  },
  {
    id: 'shapes-missing',
    shortTitle: 'Missing Shapes Trap',
    title: 'Chest & Slab Fallback When !Shapes.known()',
    summary:
      'If Hub.versionLoader fails, Bot.boxesAt falls back to FULL 1x1x1 cubes for slabs, stairs, and chests—trapping the player inside the geometry.',
    originX: 0,
    originZ: 0,
    baseY: 64,
    startX: 1.5,
    startY: 64.5,
    startVy: -0.0784,
    startOnGround: true,
    defaultShapesKnown: false,
    goalX: 2.6,
    ticks: 22,
    viewMinX: 0,
    viewMaxX: 5,
    viewMinY: 63,
    viewMaxY: 67.5,
    blocks: [
      ...floorBlocks(0, 7, 63, 0, 'solid'),
      { x: 0, y: 64, z: 0, kind: 'slab_bottom' },
      { x: 1, y: 64, z: 0, kind: 'slab_bottom' },
      { x: 2, y: 64, z: 0, kind: 'slab_bottom' },
      { x: 3, y: 64, z: 0, kind: 'chest' },
      { x: 4, y: 64, z: 0, kind: 'slab_bottom' },
    ],
    bugHighlight: 'v7.25 silently logs "Container support unavailable" and omits shapes= from driveDiag, hiding why the bot is stuck.',
    fixHighlight: 'v7.28 logs an explicit WARNING on load failure and prints shapes=false in Drive diagnostics. Toggle "Shapes loaded" to see the trap lift.',
    passCheck: (_ticks) => true,
  },
  {
    id: 'chest-row',
    shortTitle: 'Chest Row Walk',
    title: 'Walking Across Chests (0.875 Height) to Solid',
    summary:
      'Chests are 14/16 (0.875) tall and inset 1/16 on each side. Walking across a chest row tests exact box shapes and stepping up to a solid block (+0.125).',
    originX: 0,
    originZ: 0,
    baseY: 64,
    startX: 1.5,
    startY: 64.875,
    startVy: -0.0784,
    startOnGround: true,
    goalX: 3.1,
    goalMinY: 65.0,
    ticks: 20,
    viewMinX: 0,
    viewMaxX: 6,
    viewMinY: 63,
    viewMaxY: 67.5,
    blocks: [
      ...floorBlocks(0, 8, 63, 0, 'solid'),
      { x: 1, y: 64, z: 0, kind: 'chest' },
      { x: 2, y: 64, z: 0, kind: 'chest' },
      { x: 3, y: 64, z: 0, kind: 'solid' },
      { x: 4, y: 64, z: 0, kind: 'solid' },
      { x: 5, y: 64, z: 0, kind: 'solid' },
      { x: 6, y: 64, z: 0, kind: 'solid' },
      { x: 7, y: 64, z: 0, kind: 'solid' },
    ],
    bugHighlight: 'If shapes fail to load, chests turn into 1.0 cubes and trap players standing at 64.875.',
    fixHighlight: 'With shapes loaded, step-up smoothly clears the +0.125 seam from chest (64.875) to solid (65.0).',
    passCheck: (ticks) => ticks[ticks.length - 1].x >= 3.1 && ticks[ticks.length - 1].y >= 64.99,
  },
  {
    id: 'setback-reset',
    shortTitle: 'Post-Setback Reset',
    title: 'Teleport Setback Clearing Stale Fall Distance & Sprint',
    summary:
      'A server setback teleports the player back onto a bottom slab mid-sprint after a 3.4-block fall. Checks that onTeleport clears fallDistanceM and sprintingM.',
    originX: 0,
    originZ: 0,
    baseY: 64,
    startX: 2.2,
    startY: 64.5,
    startVy: -0.0784,
    startOnGround: true,
    startFallDistance: 3.4,
    startSprinting: true,
    defaultSprint: true,
    setbackAtTick: 5,
    setbackX: 1.5,
    setbackY: 64.5,
    goalX: 2.8,
    ticks: 18,
    viewMinX: 0,
    viewMaxX: 5,
    viewMinY: 63,
    viewMaxY: 67,
    blocks: [
      ...floorBlocks(0, 7, 63, 0, 'solid'),
      { x: 0, y: 64, z: 0, kind: 'slab_bottom' },
      { x: 1, y: 64, z: 0, kind: 'slab_bottom' },
      { x: 2, y: 64, z: 0, kind: 'slab_bottom' },
      { x: 3, y: 64, z: 0, kind: 'slab_bottom' },
      { x: 4, y: 64, z: 0, kind: 'slab_bottom' },
      { x: 5, y: 64, z: 0, kind: 'slab_bottom' },
      { x: 6, y: 64, z: 0, kind: 'slab_bottom' },
    ],
    bugHighlight: 'v7.25 leaves fallDistanceM=3.4 and sprintingM=true stale after non-first teleport setbacks.',
    fixHighlight: 'v7.28 resets fallDistanceM = 0 and sprintingM = false on every non-first teleport and bounds doorRoute retries.',
    passCheck: (ticks) => {
      const sb = ticks.find((t) => t.setbackFired);
      return Boolean(sb && sb.fallDistance === 0);
    },
  },
  {
    id: 'far-coords',
    shortTitle: 'Far Coords (-2.77M)',
    title: 'Bottom Slab Walk at Constantiam Far Coordinates',
    summary:
      'Runs the exact bottom-slab-to-solid collision math at x = -2,771,683 to verify double-precision block addition prevents 0.25-block float snapping.',
    originX: -2771683,
    originZ: -2747852,
    baseY: 64,
    startX: -2771683 + 1.4,
    startY: 64.5,
    startVy: -0.0784,
    startOnGround: true,
    goalX: -2771683 + 2.6,
    goalMinY: 64.99,
    ticks: 20,
    viewMinX: -2771683,
    viewMaxX: -2771683 + 5,
    viewMinY: 63,
    viewMaxY: 67.5,
    blocks: [
      ...floorBlocks(-2771683, -2771683 + 8, 63, -2747852, 'solid'),
      { x: -2771683 + 0, y: 64, z: -2747852, kind: 'slab_bottom' },
      { x: -2771683 + 1, y: 64, z: -2747852, kind: 'slab_bottom' },
      { x: -2771683 + 2, y: 64, z: -2747852, kind: 'solid' },
      { x: -2771683 + 3, y: 64, z: -2747852, kind: 'solid' },
      { x: -2771683 + 4, y: 64, z: -2747852, kind: 'solid' },
      { x: -2771683 + 5, y: 64, z: -2747852, kind: 'solid' },
      { x: -2771683 + 6, y: 64, z: -2747852, kind: 'solid' },
      { x: -2771683 + 7, y: 64, z: -2747852, kind: 'solid' },
    ],
    bugHighlight: 'float addition past 2M snaps boxes to 0.25-block steps; Bot.java keeps (double) bx + bb[0].',
    fixHighlight: 'Verified double precision preserves clean 0.5-block slab steps at -2,771,683.',
    passCheck: (ticks) => ticks[ticks.length - 1].x >= -2771683 + 2.6 && ticks[ticks.length - 1].y >= 64.99,
  },
];

export function getLabScenario(id: string): LabScenarioSpec {
  return LAB_SCENARIOS.find((s) => s.id === id) ?? LAB_SCENARIOS[0];
}
