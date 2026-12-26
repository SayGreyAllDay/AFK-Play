# AFK Bot

An Android app that keeps your Minecraft: Java Edition account online on a server
you choose, jumps every few seconds so you aren't kicked for idling, and includes
a terrain map, 3D preview, scriptable mods, and an experimental fullscreen Play mode.

## Download

Get **AFKBot.apk** from the [latest release](../../releases/tag/latest) and open it on your phone.

## Features

- **Home**: live status, health, nearest player, uptime, position, anti-AFK counter, mini radar, **Doors & switches nearby** (find and trigger nearby doors/buttons/levers or walk through a doorway), and recent activity
- **Map**: a terrain minimap (top block of every column, height-shaded like a vanilla map) with players (with names), hostile mobs, animals and items on top; drag to pan, pinch/+/- to zoom, double-tap or ⌖ to re-centre, filters, a "Nearby" list, a render distance slider, and Surface or **Layer (Y level)** view to see caves and bases. Only keeps one pixel per block column and redraws at 2 fps while visible.
- **Modules** (inspired by utility clients like Meteor):
  - Anti-AFK: jump / spin / swing / sneak, optional random timing
  - Auto Log: leave on low health or when a non-friend player gets close; optional auto-rejoin
  - Visual Range: alert when a player comes into view
  - Full Bright: see clearly in caves, dark rooms, and at night without torches in Play mode
  - Auto Respawn, Auto Reconnect, Friends list
- **3D view** tab (off by default): real Minecraft block textures (downloaded from Mojang on first use, ~1.2 MB via partial downloads; nothing from Mojang is bundled), left click (mine / hit) and right click (use / place / interact), hotbar; first-person or orbit camera, shaded blocks with ambient occlusion, players with name tags;
  **Drive** mode with joystick, jump, sneak and sprint (vanilla-style physics and collisions); tap a block to select it and
  **open chests/barrels/shulkers**, see their contents and take items; inventory viewer. Uses the GPU only while open.
- **Play (experimental)**: the full game view, built into the app and driven over the bot's own connection: landscape and fullscreen, the game's real block models and textures (downloaded from Mojang on first use, about 3 MB), smooth lighting with day and night, and the game's HUD (hotbar with item icons, hearts, hunger, XP, chat). Touch controls: a floating stick to move (push all the way to sprint or swim), drag to look, tap to use or place, hold to break, plus jump/sneak, inventory and container screens (active touch holds clear automatically when menus open or close), and a pause menu with render distance, FOV, sensitivity, coordinates, **Auto Door**, **Full Bright**, chat, and leave controls. **GO DOOR / STOP DOOR** (and optional Auto Door on tap) uses the same doorway runner as Home's *Doors & switches nearby* card, temporarily locking screen controls until traversal finishes or you tap **STOP DOOR**, with bounded setback retries and timeout recovery. Block, chest, button, mining, entity, item, and container actions are sent inside the vanilla tick frame (after the tick's single move packet and before `client_tick_end`) for strict server compatibility; stepping works cleanly across slabs, stairs, chests, and walls, and bubble columns push the player up or down. Add-ons can move/look/interact, raycast and scan bounded block regions, inspect collision shapes, navigate, react to block updates, and show in-game prompts. The light 3D tab stays as the low-power quick view.
- **Mods**: JavaScript add-ons (sandboxed) installed from examples, a file, pasted code or a link — see [MODS.md](MODS.md)
- **Chat**: read server and player chat; send messages and /commands
- **Naughty or Nice add-on** (switch it on in Modules → Add-ons; it adds a **NoN** tab): player intel while you're AFK, like the PC mod.
  **People**: everyone who joins, leaves, comes near or talks, with your lists (★ Friend, ✔ Nice, ? Look Into, ✖ Naughty), groups (split by group, foldable),
  notes, where and when they were last seen near you, time near you, and what they said. **DMs**: every whisper is a conversation; type and send, it goes
  as `/w name …` for you (the command can be changed), with sending / not-sent marks. **Intel**: coordinates posted in chat, your name mentioned, Naughty and
  Look Into players near you. **Log**: joins, leaves and sightings. Phone alerts for Naughty players joining or coming near, whispers and your name.
  **Import** your lists, groups and notes from the PC mod with a share link (`NN2:…`) or code (`NN1:…`). Kept per server, on the phone only.
  On servers that enforce secure chat it won't send whispers (an unsigned `/w` would get you kicked there); reading still works.
- **Alerts**: phone notifications for kicks, disconnects, deaths, players nearby and safety logouts
- **Several bots at once**: up to 4 bots, each with its own Microsoft (or offline) account and settings, all able to run at the same time,
  each with its own notification. The bar under the title shows every bot with a live status dot; tap one to see its Home, Map, 3D,
  Chat and Play screens. "+ Add bot" adds one (it opens on its Account tab); remove an added bot from its Account tab.
  The same account can't run in two bots at once (the server would kick one).
- **Servers**: Direct connect (type any address), or save servers to a list and tap one to use it. No server is set
  until you choose one; the list is shared by all your bots.
- Microsoft sign-in with a short code at microsoft.com/link (remembers you)
- Supports Minecraft 1.12.2 and 1.20.2 - 26.1 (auto-detects the server version)
- Runs as a foreground service so it keeps going with the screen off

## Build

Current version: **v7.30** (`versionCode 54`).

GitHub Actions runs the movement regression suite and builds the release APK on every push (`.github/workflows/build.yml`).
Locally:
- Tests: `bash desktop/run.sh movement` (Java 17+; runs the 23 movement, door, lighting, and action-framing checks)
- APK: `gradle :app:assembleRelease` with the Android SDK installed

`tools/gen_proto.py` regenerates `Proto.java` (packet IDs per version) from the
[minecraft-data](https://github.com/PrismarineJS/minecraft-data) npm package.

## Credits & licenses

- [Mozilla Rhino](https://github.com/mozilla/rhino): JavaScript engine for script mods, used unmodified ([MPL 2.0](app/src/main/assets/licenses/rhino-MPL-2.0.txt))
- [minecraft-data](https://github.com/PrismarineJS/minecraft-data) by PrismarineJS: protocol, block and item data that `Proto.java` and `assets/proto` are generated from ([MIT](app/src/main/assets/licenses/minecraft-data-MIT.txt))
- Block textures and mob models are downloaded from Mojang on the phone at runtime; none are included in this repository or the app

Minecraft is a trademark of Mojang Synergies AB. This project is not affiliated with or endorsed by Mojang or Microsoft.
