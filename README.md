# Crary Bear: After Dark

A playable 3D arcade street-brawler vertical slice built from the original Crary Bear character and prop assets. Choose from seven fighters and five maps, then play solo or as a two-player local crew through nine waves, three encounters, and The Collector's final boss fight.

## Credits

**Original game concept and ideation:** Alice Cheung Hui Kiu — [alicecheung928@msn.com](mailto:alicecheung928@msn.com).

**Gameplay inspiration:** Hong Kong’s *Little Fighter 2*, especially its character-specific directional special commands and local co-op combat.

**Maltese (Line Dog / Line Puppy, 線條小狗):** character by [Moonlab Studio](https://store.line.me/stickershop/author/173491/en). The game includes a locally built procedural 3D interpretation and SVG portrait, with head, body, ear, limb and face proportions measured off the supplied vinyl-figure photograph; the character credit also appears in crew selection.

**Golden Retriever:** Maltese’s partner from Moonlab Studio’s *Couple Doggy* series. The game’s smooth golden model, drooping ears and slim red collar follow the supplied vinyl-figure reference. Both puppies have creator credits in crew selection, and either player can pick either character.

## Play

```sh
./serve.sh
```

Open **http://localhost:8080** in an up-to-date WebGL browser with import-map support (current Chrome, Edge, Firefox or Safari). No build step or package installation is needed. Three.js, character models, portraits and environment props are served with the game. Optional Google Fonts load asynchronously and use system-font fallbacks when unavailable; third-party CDN access is not required to play.

Choose each player's fighter, **Map / Destination**, and difficulty, then start the run. Use **Performance** visuals on integrated GPUs or lower-powered devices; touch devices default to that preset.

If startup fails, the loading banner gives a retry action and identifies unsupported browsers, script-loading failures or graphics initialization errors. When updating an existing browser tab, use **Ctrl+Shift+R** to refresh cached files. Open the hosted URL or use the local server above; opening `index.html` directly as a `file://` URL cannot load the game modules.

### Maps

- **After Dark · Night Market:** the original neon district, from the night market through the elevated railway to The Collector's last block. Select **Hit the Streets** to start.
- **Hong Kong International Airport:** a stylized Chek Lap Kok Terminal 1 with curved roof ribs, glass curtain walls, bilingual wayfinding, parked aircraft, a jet bridge, a control tower and island silhouettes. Fight through **Terminal 1 → Departure Gates → Final Boarding**. Smash luggage for health, and defeat The Collector at the final gate. Select **Enter the Terminal** to start.
- **Hong Kong MTR Station:** Mong Kok-inspired red tilework, a silver train, platform screen doors, tactile paving, ticket machines and bilingual line signs. Fight through **Concourse → Platform → Last Train**. Select **Enter the Station** to start.
- **Sacred Heart Canossian College:** a stylized Pok Fu Lam hillside campus with cream classroom blocks, red trim, planted courtyards and basketball hoops. Fight through **Courtyard → Reading Corner → College Hall**, with bookshelves and hall curtains appearing as the encounters change. Select **Enter the Campus** to start.
- **Ocean Park:** a seaside promenade with an aquarium shell, mountain silhouettes, a coaster track, moving cable cars and colorful ticket booths. Fight through **Waterfront → Aquarium → Summit**. Select **Enter the Park** to start.

Changing maps previews the environment in crew select. All five maps support solo, local co-op, all difficulties and both visual presets. Retry keeps your chosen map; return to crew select to switch destinations. The airport and new Hong Kong environments are generated locally and need no additional asset downloads. Reduced-motion preferences also stop the Ocean Park cable cars.

## Controls

| Action | Player 1 | Player 2 | Standard controller |
| --- | --- | --- | --- |
| Move | WASD | Arrow keys | Left stick / D-pad |
| Light attack | F | J | X / west face button |
| Heavy attack | G | K | Y / north face button |
| Hold guard / begin a command | E | U | LB |
| Dodge | Space | Right Shift | A / south face button or LT |
| Special | H | L | B / east face button or RT |
| Revive nearby partner | Hold R | Hold Enter | Hold RB |
| Pause / resume | Escape | Escape | Start |

Controllers occupy P1 and P2 slots in browser connection order. A single controller controls P1 and can be combined with P2's keyboard controls. On-screen touch controls operate P1. Co-op is **local/shared-screen**, with no network lobby.

### Secret techniques — 28 character-specific combos

Every fighter has four LF2-inspired commands. **Tap Guard → direction → Light or Heavy**, in that order, within **1.15 seconds**, leaving no more than **0.65 seconds** between steps. Forward and Back are relative to the direction you faced when pressing Guard; Up and Down are the depth-lane controls. Enter a fresh direction after Guard; return a held stick to neutral first. Guard may stay held through the sequence. The same sequences work with keyboard, controller and touch buttons.

| Fighter | Guard → Forward → Light | Guard → Up → Light | Guard → Down → Heavy | Guard → Back → Heavy |
| --- | --- | --- | --- | --- |
| **Andy** | **Paw Wave** · 20 energy — golden lane projectile | **Rising Bear** · 25 — paw uppercut launcher | **Honey Cyclone** · 35 — three radial paw sweeps | **Honey Guard** · 30 — 12 HP + personal shield |
| **Angus** | **Iron Shoulder** · 25 — armored, guard-breaking charge | **Freight Uppercut** · 30 — heavy guard-breaking launcher | **Seismic Stomp** · 45 — wide ground impact, guard break and slow | **Iron Wall** · 25 — negate one hit and retaliate |
| **小女子** | **Ribbon Dart** · 20 — pierce three targets | **Sky Ribbon** · 25 — aerial rising kick | **Petal Tempest** · 35 — four-hit rushing kick sequence | **Afterimage Step** · 25 — evasive backstep + temporary speed boost |
| **Gary** | **Neon Burst** · 25 — three rapid lane shots | **Skyhook** · 25 — fast launcher | **Alley Ricochet** · 35 — chain a shot through three nearby foes | **Ace Counter** · 30 — timed parry and powerful cross |
| **Quokka** | **Smile Pulse** · 20 — slowing projectile | **Joey Hop** · 25 — springy two-paw launcher | **Pouch Quake** · 35 — belly bounce, crowd push and slow | **Still Smiling** · 40 — 24 HP + shields for nearby crew |
| **Maltese** | **Love Letter** · 20 — heart bolt; heal 8 HP on hit | **Puppy Pounce** · 25 — leaping paw strike | **Zoomie Spiral** · 35 — four fast radial spins | **Warm Cuddle** · 35 — 18 HP + light shields for nearby crew |
| **Golden Retriever** | **Fetch!** · 25 — returning bone, one hit each way | **Golden Bound** · 25 — forward two-paw launcher | **Tailwind Sweep** · 30 — wide tail sweep, knockback and slow | **Pack Promise** · 35 — strong, temporary shields for nearby crew |

**Example:** with Andy facing right, P1 presses **E → D → F** for Paw Wave; P2 presses **U → Right → J**. Facing left, replace Right with Left (**E → A → F** for P1). On a standard controller, use **LB → Forward → X**.

- Techniques spend personal energy and have individual cooldowns; the full-meter one-button special and Crew Sync remain available. Landing normal hits and passive regeneration refill energy. Techniques do not refund their own energy on hit.
- The HUD’s four arrows correspond to the table columns: each shows its energy cost when idle and seconds remaining during cooldown. Ready moves light up. Input progress and the executed move’s name appear underneath.
- Choose **Move List** in crew selection, or **Pause → Controls → Reveal the Secret Techniques**, for descriptions, key sequences, costs and cooldowns. All moves work immediately; successfully using one records its discovery locally. No unlock grind is required.
- Guarding reduces frontal damage by 75% and slows movement. Counter techniques negate one hit during a short active window. Shields absorb damage and expire; healing and crew shields affect only standing allies in range, so normal revives still matter.
- Launchers lift ordinary enemies for follow-ups; bosses stay planted. Ground quakes pass under airborne targets. Projectiles respect lanes, with Ribbon Dart piercing, Alley Ricochet chaining across nearby lanes, and Fetch returning to its owner.
- Each player has independent command history, energy, cooldowns and effects. Ordered input edges survive fast taps and hit-stop. Pause, focus loss, dodging, damaging interruptions and wave transitions clear pending commands.

### Combat

- Chain three light attacks for a knockback finisher; a short input buffer makes follow-up attacks forgiving.
- Heavy attacks and finishers break brute guards. Position yourself in the same depth lane as your target.
- Red ground rings lock in an enemy's attack area before the hit. Dodge or move out of them.
- Hits charge personal special energy. Alternate successful hits with your teammate to fill **Crew Sync**; at full sync, a special becomes a larger team blast when both players are standing.
- A downed partner has a 25-second revive window. Stay within reach and hold revive for two seconds. Wave clears bring both fighters back with partial health.
- Smash crates (or airport luggage) for health pickups. There is no friendly fire.
- Clear three waves per block. The final wave features The Collector, who becomes faster and more aggressive below half health.
- A run ends when both players are down, or when the final wave is cleared. Retry starts a completely fresh run. Best score is saved locally when browser storage is available.

## Presentation and accessibility

Neon storefronts, wet-look asphalt, rain, changing encounter scenery, bloom, hit-stop, camera shake, impact particles, damage numbers, a shared-camera framing system, synthesized sound effects and a procedural backing beat. The high preset uses bloom and dynamic shadows; performance mode reduces rain and disables those effects. Reduced-motion preferences disable camera shake and falling rain. Pause is automatic on focus loss or controller disconnection.

Andy, Angus, 小女子 and Gary load refined character meshes with runtime skeletal rigs and GPU skinning. Each has fitted shoulder, elbow, wrist, hip, knee, ankle, chest and head joints. They fall back to the original painted model, then to a procedural animated character if needed. Rigged geometry is cached per source asset, while each co-op player owns an independent skeleton. Quokka, Maltese and Golden Retriever each use their own continuous, smoothly sculpted procedural skin with articulated paws, feet, head, ears and tail. Each shape is built once and cached locally, with an independent skeleton for each player and no GLB downloads. The Maltese sculpt runs on a denser grid and re-derives its vertex normals from the distance field's own gradient, so the broad curves hold a continuous highlight instead of the faint stair-step marching cubes leaves behind; a bounding-norm early exit keeps that denser grid cheaper to build than the old coarse one.

### Character motion and materials

- **Andy:** bouncy waddle, broad paw swings and paw-first strikes.
- **Angus:** slower, planted boxer stride, guarded arms and heavier punches.
- **小女子:** fast footwork, tighter guard and a snapping heavy kick.
- **Gary:** relaxed shoulder counter-rotation and alternating jab/cross reaches.
- **Quokka:** rebuilt from the supplied plush-doll photo, with full cheeks, recessed safety eyes, carved ear bowls, a shaped black nose, a small pink tongue, forward-held dark paws and a sewn belly pouch. A continuous sculpt, a directional fabric undercoat and approximately 135,000 individually groomed, skinned fur fibres give it a soft fawn/brown finish. Performance mode uses one third of the fibres. Breathing, blinks, head turns, springy foot-anchored steps, alternating paw strikes, double-paw shoves, a spinning special, dodge and hit/downed poses all use a dedicated 14-joint rig. Both players can use independent Quokkas. **190 HP · 5.6 speed · 0.95 power**.
- **Maltese:** modelled from the Line Dog vinyl figure and measured against it. The head is 53% of the figure's height and wider than it is tall; two symmetric ear flaps hinge at the upper flanks and droop out to the eye line; the chest and haunches are a squat barrel over four short paws and a stub tail. The face carries the character's signature marks at the reference's own proportions — small round dot eyes a third of the head apart, a rounded bean nose, and one continuous stroke that dips into two lobes either side of a centre peak with both tips curling up. No ink outline: a matte white vinyl material with a weak clearcoat and field-gradient surface normals gives the toy finish instead. The ears look uneven in the photograph only because the head is tilted, so the sculpt stays symmetric and the animation carries that head roll. Short legs read as a waddle, so the gait lives in a two-beat body bob, a one-beat rock and a little yaw; strikes wind up, drive through and settle rather than swinging on one sine; the ears and tail are damped springs that trail the skull's own angular velocity and overshoot when it stops; the head squashes on footfalls and impacts, and the eyes blink on a loose beat. Alternating paw strikes, a double-paw heavy attack and the **Puppy Love** spinning special; a three-quarter fighting stance keeps the face readable. **115 HP · 7.2 speed · 1.0 power**. Either or both players can pick Maltese.
- **Golden Retriever:** a buttery-gold seated puppy with a large rounded head, floppy ears, four paws, folded haunches, an animated tail and a fitted red collar. A denser sculpt and softly reflective satin material give the vinyl-figure finish. Trot into battle, swipe with the front paws, and unleash **Golden Heart**. **150 HP · 6.0 speed · 1.1 power**. Play the couple together, solo as Retriever, or as two Retrievers; all maps, revives and Crew Sync work with the new fighter.

Movement phase follows actual travel distance and blends back into breathing idles. Knees bend on the swing phase, ankles compensate foot angle, and ground anchoring reduces floating. Attacks use two-bone arm reaches fitted to the source guard poses; dodge, special, hit-reaction and downed poses also articulate the limbs.

Matte fur/skin materials, a soft cool/warm shopfront environment fill, the street's real neon lights, and soft contact shadows help the characters read naturally against the asphalt. Contact shadows and skeletal animation also work in Performance mode. This remains a playable vertical slice for further production.

### Refined model assets

`models/*_refined.glb` are generated from the original painted files by `tools/refine_models.py`:

- Welded-position, area-weighted normals fix shading discontinuities at UV seams without merging the UV charts.
- Gentle, shrink-resistant surface smoothing removes mesh noise. Movement is capped at **0.15% of model height**, with extra protection around faces and soles.
- Isolated texture specks are cleaned while preserving the existing **2048 × 2048** artwork, alpha, and character colors.
- Dedicated **1024 × 1024 roughness maps** give fur, skin and dark clothing subtle material variation; all remain nonmetallic.
- High-mode anisotropic texture filtering keeps surfaces clearer at oblique camera angles; Performance mode uses lighter filtering.

Original `*_painted.glb` files remain available. `models/model-quality-report.json` records vertex/triangle counts, displacement, texture sizes, and UV preservation. Regenerate the refined files with the existing Python asset environment:

```sh
.venv/bin/python tools/refine_models.py
# Or one character:
.venv/bin/python tools/refine_models.py andy
```

The refinement script uses NumPy, SciPy, trimesh, Pillow and OpenCV from `.venv`; the browser game does not require Python packages beyond its static server.

## Code

- `index.html`, `street.css`: crew selection, HUD, controls, pause and results screens.
- `street.js`: active Three.js runtime, asset caching, scene batching, animation, input, camera, effects and UI.
- `maps.mjs`: shared map metadata, encounter order, objectives and result text.
- `airport-map.js`: procedural Hong Kong International Airport environment and encounter scenery.
- `hong-kong-maps.js`: MTR station, Sacred Heart Canossian College and Ocean Park environments, encounter scenery and cable-car animation.
- `maltese-character.js`, `crops_proc/maltese.svg`: articulated procedural Maltese model and local portrait.
- `retriever-character.js`, `crops_proc/golden-retriever.svg`: Golden Retriever’s toy-inspired sculpt, skinned collar, movement and portrait.
- `quokka-character.js`, `crops_proc/quokka-plush.png`: photo-inspired Quokka sculpt, directional undercoat, groomed fur, facial details, animation and model-rendered portrait.
- `puppy-sculpt.js`: shared smooth-surface construction, optional carved detail, skin weights and per-player skeleton setup for the procedural characters.
- `character-rig.js`: fitted skeletons, skin-weight preparation, per-character motion, arm IK, materials and contact shadows.
- `tools/refine_models.py`: reproducible mesh/texture cleanup and refined GLB export.
- `combat.mjs`: renderer-independent combat simulation, enemies, co-op systems, scoring and run progression.
- `techniques.mjs`: 28 move definitions, costs, cooldowns and facing-relative command recognition.
- `controls.mjs`: ordered keyboard/touch/controller input edges, stick hysteresis and hit-stop buffering.
- `technique-motion.js`: casting, launching, leaping, spinning, dashing and guard poses over each character’s fitted rig.
- `audio.js`: Web Audio soundtrack and effects. Audio starts after a user gesture.
- `combat.test.mjs`: deterministic gameplay regression tests.
- `techniques.test.mjs`, `tests/techniques.cjs`: command timing, move mechanics, co-op isolation and real browser input/rendering checks.
- `tests/test_model_refinement.py`: geometry, UV, texture, roughness-channel and GLB-export regression tests.
- `game.js`: original prototype source, retained as reference; the new entry point loads `street.js`.
- `models/`, `crops_proc/`: existing character and environment assets. Kenney asset license files remain in their respective scene-kit directories.
- `vendor/three-0.160.0/`: pinned, self-hosted Three.js runtime and addons with their upstream MIT license; regenerate with `python3 tools/vendor_three.py`.

## Verify

Node.js 18+:

```sh
node --test combat.test.mjs
node --test techniques.test.mjs
node --check techniques.mjs
node --check controls.mjs
node --check technique-motion.js
node --check street.js
node --check airport-map.js
node --check hong-kong-maps.js
node --check maltese-character.js
node --check retriever-character.js
node --check quokka-character.js
node --check puppy-sculpt.js
node --check maps.mjs
node --check audio.js
node --check character-rig.js
.venv/bin/python -m unittest discover -s tests -p 'test_model_refinement.py' -v
```

The simulation tests cover independent movement, directional/depth hit detection, attack timing, guard breaks, dodge invulnerability, telegraphed attacks, revives, team specials, pickups, all nine waves on all five maps in solo and co-op (including both puppies, the couple, and same-character crews), Puppy Love, Golden Heart, map-specific announcements, win/loss, and map-preserving retries.

### Startup browser regression checks

With the local server running, install the optional browser-test dependencies outside the game directory and run:

```sh
npm install --prefix /tmp/opencode/crary-browser playwright
/tmp/opencode/crary-browser/node_modules/.bin/playwright install chromium
NODE_PATH=/tmp/opencode/crary-browser/node_modules node tests/startup.cjs
NODE_PATH=/tmp/opencode/crary-browser/node_modules node tests/quokka.cjs
NODE_PATH=/tmp/opencode/crary-browser/node_modules node tests/techniques.cjs
```

These checks start a match with all third-party requests blocked, simulate a stalled font host, verify missing-module errors and reload recovery, and check unsupported-browser, unavailable-WebGL and slow-start messages. Set `GAME_URL` to test a deployed URL, or `CHROMIUM_PATH` to use an existing Chromium executable.

The technique browser checks enter all 28 commands with real keyboard events, sample animated skin on all seven rigs, verify the HUD and saved discoveries, exercise two controller slots together, and use the touch controls and scrolling move list on a mobile viewport. The simulation checks cover mirrored inputs, expired/wrong sequences, fast taps, hit-stop, costs/cooldowns, projectiles, ricochets, returning hits, launchers, multi-hit timing, guards, armor, counters, healing, shields and effect cleanup.

For real-mesh regression checks and a four-character pose viewer, open **http://localhost:8080/tests/character-rig.html** while the server is running. The **Models** selector compares Original and Refined assets under the same lights. Checks cover bind-pose fidelity, weight normalization, visible hand/foot deformation, independent co-op skeletons, resource disposal, seam normals, and roughness integration. Preview poses include walking, idle, light/heavy attacks, specials, dodges, and downed poses. A static inspection link is **http://localhost:8080/tests/character-rig.html?models=refined&paused=1&pose=idle**.

For the puppies, open **http://localhost:8080/tests/maltese.html?paused&pose=idle** to inspect the sculpt from the front, three-quarter and side views. The **Character** selector switches between Maltese, Golden Retriever and the couple together; **Pose** previews every combat action. The page checks normalized skin weights, bind-pose fidelity, finite animated vertices, independent co-op skeletons and safe shared-geometry disposal. Direct links: **http://localhost:8080/tests/maltese.html?character=golden-retriever&paused** and **http://localhost:8080/tests/maltese.html?character=couple&paused**.

For Quokka, open **http://localhost:8080/tests/quokka.html?paused** for an orbitable, side-by-side doll study. Select front, three-quarter, side, back or face detail, preview eight poses, and compare both fur densities. Its built-in checks cover all skinned surfaces, fur weights, bind-pose fidelity, visible paw/foot movement, finite animation, independent skeletons, quality switching, reduced-motion idle and disposal. `tests/quokka.cjs` also renders the poses in Chromium and plays a two-Quokka match with third-party requests blocked. The active game uses this replacement instead of the old Quokka GLB.

The modeling reference is preserved at `models/references/quokka-doll.jpg`, from the [user-supplied product photo](https://m.media-amazon.com/images/W/BW_MEDIAX_AVIF_MEASUREMENT_1306696-T4/images/I/71EvBSZm11L._AC_SL1500_.jpg). The roster portrait is rendered from the new 3D model; the study page exposes `captureQuokkaPortrait()` to regenerate its transparent PNG.
