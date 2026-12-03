# THE LONG DELIVERY — World Bible (v3, awaiting lock)

_Working title (was "Par Avion"). 暂名《一封信的一万年》._

## Premise

Fourteen thousand years ago, beside the first hearth, someone painted a
river pebble and asked that it be carried **"to whoever comes last."**

It has been in the post ever since. Hand to hand, courier to courier, age
after age — by spear-thrower, by sling, by arrow, by ship, by balloon, by
aeroplane, by drone — the oldest letter in the world is still on its way.

You are the courier who walks the **Long Road**, the one path that runs
through every age, and you carry the pebble. Along the way every age has
its own mail to deliver, and its own way of sending things through the air.

Nothing in this world is a trick. Gravity, drag, buoyancy, wind and orbits
behave exactly as they really do. The past is drawn from real history; the
future is extrapolated plainly, without magic technology.

## The courier

One courier, re-dressed by every age and every country they walk into — the
clothes are how you know when and where you are:

| Age and place | Dress |
|---|---|
| Stone Age, the Ice Age steppe | fur wrap, hide leggings, bone toggles, a woven carrying net |
| Persia, 500 BCE | belted riding tunic and trousers, soft felt cap with ear flaps |
| Tang China, 750 | round-collar robe (圆领袍), black futou cap (幞头), boots, a bamboo document tube |
| The Inca road, 1450 | short tunic, feathered headband, sandals, a conch horn (pututu) |
| Venice, 1500 | doublet and hose, short cloak, soft cap, a carnival half-mask at the belt |
| Paris and the Airmail Line, 1929 | leather flying helmet, goggles, sheepskin jacket, a silk scarf |
| Shenzhen, 2035 | rider's windbreaker and helmet, phone on the wrist |
| Orbit, 2150 | slim pressure suit, clear helmet |

**The courier is a carrier pigeon** (decided by the user, 2026-12-02; locked
reference to come from `char_b1`): a small upright grey bird with orange
legs and a serious face. Pigeons carried the post in almost every one of
these ages, so a pigeon who walks is the oldest courier there is.

Two things never change, so the silhouette is always recognisable: the
**red strap of the mail satchel**, and the **painted pebble** hanging from
it.

## Letterboxes are alive

In every age the thing that receives mail is a small living creature that
dozes, peeks, and eats the letter when it arrives: a hollow log, a clay jar,
a stone niche, a sea chest, an iron pillar box, a pneumatic tube mouth, a
parcel locker, an airlock slot. Behind each one is a recipient we never
fully see — a lit window, a waving hand — who then does something for you.

## The ages (regions), their places, and their physics

**Each age is a civilization at its golden hour, East and West in turn**
(user direction): Persepolis, Chang'an of the High Tang, Inca Cusco,
Renaissance Venice, Art Deco Paris, Shenzhen. The culture is not backdrop:
its architecture is the level, its craft is the ornament, its way of
sending messages is the tool you learn.

The map is a timeline that also crosses the world, climbed from the bottom
up, with the Sorting Office at the foot of it. 8 regions, about 45 rooms.
Every tool and every background detail is taken from that country's real
history of sending messages.

| # | Age | Country | Region | The place | What the world does to you and to the mail | Tool learned |
|---|---|---|---|---|---|---|
| 1 | Stone Age, 12,000 BCE | Ice Age Eurasia | **The Ice Valley** | a glacial valley, mammoth herds, cave fires | ice with almost no friction; a cold wind falling off the glacier | **spear-thrower** — one of the oldest machines |
| 2 | 500 BCE | Achaemenid Persia | **The Royal Road** | Persepolis in its glory — the Apadana's columns, the Gate of All Nations — and the desert relay stations of the first postal empire | sand that swallows every bounce; thermals; dust gusts | **sling** |
| 3 | 750 | Tang China | **The Lychee Road** (荔枝道) | the capital Chang'an at its height, relay stations (驿站), cliff-side plank roads (栈道), a beacon tower (烽火台), and Huaqing Palace on Mount Li | mountain wind that rises up the cliffs; narrow planks; fragile cargo | **paper kite** (纸鸢) — rides the wind and carries a message up. Mount of the age: **the relay horse** (驿马) |
| 4 | 1450 | The Inca Empire (Peru) | **The Rope Bridges** | the royal road through the Andes at the empire's height: Cusco's gold-sheathed temple, stairways, way-stations, woven-grass bridges | thin air at four thousand metres; long drops; swinging bridges | **cord and bolas** — a thrown line that wraps and holds |
| 5 | 1500 | Renaissance Venice | **The Drowned Lagoon** | St Mark's and the Doge's Palace, the Arsenal shipyard, canals, and what lies under the lagoon | tides, currents, buoyancy; water drag hundreds of times air's | **diving bell helmet** |
| 6 | 1929 | Art Deco Paris → the Sahara | **The Airmail Line** | a glittering Art Deco aerodrome, desert airstrips, beacon fires, mountain passes in cloud | lift, updrafts, stalls; energy is height plus speed | **glider wings** |
| 7 | 2035 | China (Shenzhen) | **The Vertical City** | tower canyons, urban-village rooftops, drone lanes, a bay-side lab under water | gusts funnelled between towers; a hanging parcel swings | **courier drone** |
| 8 | 2150 | no country | **The Orbit Line** | depots and stations around a small moon | no "down"; inverse-square gravity; a miss never comes back | **thruster pack and tether** |

True background each age carries in its notices and conversations:

- Persia's relay riders are where "neither snow nor rain nor heat nor gloom
  of night" comes from (Herodotus).
- Tang China ran more than sixteen hundred relay stations. Fresh lychees were
  raced to the capital for the emperor's consort — "一骑红尘妃子笑，无人知是荔枝来".
  In 781 a besieged commander sent for help by flying a paper kite over the
  enemy lines.
- Inca relay runners (chasqui) carried knotted-cord records (quipu) and
  announced themselves with a conch horn; the road crossed gorges on bridges
  of woven grass that are still rebuilt every year.
- Leonardo da Vinci drew a diving apparatus while he was in Venice around
  1500; the Arsenal there could launch a galley a day.
- The airmail pilots of the 1920s flew the Sahara and crossed the Andes at
  night, following beacon fires.
- Shenzhen has had routine drone deliveries since the 2020s.

More golden ages are waiting in the backlog as extra regions: Rome and its
state post (cursus publicus), Abbasid Baghdad, Song-dynasty Kaifeng, Mughal
Agra, Edo Japan
(hikyaku runners on the Tōkaidō, arrow-letters 矢文), the Mongol Yam, West
African talking drums, Paris's balloon post of 1870, the Pony Express.

### The map

The room graph is data: `docs/design/world.json`. `node tools/worldcheck.mjs`
proves there are no overlaps, that every door sits on a wall the two rooms
share, and that the whole map can be walked from the Sorting Office picking
the tools up in order. `node tools/worldpage.mjs <out.html>` builds the
preview page (published: https://claude.ai/artifact/WHRyddjyzG6G5Rn5LZGUmL).

**The map is a cross-section through time.** The oldest age lies at the
bottom and the future at the top: to go forward in history you climb. Ages
interlock like strata that have shifted against each other, so each one
touches three or four others, and doors opened by later tools ("seams") join
ages that are not neighbours in time.

Complexity target taken from the reference game (46 rooms, 7 regions):
46 rooms, 8 ages, 69 doors of which 33 need a tool, 8 seams, 24 independent
loops, a 16 × 16-screen block.

### Rooms

1. **The Ice Valley** — The First Hearth · Mammoth Steps · The Blue Crevasse
   · The Painted Cave · Glacier Mouth. _Special Delivery: the herd that is
   leaving._
2. **The Royal Road** — Station of a Hundred Horses · The Dune Sea · The
   Scribe's Oasis · Caravan Bridge · Tower of Messages. _Special Delivery:
   the caravan that will not stop._
3. **The Lychee Road** — The Capital Station (都亭驿, Chang'an) · The Plank
   Road (栈道) · The Beacon Tower (烽火台) · Kite Ridge · Huaqing Palace (华清宫).
   _Special Delivery: the lychees that must arrive fresh — carried up Mount
   Li as the palace's thousand gates open one after another (山顶千门次第开)._
4. **The Rope Bridges** — The Way-station (tambo) · The Thousand Steps · The
   Grass Bridge · The Knot-keeper's House · Cloud Terrace. _Special
   Delivery: the runner you must hand off to._
5. **The Drowned Lagoon** — The Arsenal Quay · The Rigging · The Campanile ·
   The Flooded Crypt · The Lagoon Gardens · The Deep Lagoon. _Special
   Delivery: the galley that has already sailed._
6. **The Airmail Line** — Hangar No. 3 · The Beacon Chain · Canyon Run · The
   Cloud Pass. _Special Delivery: the night mail._
7. **The Vertical City** — Parcel Atrium · The Handshake Alley (握手楼) ·
   Rooftop Farms · The Locker Wall · Wind Canyon · The Bay Lab. _Special Delivery: the
   typhoon signal._
8. **The Orbit Line** — Depot Asteroid · The Moonlet · Dark-Side Relay ·
   **The Last Address**, where the pebble is delivered.

Hub: **The Sorting Office** and five short stretches of the **Long Road**
joining the ages.

### Gates (which tool opens which door)

- Spear-thrower → far recipients in every age; spear-letters stick in wood
  as footholds (Ice Valley exits; a high ledge on the Plank Road).
- Sling → over walls and into high windows (Royal Road towers; the beacon
  tower's upper fire-basket).
- Paper kite → rising on cliff winds and updrafts; carrying a message
  straight up (Kite Ridge; back in the Ice Valley, the Glacier Mouth's upper
  route).
- Cord and bolas → rope bridges and ziplines across gaps (the Grass Bridge;
  back on the Royal Road, the broken Caravan Bridge).
- Diving bell helmet → every drowned passage (the Flooded Crypt; the Bay
  Lab in the Vertical City).
- Glider wings → the long crossings (Canyon Run; the Dune Sea's far side).
- Courier drone → places too small or too dangerous to enter (the Locker
  Wall; the sealed archive at the Capital Station).
- Thruster pack and tether → the Orbit Line.

## Tone

Quiet, warm, a little melancholy; dry humour in the notices. The Post is
never sarcastic at the player. Physics facts are stated plainly. Small human
stakes: each letter has a one-line manifest in the voice of its century.

## Visual canon

- **Strictly flat 2D — no perspective, ever** (user rule, matching the
  reference game). Pure side elevation: buildings are flat facades, floors
  and terraces are horizontal bands seen edge-on, stairs are side-view
  steps. No top surfaces, no ground plane, no receding diagonals, no
  vanishing points, no isometric or three-quarter views. Depth exists only
  as flat parallel layers: silhouette foreground, the playable layer, pale
  background layers.
- Pixel world rendered by code, lit by the engine. One darkest outline;
  banded, dithered light; dark silhouette foregrounds; deep parallax.
- **Lavish, not humble.** Every age is shown at the height of its splendour
  — its greatest buildings, its richest materials, its most lights — never a
  quiet corner of it. For Tang China that means the palaces of the High
  Tang: halls on tall stone terraces with white balustrades, thick vermilion
  columns and white walls, very large bracket sets (斗拱) under deep, gently
  sloping eaves, grey-black tiled roofs with owl-tail ridge ornaments (鸱尾),
  straight-barred windows, gate-towers (阙) joined by flying galleries.
- **Each age must be recognisable in one glance** from its materials and
  its light: ice-blue and firelight; white sun and violet sand-shadow;
  lantern-red and green mountain mist; high thin Andean sun on stone and
  gold grass; tar, rope and lighthouse beam; beacon fire and cloud; neon and
  rain; hard sun and black space.
- The courier is small in a large world.

## Design rules (critics enforce these)

1. Honest physics, in true ratios.
2. The throw inherits your motion.
3. Delivery is the key that opens the way.
4. Every failed throw teaches: a mark where it ended and the name of what
   went wrong.
5. The era and the country are true: dress, buildings, tools and customs
   are researched, not guessed, and shown with respect.
6. Nothing is fought; nothing is destroyed.
7. Flat side view only: a critic rejects any picture or room with
   perspective in it.
