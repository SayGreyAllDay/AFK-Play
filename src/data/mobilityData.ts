export interface RootCauseItem {
  id: string;
  file: string;
  lines: string;
  symbol: string;
  title: string;
  severity: 'High' | 'Medium' | 'Diagnostics';
  affects: string;
  problem: string;
  fix: string;
  beforeCode: string;
  afterCode: string;
}

export const REPO_META = {
  repoUrl: 'https://github.com/SayGreyAllDay/AFK-Bot',
  repoName: 'SayGreyAllDay/AFK-Bot',
  baseCommit: '0d4eff8',
  baseVersion: '7.25',
  baseVersionCode: 49,
  patchedVersion: '7.27',
  patchedVersionCode: 51,
  patchFile: 'mcafk-mobility-fix.patch',
  patchUrl: '/mcafk-mobility-fix.patch',
  prevPatchFile: 'mcafk-play-and-mod-api-v2.patch',
  prevPatchUrl: '/mcafk-play-and-mod-api-v2.patch',
  diffSummary: '6 files changed, 153 insertions(+), 58 deletions(-)',
};

export const ROOT_CAUSES: RootCauseItem[] = [
  {
    id: 'sweep-clamp',
    file: 'app/src/main/java/app/afkbot/Bot.java',
    lines: '3254-3255',
    symbol: 'sweepFrom',
    title: 'Direction-reversing micro-penetration clamp',
    severity: 'High',
    affects: 'Slabs, stairs, chests, solid blocks',
    problem:
      'When a player box sits up to 1e-7 inside a surface (for example 64.5 - 5e-8 on a bottom slab) while falling or walking forward, b1[axis] - lo[axis] is positive (+5e-8) during negative motion, reversing fall or walk direction. Strict anticheats flag this micro-bounce and rubber-band you.',
    fix:
      'Clamp each sweep gap with Math.max(0.0, ...) for positive motion and Math.min(0.0, ...) for negative motion so collision stops at 0 without reversing sign.',
    beforeCode:
      'if (d > 0 && b0[axis] >= hi[axis] - 1e-7) d = Math.min(d, b0[axis] - hi[axis]);\nelse if (d < 0 && b1[axis] <= lo[axis] + 1e-7) d = Math.max(d, b1[axis] - lo[axis]);',
    afterCode:
      'if (d > 0 && b0[axis] >= hi[axis] - 1e-7) d = Math.min(d, Math.max(0.0, b0[axis] - hi[axis]));\nelse if (d < 0 && b1[axis] <= lo[axis] + 1e-7) d = Math.max(d, Math.min(0.0, b1[axis] - lo[axis]));',
  },
  {
    id: 'step-skip',
    file: 'app/src/main/java/app/afkbot/Bot.java',
    lines: '3144-3154, 3199-3200',
    symbol: 'move / stepHeights',
    title: 'Wrong stepHeights skip frame and greedy first-match break',
    severity: 'High',
    affects: 'Slab landing, stairs, thin lips',
    problem:
      'move() passed (float) r[1] (relative to y) as skip, while stepHeights() computes candidates relative to baseY. On a landing tick (r[1] = -0.03f), 0.0f is not skipped, and an adjacent stair upper box (by0 = 64.5) injects f = 0.0f. The loop then breaks on the first candidate that beats `have` by any float epsilon instead of finding the best legal step up to 0.6.',
    fix:
      'Pass skip = vColl ? 0.0f : (float) r[1], enforce f > 0 when vColl is true, require tSq > bestDistSq + 1e-10, and continue scanning candidates <= 0.6 if the move is still horizontally blocked.',
    beforeCode:
      'for (float h : stepHeights(x, baseY, z, dx, dz, vColl, (float) r[1])) {\n    double[] t = collideFrom(x, baseY, z, dx, h, dz);\n    if (t[0] * t[0] + t[2] * t[2] > have) { r = ...; break; }\n}',
    afterCode:
      'float skip = vColl ? 0.0f : (float) r[1];\nfor (float h : stepHeights(x, baseY, z, dx, dz, vColl, skip)) {\n    double tSq = t[0] * t[0] + t[2] * t[2];\n    if (tSq > bestDistSq + 1e-10) { bestDistSq = tSq; best = ...; if (t[0] == dx && t[2] == dz) break; }\n}',
  },
  {
    id: 'teleport-reset',
    file: 'app/src/main/java/app/afkbot/Bot.java',
    lines: '2451-2456',
    symbol: 'onTeleport',
    title: 'Stale fallDistanceM and sprintingM after server setbacks',
    severity: 'Medium',
    affects: 'After rubber-bands on any block',
    problem:
      'On non-first teleports, onGroundM and hCollideM reset, but fallDistanceM stayed stale (corrupting backOffFromEdge checks) and sprintingM stayed true (desyncing client/server sprint state until the next tick).',
    fix:
      'Clear fallDistanceM = 0 and sprintingM = false on every non-first teleport so sendTick cleanly emits STOP_SPRINTING if wasSprint was true.',
    beforeCode:
      'onGroundM = false;\nhCollideM = false;\nminorHCollideM = false;',
    afterCode:
      'onGroundM = false;\nhCollideM = false;\nminorHCollideM = false;\nfallDistanceM = 0;\nsprintingM = false;',
  },
  {
    id: 'modnav-jump',
    file: 'app/src/main/java/app/afkbot/ModNav.java',
    lines: '351-355',
    symbol: 'shouldJumpStep',
    title: 'Unnecessary jump on <= 0.6 slab-to-solid step-up',
    severity: 'Medium',
    affects: 'Slabs, stairs under low lintels',
    problem:
      'Walking from a bottom slab (y = 64.5) onto a full block (nextY = 65) triggered a jump even though the rise is only 0.5 <= 0.6, risking ceiling bonks in doorways and low corridors.',
    fix:
      'Extract pure static helper ModNav.shouldJumpStep() to skip jumping when rise <= 0.6 unless hCollide && onGround persists.',
    beforeCode:
      'boolean needJump = next[1] > feet[1] && headroom && (isStairStep ? b.hCollide() && b.onGround() : (b.onGround() || b.hCollide()));',
    afterCode:
      'boolean needJump = shouldJumpStep(b.y(), next[1], feet[1], isStairStep, headroom, b.onGround(), b.hCollide());',
  },
  {
    id: 'shapes-diag',
    file: 'app/src/main/java/app/afkbot/Bot.java',
    lines: '684-689, 3005-3013',
    symbol: 'Shapes.setVersion / driveDiag',
    title: 'Silent FULL-cube fallback when block shapes fail to load',
    severity: 'Diagnostics',
    affects: 'Slabs, stairs, chests, carpets, snow',
    problem:
      'If Hub.versionLoader fails or is missing, Bot.boxesAt falls back to 1x1x1 FULL cubes for solid-flagged blocks, trapping players inside bottom slabs and chests. Previously this only logged "Container support unavailable" and omitted shapes/sneak/mod state from Drive logs.',
    fix:
      'Log an explicit WARNING when version shapes fail to load or no loader is attached, surface the reason in driveDiag, and append shapes, sneak, crouch, manual, mod, and door flags.',
    beforeCode:
      'Hub.log("Container support unavailable: " + e.getMessage());\n// Drive log omitted shapes/sneak/crouch/manual/mod/door',
    afterCode:
      'Hub.log("WARNING: Block collision shapes failed to load (...) - slabs, stairs and chests will behave as full blocks");\n// Drive log includes shapes=%b sneak=%b crouch=%b manual=%b mod=%b door=%b',
  },
];

export const VERIFIED_OK_CHECKS = [
  {
    area: 'Protocol JSON shapes (764-775)',
    location: 'app/src/main/assets/proto/*.json',
    result: 'All 12 protocol files checked: 0 state mismatches, 0 missing collision shapes for slabs, stairs, chests, dirt path, farmland, carpet, snow, fences.',
  },
  {
    area: 'Far-coordinate precision',
    location: 'Bot.java:3245-3247',
    result: 'Uses (double) bx + bb[0] before comparisons, avoiding float 0.25-block snapping past x/z = 2 million.',
  },
  {
    area: 'Player AABB dimensions',
    location: 'Bot.java:2698',
    result: 'W = 0.6f / 2.0f, H = 1.8f, H_CROUCH = 1.5f, STEP = 0.6f match vanilla float-derived values.',
  },
  {
    area: 'Input & sprint packet IDs',
    location: 'Bot.java:2658, 3213-3224',
    result: 'ENTITY_ACTION IDs (1/2 on proto >= 771, 3/4 earlier) and player_input bit flags match 1.21.2+ / 1.21.6+ specs.',
  },
];

export const LOCAL_VERIFY_COMMANDS = [
  {
    label: 'Check patch applies cleanly on v7.25 (0d4eff8)',
    cmd: 'git apply --check mcafk-mobility-fix.patch',
  },
  {
    label: 'Apply patch to repository',
    cmd: 'git apply mcafk-mobility-fix.patch',
  },
  {
    label: 'Run desktop movement & stuck harness (requires JDK)',
    cmd: 'desktop/run.sh stuck',
  },
  {
    label: 'Run live walk / course / far-coord checks (requires JDK)',
    cmd: 'desktop/run.sh real walk',
  },
];
