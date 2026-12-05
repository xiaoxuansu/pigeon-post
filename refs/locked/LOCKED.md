# Locked references — Tang age, room `tang_huaqing_1`

Provisional lock by the lead on 2026-12-03 (the user asked to see the final
look and to follow the reference workflow step by step; the user may veto
any of these). Everything drawn in code is judged against these pictures.
Candidates and rejects stay in `refs/candidates/` (not in git).

| File | From candidate | What it fixes |
|---|---|---|
| style_tang.png | flat_tang_a1 (approved by the user) | palette, flat layering, dusk light, level of ornament |
| room_huaqing_s1.png | room_huaqing_s1_a1 | post road: earth road, relay pavilion, lychee orchard, ford. Ignore the slight perspective on the pond banks |
| room_huaqing_s2.png | room_huaqing_s2_a2 | outer palace wall with lantern row, round lychee trees, gate wall as a white panel in a red frame with a tiled cap (a1 rejected: perspective) |
| room_huaqing_s3.png | room_huaqing_s3_a1 | hall facade: lattice windows, lantern rows, banners, peony planters, dark foreground gate silhouettes |
| room_huaqing_s4.png | room_huaqing_s4_a2 | keeps the tested layout: marble terrace with ladders, steam column, eave, jar bracket, open door (a1 rejected: layout drifted) |
| courier_tang_poses.png | pigeon_poses_a1 | the courier: teal round-collar robe, black futou, brown satchel on a strap; twelve key poses |
| horse.png | horse_a2 | relay horse: bay, jade saddle-cloth, red bridle and chest tassel; gallop cycle, mounted poses |
| props.png | props_a2 | sancai jar letterbox and its four moods; letter, kite, lantern, stele, peonies, lychee box |
| props_structures.png | props_a1 (row 3 only) | balcony with brackets, ladder, plank bridge, studded door, marble block |
| ui.png | ui_a1 | paper slip with seal slots, scroll banner, gold-to-red gauge, stamped delivery card, carved seal buttons |

## Locked references — the rescue screen (portrait), 2026-12-03

The owner approved the style of these candidates ("参考图风格可以"). The pick among each pair is the lead's and is provisional: the owner may swap any of them. Everything drawn in code for the rescue screen is judged against these pictures.

| File | From candidate | What it fixes |
|---|---|---|
| scene_changan.png | rescue_changan_a2 | portrait layout: pigeon on a roof corner at lower left, a five-storey Tang post tower on the right edge whose five windows are the pigeonholes, open sunset sky between, brazier, teal mountain layers, lantern at every eave |
| scene_lagoon.png | rescue_lagoon_a1 | drowned Venetian bell tower with five arched windows and a bronze bell, pigeon in a diving hood on a broken column, light shafts, sunken palace facades as pale layers, gondola and lion of St Mark on the sea bed |
| scene_moon.png | rescue_moon_a2 | lunar post tower of stacked habitat drums with five round hatches lit from inside, pigeon in a pressure suit on a rock ledge, black sky with a small Earth, rover and solar panels on the dust plain |
| courier_lagoon_poses.png | outfit_lagoon_a2 | the courier under the lagoon: red doublet, leather diving hood with glass eye-windows and a breathing tube; six poses |
| courier_moon_poses.png | outfit_moon_a2 | the courier on the Moon: white pressure suit with orange trim, clear bubble helmet, pack; six poses |

Not yet locked (no place in the game yet): outfit_iceage_a*, outfit_persia_a*.

## Locked references — stamps, 2026-12-03

The owner asked the lead to choose "by theme" ("邮票你也选一下 根据主题"); provisional, the owner may swap.

| File | From candidate | What it fixes |
|---|---|---|
| stamps.png | stamps_a2 | the single stamp: toothed cream paper edge, a thin frame in the map's colour, a small flat picture, an empty value box in the top right corner, one round red cancellation mark over the lower right corner. IGNORE the captions on its second row (no lettering on stamps) |
| stamp_album_sheet.png | stamps_a1 | the album page: stamps mounted in rows on an aged paper sheet, cancellation marks overlapping the mounts |

The picture INSIDE each stamp is not taken from these sheets: it must show that map's own locked scene. In both sheets the deep-sea stamp shows a Chinese bell pavilion and the Moon stamp a small rocket; the game's maps are a drowned Venetian bell tower (scene_lagoon.png) and a lunar post tower with five hatches (scene_moon.png). Chang'an's stamp may follow the sheet (red tower, lanterns, the pigeon flying past) but with the post tower of scene_changan.png.
Frame colours by theme: Chang'an vermilion and warm gold; the lagoon teal; the Moon silver and orange; the Orbit Line indigo and violet.

## Locked references — Atlantis and the Star Ring, 2026-12-03 (late)

The owner decided map 02 is Atlantis and asked for Star Ring references. Picks are the lead's, provisional; the owner may swap.

| File | From candidate | What it fixes |
|---|---|---|
| scene_atlantis.png | rescue_atlantis_a1 | REPLACES scene_lagoon.png for map 02: the bell tower of Atlantis in pale marble with fluted pilasters, verdigris bronze bands, trident and shell ornament, a domed top with a bell glowing turquoise, five single arched windows; pigeon on a broken column with a shell capital; a colossal sea-god head with a coral crown, a trident, scallop shells, a galley wreck; temples, a tholos and a stepped citadel as pale layers with points of light |
| courier_atlantis_poses.png | outfit_atlantis_a1 | the courier in Atlantis: round brass diving helmet with a porthole, seaweed-green tunic with a wave hem and shell clasp; six poses |
| scene_starring.png | rescue_starring_a2 | map 04, the Star Ring: a wheel station seen exactly face-on (a perfect circle) with hub, spokes and FIVE round hatches lit from inside on the rim; violet nebula; small relics of old civilisations and cyan constellation lines around it; the pigeon floating on a tether at the left; the edge of a dark planet and girder silhouettes at the bottom |
| courier_starring_poses.png | outfit_starring_a1 | the courier at the Star Ring: indigo suit with cyan piping and a gold star, bubble helmet, jet pack, a horseshoe-magnet gauntlet; six floating poses |

scene_lagoon.png and courier_lagoon_poses.png (Venice) are superseded for map 02 and kept only as history.

## scene_steam.png, scene_beat.png (locked 2026-12-04, second composition)

- `scene_steam.png` = `refs/candidates/rescue_steam_b2.png`, prompt `refs/prompts/rescue_steam.txt`. Steam City, about 1850: the inside of a mail-sorting engine house as one machine. The courier rides a small locomotive on a gantry at the top left; five brass mailboxes are separate objects on conveyor belts, a gear arm, a piston and in a pit; forked brass pipes with valves, steam vents; an open diagonal band for the letter. NO tower, NO column of windows.
- `scene_beat.png` = `refs/candidates/rescue_beat_b1.png`, prompt `refs/prompts/rescue_beat.txt`. Beat City, the present: the playfield of a music pinball machine built from a street at night. The courier rides a skateboard on a half-pipe at the top left; three speaker bumpers and a turning record in the middle; five instruments as targets (boombox, cymbal, snare, drum pad, kick drum low at the left); skateboard flippers at the bottom.
- Owner's reason for the new composition: "the art made different ages but not different levels" (docs/design/PIGEON_POST_SPACES.md). The first candidates (`*_a1`, `*_a2`: a clock tower and a block of flats with five stacked windows) are rejected. Owner approved the second set and asked for Beat City and Steam City first; the choice between the two versions of each is the assistant's and can be swapped (`rescue_steam_b1`, `rescue_beat_b2`).
- The Wormhole Post Office has candidates `rescue_wormhole_b1/b2` (three linked mouths, a small black hole, five doors of different ages on drifting fragments); not locked yet.

## scene_wormhole.png (locked 2026-12-05)

- `scene_wormhole.png` = `refs/candidates/rescue_wormhole_c1.png`, prompt `refs/prompts/rescue_wormhole.txt`. The Wormhole Post Office, map 07 (Sunday): the owner asked for alien elements and a stronger sense of the future, then chose this one (the left of the two alien versions). `rescue_wormhole_b1/b2` and `c2` are rejected.
