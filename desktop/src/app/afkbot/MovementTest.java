package app.afkbot;

import java.lang.reflect.Field;
import java.util.ArrayList;

public final class MovementTest {
    private static int passed;

    private static void check(String name, boolean ok) {
        System.out.println((ok ? "PASS " : "FAIL ") + name);
        if (ok) passed++;
    }

    public static void main(String[] args) throws Exception {
        double up = 0;
        for (int i = 0; i < 20; i++) up = Bot.bubbleColumnPush(up, false);
        check("bubble columns accelerate the player upward", up > 0.5 && up <= 0.7);
        double surfaceUp = 0;
        for (int i = 0; i < 20; i++) surfaceUp = Bot.bubbleColumnPush(surfaceUp, false, true);
        check("bubble column tops launch upward past submerged cap", surfaceUp > 0.7 && surfaceUp <= 1.8);

        double down = 0;
        for (int i = 0; i < 20; i++) down = Bot.bubbleColumnPush(down, true);
        check("magma bubble columns push down with a vanilla-style cap", down == -0.3);

        check("vanilla water acceleration stays 0.02 while sprinting",
                Bot.movementAcceleration(true, false, true, 0.13, 0.6) == 0.02
                        && Bot.movementAcceleration(true, false, false, 0.1, 0.6) == 0.02);
        check("vanilla 1.13+ water gravity uses -0.005 (0 while sprinting) and -0.02 for legacy",
                Math.abs(Bot.waterGravity(false, true, 0.0, 774) - (-0.005)) < 1e-12
                        && Math.abs(Bot.waterGravity(true, true, 0.0, 774)) < 1e-12
                        && Math.abs(Bot.waterGravity(false, true, 0.0, 340) - (-0.02)) < 1e-12);
        check("normal ground acceleration is unchanged",
                Math.abs(Bot.movementAcceleration(false, true, false, 0.1, 0.6)
                        - 0.1 * (0.21600002 / (0.6 * 0.6 * 0.6))) < 1e-12);

        float[] button = {0.3125f, 0.375f, 0.875f, 0.6875f, 0.625f, 1};
        float[] target = GameRay.touchBox(button);
        check("small button/lever hitboxes expand to a usable touch target",
                target[3] - target[0] >= 0.5f && target[4] - target[1] >= 0.5f
                        && target[0] >= 0 && target[1] >= 0 && target[2] >= 0
                        && target[3] <= 1 && target[4] <= 1 && target[5] <= 1);
        check("expanded hitboxes do not mutate the rendered outline", button[0] == 0.3125f && button[2] == 0.875f);

        ModNav doorNav = new ModNav();
        Field path = ModNav.class.getDeclaredField("path");
        path.setAccessible(true);
        ArrayList<int[]> route = new ArrayList<int[]>();
        route.add(new int[]{1, 0, 0});
        path.set(doorNav, route);
        Bot.beginDoorRoute(doorNav);
        check("door route starts driving after planning", doorNav.moving() && doorNav.sprint && !doorNav.careful);

        ModEngine.host = new TestHost();
        ModEngine.Mod m = new ModEngine.Mod("movement-api-test",
                "// @name Movement API test\n" +
                        "mod.on('prompt', function(e) { mod.storage.set('choice', e.id === 'go'); });\n" +
                        "mod.on('blockUpdate', function(e) { mod.storage.set('blockUpdates', e.blocks.length); });\n" +
                        "mod.prompt({title:'door', text:'Traverse?', buttons:[{id:'go', label:'Go'}]});\n" +
                        "bot.move(1, 0, false, true, false);\n" +
                        "var target = world.raycast();\n" +
                        "var scanned = world.scan([0,0,0], [1,1,1]);\n" +
                        "var scanRejected = false;\n" +
                        "try { world.scan([0,0,0], [20,20,20]); } catch (e) { scanRejected = true; }\n" +
                        "var navPath = nav.path();\n" +
                        "var collision = world.collision(0, 0, 0);\n" +
                        "var outline = world.outline(0, 0, 0);\n" +
                        "var caps = mod.capabilities();\n" +
                        "var apiOk = mod.apiVersion === 2 && caps.indexOf('raycastFrom') >= 0 && caps.indexOf('uiClick') >= 0;\n" +
                        "var vel = bot.velocity();\n" +
                        "var doorInfo = world.findBlocks(['iron_door'], 4, 4);\n" +
                        "var edgeRay = world.raycastFrom(0, 1, 0, 0, 0, 1, 4.5);\n" +
                        "mod.storage.set('v2Ok', apiOk && vel.y === 0 && Array.isArray(doorInfo) && (edgeRay === null || Array.isArray(edgeRay)));\n" +
                        "mod.storage.set('scanBounded', scanned.blocks.length === 0 && scanned.scanned === 8 && !scanned.truncated && scanRejected);\n" +
                        "mod.storage.set('pathArray', Array.isArray(navPath));\n" +
                        "mod.storage.set('collisionArray', Array.isArray(collision));\n" +
                        "mod.storage.set('outlineArray', Array.isArray(outline));\n");
        ModEngine.start(m, null);
        for (int i = 0; i < 100 && (m.prompt == null || !m.running); i++) Thread.sleep(10);
        check("mod API supports prompts, direct movement, and raycast calls",
                m.running && m.prompt != null && m.prompt.optString("title").equals("door")
                        && m.prompt.optJSONArray("buttons").length() == 1
                        && m.storage.optBoolean("collisionArray") && m.storage.optBoolean("outlineArray")
                        && m.storage.optBoolean("scanBounded") && m.storage.optBoolean("pathArray")
                        && m.storage.optBoolean("v2Ok"));
        ModEngine.emit("blockUpdate", new org.json.JSONObject().put("blocks",
                new org.json.JSONArray().put(new org.json.JSONObject().put("x", 1).put("y", 2).put("z", 3))));
        ModEngine.flush();
        check("mods receive batched server block updates", m.storage.optInt("blockUpdates") == 1);
        ModEngine.prompt(m, "go");
        for (int i = 0; i < 100 && !m.storage.optBoolean("choice"); i++) Thread.sleep(10);
        check("prompt selections dispatch a mod event", m.storage.optBoolean("choice"));
        ModEngine.stop(m);
        ModEngine.flush();
        ModEngine.host = null;

        check("door goal sign walks away from offset side and forward along look yaw at threshold",
                Bot.doorGoalSign(true, 1.0, 0f) == -1
                        && Bot.doorGoalSign(true, -1.0, 0f) == 1
                        && Bot.doorGoalSign(true, 0.0, 0f) == 1
                        && Bot.doorGoalSign(true, 0.0, 180f) == -1
                        && Bot.doorGoalSign(false, 0.0, -90f) == 1
                        && Bot.doorGoalSign(false, 0.0, 90f) == -1);

        Bot cancelBot = new Bot(null, null);
        Field goalXField = Bot.class.getDeclaredField("goalX");
        goalXField.setAccessible(true);
        Field doorGoalActiveField = Bot.class.getDeclaredField("doorGoalActive");
        doorGoalActiveField.setAccessible(true);
        goalXField.setDouble(cancelBot, 42.5);
        doorGoalActiveField.setBoolean(cancelBot, true);
        cancelBot.cancelDoorTraversal();
        check("cancelDoorTraversal clears direct walkTo door fallback immediately",
                Double.isNaN(goalXField.getDouble(cancelBot))
                        && !doorGoalActiveField.getBoolean(cancelBot)
                        && !cancelBot.doorTraversalActive());

        check("ModNav skips jumping for <=0.6 slab/stair step-up unless blocked",
                !ModNav.shouldJumpStep(64.5, 65, 64, false, true, true, false)
                        && ModNav.shouldJumpStep(64.5, 65, 64, false, true, true, true)
                        && ModNav.shouldJumpStep(64.0, 65, 64, false, true, true, false)
                        && !ModNav.shouldJumpStep(64.5, 65, 64, false, false, true, true));

        Bot.Config playCfg = new Bot.Config();
        playCfg.minimap = false;
        playCfg.view3d = false;
        boolean prevOpen = GameState.open;
        GameState.open = false;
        boolean chunksClosed = playCfg.wantChunks();
        GameState.open = true;
        boolean chunksOpen = playCfg.wantChunks();
        GameState.open = prevOpen;
        check("Play mode requests chunk batches even when minimap and 3D preview are off",
                !chunksClosed && chunksOpen);

        Bot.BoxLookup slabAndStair = new Bot.BoxLookup() {
            @Override
            public float[][] at(int bx, int by, int bz) {
                if (by == 63) return new float[][]{{0, 0, 0, 1, 1, 1}};
                if (by == 64 && bx == 2 && bz == 1) return new float[][]{{0, 0, 0, 1, 0.5f, 1}}; // bottom slab
                if (by == 64 && bx == 3 && bz == 1) return new float[][]{{0, 0, 0, 1, 0.5f, 1}, {0.5f, 0.5f, 0, 1, 1, 1}}; // stairs
                if (by == 64 && bx == 5 && bz == 1) return new float[][]{{0.0625f, 0, 0.0625f, 0.9375f, 0.875f, 0.9375f}}; // chest
                return Shapes.NONE;
            }
        };
        double[] slabStep = Bot.collideStepWith(slabAndStair, 1.5, 64.0, 1.5, 1.8f, true, 0.3, -0.0784, 0.0);
        check("Bot steps cleanly onto a bottom slab (0.5) and stays grounded",
                Math.abs(slabStep[0] - 0.3) < 1e-6 && Math.abs(slabStep[1] - 0.5) < 1e-6 && slabStep[4] == 1.0);

        double[] dropOff = Bot.collideStepWith(slabAndStair, 1.5, 64.0, 1.5, 1.8f, true, 0.3, -0.0784, 0.0);
        double[] onTopStair = Bot.collideStepWith(slabAndStair, 3.0, 64.5, 1.5, 1.8f, true, 0.3, -0.0784, 0.0);
        check("Bot steps from bottom half of stair (64.5) onto upper half (65.0) cleanly",
                Math.abs(dropOff[1] - 0.5) < 1e-6
                        && Math.abs(onTopStair[0] - 0.3) < 1e-6
                        && Math.abs(onTopStair[1] - 0.5) < 1e-6
                        && onTopStair[4] == 1.0);

        double[] pitDrop = Bot.collideStepWith(new Bot.BoxLookup() {
            @Override
            public float[][] at(int bx, int by, int bz) {
                if (bx == 1 && by == 63 && bz == 1) return new float[][]{{0, 0, 0, 1, 1, 1}};
                if (bx == 2 && by == 64 && bz == 1) return new float[][]{{0, 0, 0, 0.25f, 0.5f, 1}};
                return Shapes.NONE;
            }
        }, 1.65, 64.0, 1.5, 1.8f, true, 1.0, -0.0784, 0.0);
        check("Vanilla drop-back sweep drops player into air past thin lip instead of hovering grounded",
                pitDrop[4] == 0.0 && Math.abs(pitDrop[1] - (-0.0784)) < 1e-6);

        double[] midTickDrop = Bot.collideStepWith(new Bot.BoxLookup() {
            @Override
            public float[][] at(int bx, int by, int bz) {
                if (bx == 1 && by == 63 && bz == 1) return new float[][]{{0, 0, 0, 1, 0.9375f, 1}}; // dirt path
                if (bx == 2 && by == 63 && bz == 1) return new float[][]{{0, 0, 0, 0.25f, 1, 1}}; // thin lip 0.0625 above path
                return Shapes.NONE;
            }
        }, 1.65, 64.0, 1.5, 1.8f, false, 1.0, -0.0784, 0.0);
        check("Mid-tick landing step-up never double-counts downward gravity",
                midTickDrop[4] == 0.0 && Math.abs(midTickDrop[1] - (-0.0784)) < 1e-9);

        double[] wallPush = Bot.collideStepWith(new Bot.BoxLookup() {
            @Override
            public float[][] at(int bx, int by, int bz) {
                if (bx == 2 && (by == 64 || by == 65) && bz == 1) return new float[][]{{0, 0, 0, 1, 1, 1}};
                return Shapes.NONE;
            }
        }, 1.7, 64.0, 1.5, 1.8f, true, 0.1, -0.0784, 0.0);
        check("Vanilla sweepFrom pushes out 1.2e-8 float overlap against solid walls instead of trapping",
                wallPush[0] < -1e-8 && Math.abs(wallPush[0] - (2.0 - (1.7 + (0.6f / 2.0f)))) < 1e-12);

        float[] darkLight = new float[3];
        float[] fullLight = new float[3];
        GameLight.color(0, 0, 0f, false, darkLight);
        GameLight.color(0, 0, 0f, true, fullLight);
        check("GameLight.color returns ambient dark (~0.04) normally and (1,1,1) when Full Bright is enabled",
                darkLight[0] < 0.1f && fullLight[0] == 1f && fullLight[1] == 1f && fullLight[2] == 1f);

        Bot lookBot = new Bot(null, null);
        Field pendingLookField = Bot.class.getDeclaredField("pendingLook");
        pendingLookField.setAccessible(true);
        Field doorWaitingField = Bot.class.getDeclaredField("doorWaiting");
        doorWaitingField.setAccessible(true);
        java.lang.reflect.Method queueLookAt = Bot.class.getDeclaredMethod("queueLookAt", double.class, double.class, double.class);
        queueLookAt.setAccessible(true);
        boolean prevOpenLook = GameState.open;
        GameState.open = true;
        lookBot.manual = true;
        doorWaitingField.setBoolean(lookBot, false);
        pendingLookField.setBoolean(lookBot, false);
        queueLookAt.invoke(lookBot, 5.0, 1.62, 5.0);
        boolean skippedInPlay = !pendingLookField.getBoolean(lookBot);
        doorWaitingField.setBoolean(lookBot, true);
        queueLookAt.invoke(lookBot, 5.0, 1.62, 5.0);
        boolean queuedForDoor = pendingLookField.getBoolean(lookBot);
        pendingLookField.setBoolean(lookBot, false);
        doorWaitingField.setBoolean(lookBot, false);
        GameState.open = false;
        queueLookAt.invoke(lookBot, 5.0, 1.62, 5.0);
        boolean queuedOutsidePlay = pendingLookField.getBoolean(lookBot);
        GameState.open = prevOpenLook;
        check("queueLookAt defers look updates to onTick without overriding Play-mode manual aim",
                skippedInPlay && queuedForDoor && queuedOutsidePlay);

        int total = 23;
        System.out.println("DONE: " + passed + " passed, " + (total - passed) + " failed");
        if (passed != total) System.exit(1);
        System.exit(0);
    }

    private static final class TestHost implements ModEngine.Host {
        public String name() { return "test"; }
        public String server() { return "test"; }
        public boolean online() { return false; }
        public double[] pos() { return new double[]{0, 0, 0, 0}; }
        public float health() { return 20; }
        public java.util.List<World.Dot> entities() { return java.util.Collections.emptyList(); }
        public void chat(String text) {}
        public void jump() {}
        public void disconnect(String reason) {}
        public void log(String modName, String msg) {}
        public void alert(String title, String text) {}
        public void saveStorage(String modId, String json) {}
    }
}
