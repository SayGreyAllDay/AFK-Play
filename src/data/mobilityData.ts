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
  patchedVersion: '7.30',
  patchedVersionCode: 54,
  patchFile: 'mcafk-mobility-fix.patch',
  patchUrl: '/mcafk-mobility-fix.patch',
  prevPatchFile: 'mcafk-play-and-mod-api-v2.patch',
  prevPatchUrl: '/mcafk-play-and-mod-api-v2.patch',
  diffSummary: '11 files changed, 646 insertions(+), 295 deletions(-)',
  javaFilesPatched: 9,
};

export const ROOT_CAUSES: RootCauseItem[] = [
  {
    id: 'action-tick-framing',
    file: 'app/src/main/java/app/afkbot/Bot.java',
    lines: '1580-1698, 1953-2163, 2744-2803',
    symbol: 'useBlock / queueLookAt / modActions / GameHud.onDraw',
    title: 'Out-of-band duplicate POSITION_LOOK packets & stuck menu touch holds',
    severity: 'High',
    affects: 'Opening chests, pressing buttons, mining, attacking, slot clicks',
    problem:
      'useBlock(), startMining(), attack(), and interact() ran on t.execute(...) between ticks and called sendMove(true, true, onGroundM) out-of-band with no client_tick_end, sending illegal duplicate POSITION_LOOK packets at the same coordinates (and overwriting lookYaw/lookPitch). Container, slot, item, and close packets also ran outside the tick frame. Meanwhile GameHud.onDraw() never called clearTouchInputs() when Inv.openId >= 0 or a menu opened.',
    fix:
      'Queue every block/container/entity/mining/item/slot action through modQueue (modActions()) strictly after the tick\'s single move packet and before P_S_TICK_END, replace out-of-band lookAt() with pendingLook processed inside onTick(), clear pendingLook/modQueue/mining state in cleanup(), and release active touch holds on menu open/close edges.',
    beforeCode:
      't.execute(() -> {\n  sendMove(true, true, onGroundM); // duplicate mid-tick move!\n  send(USE_ITEM_ON);\n  send(SWING);\n});',
    afterCode:
      'if (aimOnTick) { lookYaw = ...; pendingLook = true; }\nmodDo(() -> {\n  send(USE_ITEM_ON);\n  send(SWING);\n}); // runs after single move, before TICK_END',
  },
  {
    id: 'play-chunks',
    file: 'app/src/main/java/app/afkbot/Bot.java',
    lines: '71-73, 900-919',
    symbol: 'Config.wantChunks / reloadTerrain',
    title: 'Play-mode chunk batch starvation & temporary render-distance drop',
    severity: 'High',
    affects: 'Play mode floor walking, jumping, all blocks',
    problem:
      'Config.wantChunks() only checked minimap || view3d, ignoring GameState.open. When entering Play mode with 3D Preview and Minimap disabled, the bot stopped acknowledging P_S_CHUNK_BATCH_RECEIVED, leaving MapData.loaded() false and freezing physicsStep(). Worse, reloadTerrain() dropped cfg.viewDistance to 2 for 1.5s, unloading neighbor chunks into FULL placeholder walls.',
    fix:
      'Include GameState.open in Config.wantChunks(), ack P_S_CHUNK_BATCH_RECEIVED(20f) immediately on reloadTerrain(), and keep cfg.viewDistance at Math.max(4, restore - 1) so neighbor chunks stay loaded.',
    beforeCode:
      'boolean wantChunks() { return minimap || view3d; }\ncfg.viewDistance = 2; // unloads nearby chunks for 1500ms',
    afterCode:
      'boolean wantChunks() { return minimap || view3d || GameState.open; }\ncfg.viewDistance = Math.max(4, restore - 1);',
  },
  {
    id: 'door-lockout',
    file: 'app/src/main/java/app/afkbot/Bot.java',
    lines: '2504-2513, 2575-2641',
    symbol: 'onTeleport / finishDoorState / doorUntil',
    title: 'Infinite doorRoute re-plan loop & orphaned Play-mode control lock',
    severity: 'High',
    affects: 'Play-mode GO DOOR & Home Doors & switches',
    problem:
      'A small server setback (< 0.35 blocks on stairs/slabs in front of an iron door) re-triggered startDoorRoute() with no retry budget or hard timeout, trapping doorTraversalActive() == true forever and locking GameHud touch controls until stopping and restarting Play mode.',
    fix:
      'Cap setback re-plans at ++doorRetries <= 2, enforce a hard doorUntil deadline alongside stuck/closed/died/respawn/pause cleanups via finishDoorState(), and atomically disconnect and restore GameHud touch controls ONLY while doorTraversalActive() is true.',
    beforeCode:
      'if (doorRoute && corrDist < 0.35) {\n    if (startDoorRoute(doorBlockX, doorBlockY, doorBlockZ)) return;\n}',
    afterCode:
      'if (doorRoute && corrDist < 0.35 && ++doorRetries <= 2 && System.currentTimeMillis() < doorUntil) {\n    if (startDoorRoute(doorBlockX, doorBlockY, doorBlockZ)) return;\n}\nfinishDoorState("failed", "route blocked");',
  },
  {
    id: 'door-alignment',
    file: 'app/src/main/java/app/afkbot/ModNav.java',
    lines: '313-355',
    symbol: 'step / shouldJumpStep',
    title: 'Over-relaxed iron door alignment & premature doorway jumping',
    severity: 'High',
    affects: 'Iron doors approached via stairs or bottom slabs',
    problem:
      'An open iron door leaves a 0.8125-block gap against a 0.6-wide player (only 0.10625 clearance per side). Relaxed lateral tolerance or jumping unconditionally on a <= 0.6 slab/stair rise jams the player into the door leaf or upper lintel.',
    fix:
      'Require tight perpErr > 0.10 / < 0.15 centering outside the door, drop flat > 0.65 gating, and use shouldJumpStep() so rises <= 0.6 step cleanly unless hCollide && onGround persists.',
    beforeCode:
      'if (perpErr > 0.16 && outside && flat > 0.65) { /* funnel */ }\nboolean needJump = next[1] > feet[1] && headroom;',
    afterCode:
      'if (perpErr > 0.10 && outside) { /* align cleanly to openGapCenter */ }\nboolean needJump = shouldJumpStep(b.y(), next[1], feet[1], isStairStep, headroom, b.onGround(), b.hCollide());',
  },
  {
    id: 'step-skip',
    file: 'app/src/main/java/app/afkbot/Bot.java',
    lines: '3229-3315',
    symbol: 'collideStepWith / stepHeights',
    title: 'Float step-height truncation, wrong skip frame & missing drop-back sweep',
    severity: 'High',
    affects: 'Bottom slabs, stairs, chests, thin carpet/snow lips',
    problem:
      'Passing (float) r[1] instead of 0.0 on vColl kept 0.0 candidates alive, float rounding truncated exact block tops by up to 1e-7, and move() skipped vanilla Entity.collide’s downward drop-back sweep after candidate step-ups.',
    fix:
      'Promote stepHeights to double precision relative to baseY, pass skip = vColl ? 0.0 : r[1], run the downward drop-back sweep on each stepped candidate, and derive onGround from the drop-back collision result.',
    beforeCode:
      'for (float h : stepHeights(..., (float) r[1])) {\n    double[] t = collideFrom(x, baseY, z, dx, h, dz);\n    if (tSq > have) { r = ...; break; }\n}',
    afterCode:
      'for (double h : stepHeights(boxes, px, baseY, pz, hNow, dx, dz, vColl, skip)) {\n    double[] t = collideFrom(boxes, px, baseY, pz, hNow, dx, h, dz);\n    double drop = dropTarget < 0 ? sweepFrom(..., 1, dropTarget) : 0;\n}',
  },
  {
    id: 'sweep-clamp',
    file: 'app/src/main/java/app/afkbot/Bot.java',
    lines: '2650-2720, 3337-3340',
    symbol: 'onTick / sweepFrom',
    title: 'Micro-penetration direction reversal & UI/tick input snapshot desync',
    severity: 'High',
    affects: 'Slabs, stairs, chests, solid blocks',
    problem:
      'Sub-1e-7 penetration in sweepFrom reversed delta sign (creating anticheat rubber-bands), while reading UI-mutated inForward/inJump/inSneak/inSprint multiple times per tick let P_S_PLAYER_INPUT disagree with physicsStep().',
    fix:
      'Clamp sweepFrom gaps toward zero with Math.max(0.0, ...) / Math.min(0.0, ...) and snapshot all input flags atomically once per tick inside synchronized (this).',
    beforeCode:
      'if (d > 0 && b0[axis] >= hi[axis] - 1e-7) d = Math.min(d, b0[axis] - hi[axis]);\nelse if (d < 0 && b1[axis] <= lo[axis] + 1e-7) d = Math.max(d, b1[axis] - lo[axis]);',
    afterCode:
      'tickForward = inForward; tickStrafe = inStrafe; tickJump = inJump; // single atomic snapshot\nif (d > 0 && b0[axis] >= hi[axis] - 1e-7) d = Math.min(d, Math.max(0.0, b0[axis] - hi[axis]));',
  },
  {
    id: 'teleport-reset',
    file: 'app/src/main/java/app/afkbot/Bot.java',
    lines: '2485-2492',
    symbol: 'onTeleport',
    title: 'Stale fallDistanceM & sprintingM after server setbacks',
    severity: 'Medium',
    affects: 'After rubber-bands on slabs, stairs, chests, solid blocks',
    problem:
      'On non-first teleports, onGroundM and hCollideM reset, but fallDistanceM stayed stale (corrupting backOffFromEdge checks) and sprintingM stayed true (desyncing client/server sprint packets until the next tick).',
    fix:
      'Clear fallDistanceM = 0 and sprintingM = false on every non-first teleport so the next tick cleanly emits STOP_SPRINTING if needed.',
    beforeCode:
      'onGroundM = false;\nhCollideM = false;\nminorHCollideM = false;',
    afterCode:
      'onGroundM = false;\nhCollideM = false;\nminorHCollideM = false;\nfallDistanceM = 0;\nsprintingM = false;',
  },
  {
    id: 'shapes-diag',
    file: 'app/src/main/java/app/afkbot/Bot.java',
    lines: '718-724, 3067-3071',
    symbol: 'Shapes.setVersion / driveDiag',
    title: 'Silent FULL-cube fallback when block shapes fail to load',
    severity: 'Diagnostics',
    affects: 'Slabs, stairs, chests, carpets, snow',
    problem:
      'If Hub.versionLoader fails, Bot.boxesAt falls back to 1x1x1 FULL cubes for solid-flagged blocks, trapping players inside bottom slabs and chests with no visible indicator.',
    fix:
      'Log an explicit WARNING when version shapes fail to load or no loader is attached, surface the reason in driveDiag, and log shapes, sneak, crouch, manual, mod, and door state.',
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
    location: 'Bot.java:3325-3330',
    result: 'Uses (double) bx + bb[0] before comparisons, avoiding float 0.25-block snapping past x/z = 2 million.',
  },
  {
    area: 'Player AABB & Hud touch recovery',
    location: 'GameHud.java:171-183, GameActivity.java:124-146',
    result: 'Hud clears touch sticks on ACTION_CANCEL / pause / destroy and restores control cleanly the moment doorTraversalActive() clears.',
  },
  {
    area: 'Input & sprint packet IDs',
    location: 'Bot.java:2707-2720',
    result: 'ENTITY_ACTION IDs (1/2 on proto >= 771, 3/4 earlier) and player_input bit flags match 1.21.2+ / 1.21.6+ specs.',
  },
  {
    area: 'Full Bright module & Play-mode lighting',
    location: 'MainActivity.java:1831, GameRenderer.java:145-152, GameHud.java:702',
    result: 'Persists fullBright in Settings/Bot.Config, toggles live from Modules and Play Pause Menu, and applies full-brightness lighting cleanly in GL shaders and GameLight.',
  },
];

export const LOCAL_VERIFY_COMMANDS = [
  {
    label: 'Check patch applies cleanly on v7.25 (0d4eff8)',
    cmd: 'git apply --check mcafk-mobility-fix.patch',
  },
  {
    label: 'Run unit movement, step & lighting suite (20 tests)',
    cmd: 'desktop/run.sh movement',
  },
  {
    label: 'Run desktop stuck-block & door harness (requires JDK)',
    cmd: 'desktop/run.sh stuck',
  },
  {
    label: 'Run live walk / course / far-coord checks (requires JDK)',
    cmd: 'desktop/run.sh real walk',
  },
];
