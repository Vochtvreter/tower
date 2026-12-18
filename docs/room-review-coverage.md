# All-room graphics approval coverage

This inventory is generated from the game’s `TOWERS` content and the native room dressing functions. The review baseline is the accepted hybrid preview at commit `2a633bc82074ed37cc3b327ba8e29fb82223e657`. The candidate remains uncommitted pending the owner’s room-by-room approval.

## Scope

There are **254 playable room entries** across **12 places**: five original towers, five Blood Moon towers, and the two final summits. Every entry has its own stable review ID. A repeated name or shared background does not combine approvals.

There are **190 scenery signatures within those places**, grouping by native dressing, room type, and ladder presence. These are source-layout groups, not a claim that every scene has unique artwork. The sign’s floor numeral is excluded from grouping; it remains visible in each room. Bridge rooms share a design within a place, but remain separate review entries.

| Place | Rooms | Scenery signatures |
| --- | ---: | ---: |
| The Crooked Spire | 23 | 16 |
| The Twin Fangs | 24 | 18 |
| The Drowned Beacon | 25 | 22 |
| The Hanging Ziggurat | 25 | 21 |
| The Starless Needle | 28 | 17 |
| The Summit | 2 | 2 |
| The Blood Spire | 23 | 16 |
| The Blood Fangs | 24 | 17 |
| The Blood Beacon | 25 | 22 |
| The Blood Ziggurat | 25 | 21 |
| The Blood Needle | 28 | 16 |
| The Blood Summit | 2 | 2 |

| Room kind | Count |
| --- | ---: |
| gate | 12 |
| combat | 148 |
| corridor | 16 |
| bridge | 24 |
| treasure | 22 |
| elite | 20 |
| boss | 12 |

## Material direction and integration constraints

| Family | Native material and palette | Treatment target | Native elements to retain |
| --- | --- | --- | --- |
| Crooked / Blood Spire | Violet ashlar; #110e20 through #352b52, mortar #0c0a17 | Accepted hand-painted blockstone, quiet faces and worn bevels | Pointed windows, red banners, torch fixtures, bell, floor and character grid |
| Twin / Blood Fangs | Uneven rounded teal fieldstone; #0c161c through #2c4a55; moss #2a5a3a / #5e9a5a | Damp stone depth and restrained moss along lower edges | Breaches, vines, rubble, rag banners and original web/cocoon dressing |
| Drowned / Blood Beacon | Small wet green-grey brick; #0a1315 through #2a4848, mortar #050b0c | Salt wear, wet seams and sparse brine highlights | Portholes, chains, brass lanterns, barrels, nets, coils and tentacles |
| Hanging / Blood Ziggurat | Large ochre blocks; #1c120c through #5c4432; gold #e0b04a, jade #3fe0c5 | Broad sandstone faces with shallow carved wear | Stepped frieze, sun windows, braziers, glyph props, gardens and floating masonry |
| Starless / Blood Needle and summits | Full-height black glass; #07050d through #2a2050; violet seams #1c1236 | Tall glass slabs with controlled sheen and small violet fracture accents | Rifts, sigils, crystal fixtures, shards, floor inlays and pale/red moon identity |

All five Blood Moon sets use their own rebuilt dressing. Their normal stone, floor and lights stay recognisable; the red character comes from windows, cracks, shafts, rune circles and moving details. Avoid a blanket red filter over rebuilt interiors.

### Special cases

- **24 exterior bridges:** 4 Fangs, 4 Beacon, 2 Ziggurat and 14 Needle, counting both sets. Their native renderer skips all interior scenery. They need a separate exterior sky/background treatment with their existing foreground deck, rope and spire silhouettes. There are no Spire bridges.
- **4 summit entries:** The Broken Cage, The Summit, The Ring of Shards and The Blood Summit. They are in `TOWERS` but outside `TOWER_ORDER`; the review includes all four, using the Needle material family.
- **16 corridors:** low ceilings use dedicated dark wall material and heights (132 pixels for Spire/Beacon/Ziggurat; Needle ceiling art reaches 150 pixels). Keep the reduced headroom and existing doorway/ladder geometry. No Fangs corridor appears in current playable data.
- **12 boss rooms:** preserve native boss tint, boss dressing and fight visibility. The Spire’s suspended bell is a separate native sprite.
- **22 treasure rooms:** preserve the small warm tint and native chest. The static review should use the same chest state on both sides.
- **Named dressing:** Beacon’s Net Loft, Salt Store, Oil Room and Boathouse have extra room-specific props. Pale Needle’s Prism Hall and Shard Isle have extra shards. These distinctions remain in the native `dressFor` output.
- **Ladder obstruction:** native scenery omits any web whose right edge crosses x=640 in a ladder room. The review uses this same rule.
- **Blood Moon motion:** cages, drips, cocoons, egg sacs, tentacles, floating blocks and orbiting shards have per-dressing locations. A paused room preview must keep a deterministic pose, with the same pose on both sides.

The Rift, Meditation and upgrade illustrations are separate UI scenes, not playable `RoomDef` entries or additional tower rooms. They are outside this room inventory. No gameplay content, encounter ordering or save data needs to change for this material pass.

## Approval manifest

The table below contains every playable room, in progression order and then walking order. “Accepted wall” means the current preview already uses the approved painted Spire material in that room. It does not imply approval of any new candidate changes.

| Review ID | Place | Floor | Room | Type | Design group | Accepted wall |
| --- | --- | ---: | --- | --- | --- | --- |
| crooked-f01-r01 | The Crooked Spire | 1 | The Gate | gate | crooked-design-01 | Yes |
| crooked-f01-r02 | The Crooked Spire | 1 | Entry Passage | corridor | crooked-design-02 | Yes |
| crooked-f01-r03 | The Crooked Spire | 1 | Guard Room | combat | crooked-design-03 | Yes |
| crooked-f02-r01 | The Crooked Spire | 2 | Barracks | combat | crooked-design-04 | Yes |
| crooked-f02-r02 | The Crooked Spire | 2 | Low Passage | corridor | crooked-design-02 | Yes |
| crooked-f02-r03 | The Crooked Spire | 2 | Armory | combat | crooked-design-05 | Yes |
| crooked-f03-r01 | The Crooked Spire | 3 | Mess Hall | combat | crooked-design-04 | Yes |
| crooked-f03-r02 | The Crooked Spire | 3 | Larder | combat | crooked-design-06 | Yes |
| crooked-f04-r01 | The Crooked Spire | 4 | Chapel | combat | crooked-design-07 | Yes |
| crooked-f04-r02 | The Crooked Spire | 4 | Vestry | combat | crooked-design-08 | Yes |
| crooked-f05-r01 | The Crooked Spire | 5 | Vault | treasure | crooked-design-09 | Yes |
| crooked-f05-r02 | The Crooked Spire | 5 | Great Hall | combat | crooked-design-03 | Yes |
| crooked-f06-r01 | The Crooked Spire | 6 | Library | combat | crooked-design-04 | Yes |
| crooked-f06-r02 | The Crooked Spire | 6 | Reading Room | combat | crooked-design-08 | Yes |
| crooked-f07-r01 | The Crooked Spire | 7 | Bone Gallery | combat | crooked-design-10 | Yes |
| crooked-f07-r02 | The Crooked Spire | 7 | Ossuary | combat | crooked-design-03 | Yes |
| crooked-f08-r01 | The Crooked Spire | 8 | The Narrows | elite | crooked-design-11 | Yes |
| crooked-f09-r01 | The Crooked Spire | 9 | Overlook | treasure | crooked-design-12 | Yes |
| crooked-f09-r02 | The Crooked Spire | 9 | Wind Hall | combat | crooked-design-13 | Yes |
| crooked-f10-r01 | The Crooked Spire | 10 | Clockworks | combat | crooked-design-14 | Yes |
| crooked-f10-r02 | The Crooked Spire | 10 | Gear Loft | combat | crooked-design-05 | Yes |
| crooked-f11-r01 | The Crooked Spire | 11 | Antechamber | elite | crooked-design-15 | Yes |
| crooked-f12-r01 | The Crooked Spire | 12 | The Belfry | boss | crooked-design-16 | Yes |
| fangs-f01-r01 | The Twin Fangs | 1 | The Gate | gate | fangs-design-01 | No |
| fangs-f01-r02 | The Twin Fangs | 1 | Root Hall | combat | fangs-design-02 | No |
| fangs-f01-r03 | The Twin Fangs | 1 | East Cellar | combat | fangs-design-03 | No |
| fangs-f02-r01 | The Twin Fangs | 2 | Fang Stair | combat | fangs-design-02 | No |
| fangs-f02-r02 | The Twin Fangs | 2 | Rookery | combat | fangs-design-04 | No |
| fangs-f03-r01 | The Twin Fangs | 3 | Web Loft | combat | fangs-design-05 | No |
| fangs-f03-r02 | The Twin Fangs | 3 | Silk Hoard | treasure | fangs-design-06 | No |
| fangs-f04-r01 | The Twin Fangs | 4 | East Landing | combat | fangs-design-07 | No |
| fangs-f04-r02 | The Twin Fangs | 4 | Low Bridge | bridge | fangs-design-08 | No |
| fangs-f04-r03 | The Twin Fangs | 4 | West Landing | combat | fangs-design-09 | No |
| fangs-f05-r01 | The Twin Fangs | 5 | Hatchery | combat | fangs-design-10 | No |
| fangs-f05-r02 | The Twin Fangs | 5 | Shed Skins | combat | fangs-design-03 | No |
| fangs-f06-r01 | The Twin Fangs | 6 | Statue Row | combat | fangs-design-11 | No |
| fangs-f06-r02 | The Twin Fangs | 6 | Sculptor Cell | combat | fangs-design-12 | No |
| fangs-f07-r01 | The Twin Fangs | 7 | The Pinch | elite | fangs-design-13 | No |
| fangs-f08-r01 | The Twin Fangs | 8 | Venom Still | combat | fangs-design-14 | No |
| fangs-f08-r02 | The Twin Fangs | 8 | Antidote Store | treasure | fangs-design-15 | No |
| fangs-f09-r01 | The Twin Fangs | 9 | West Landing | combat | fangs-design-10 | No |
| fangs-f09-r02 | The Twin Fangs | 9 | High Bridge | bridge | fangs-design-08 | No |
| fangs-f09-r03 | The Twin Fangs | 9 | East Landing | combat | fangs-design-12 | No |
| fangs-f10-r01 | The Twin Fangs | 10 | Perch | combat | fangs-design-10 | No |
| fangs-f10-r02 | The Twin Fangs | 10 | Brood Hall | combat | fangs-design-16 | No |
| fangs-f11-r01 | The Twin Fangs | 11 | Fang Root | elite | fangs-design-17 | No |
| fangs-f12-r01 | The Twin Fangs | 12 | The Point | boss | fangs-design-18 | No |
| beacon-f01-r01 | The Drowned Beacon | 1 | The Gate | gate | beacon-design-01 | No |
| beacon-f01-r02 | The Drowned Beacon | 1 | Jetty | bridge | beacon-design-02 | No |
| beacon-f01-r03 | The Drowned Beacon | 1 | Boathouse | combat | beacon-design-03 | No |
| beacon-f01-r04 | The Drowned Beacon | 1 | Net Loft | combat | beacon-design-04 | No |
| beacon-f02-r01 | The Drowned Beacon | 2 | Tide Pools | combat | beacon-design-05 | No |
| beacon-f02-r02 | The Drowned Beacon | 2 | Flooded Hall | combat | beacon-design-06 | No |
| beacon-f02-r03 | The Drowned Beacon | 2 | Cistern | combat | beacon-design-07 | No |
| beacon-f03-r01 | The Drowned Beacon | 3 | Salt Store | combat | beacon-design-08 | No |
| beacon-f03-r02 | The Drowned Beacon | 3 | Bilge Stair | combat | beacon-design-09 | No |
| beacon-f04-r01 | The Drowned Beacon | 4 | Oil Room | combat | beacon-design-10 | No |
| beacon-f04-r02 | The Drowned Beacon | 4 | Wick Store | treasure | beacon-design-11 | No |
| beacon-f05-r01 | The Drowned Beacon | 5 | Spiral Stair | corridor | beacon-design-12 | No |
| beacon-f05-r02 | The Drowned Beacon | 5 | Barnacle Hall | combat | beacon-design-13 | No |
| beacon-f06-r01 | The Drowned Beacon | 6 | Drowned Chapel | combat | beacon-design-14 | No |
| beacon-f06-r02 | The Drowned Beacon | 6 | Bell Buoy | combat | beacon-design-09 | No |
| beacon-f07-r01 | The Drowned Beacon | 7 | Chart Room | combat | beacon-design-05 | No |
| beacon-f07-r02 | The Drowned Beacon | 7 | Logbook Hall | combat | beacon-design-15 | No |
| beacon-f08-r01 | The Drowned Beacon | 8 | The Undertow | elite | beacon-design-16 | No |
| beacon-f09-r01 | The Drowned Beacon | 9 | Lens Store | treasure | beacon-design-17 | No |
| beacon-f09-r02 | The Drowned Beacon | 9 | Weather Room | combat | beacon-design-18 | No |
| beacon-f10-r01 | The Drowned Beacon | 10 | East Gallery | combat | beacon-design-19 | No |
| beacon-f10-r02 | The Drowned Beacon | 10 | Storm Walk | bridge | beacon-design-02 | No |
| beacon-f10-r03 | The Drowned Beacon | 10 | West Gallery | combat | beacon-design-20 | No |
| beacon-f11-r01 | The Drowned Beacon | 11 | Watch Room | elite | beacon-design-21 | No |
| beacon-f12-r01 | The Drowned Beacon | 12 | The Lamp | boss | beacon-design-22 | No |
| ziggurat-f01-r01 | The Hanging Ziggurat | 1 | The Gate | gate | ziggurat-design-01 | No |
| ziggurat-f01-r02 | The Hanging Ziggurat | 1 | Tip Shrine | corridor | ziggurat-design-02 | No |
| ziggurat-f02-r01 | The Hanging Ziggurat | 2 | Scarab Pit | combat | ziggurat-design-03 | No |
| ziggurat-f02-r02 | The Hanging Ziggurat | 2 | Dust Stair | corridor | ziggurat-design-04 | No |
| ziggurat-f03-r01 | The Hanging Ziggurat | 3 | Low Vault | combat | ziggurat-design-05 | No |
| ziggurat-f03-r02 | The Hanging Ziggurat | 3 | Weighing Hall | combat | ziggurat-design-06 | No |
| ziggurat-f04-r01 | The Hanging Ziggurat | 4 | Embalmers | combat | ziggurat-design-07 | No |
| ziggurat-f04-r02 | The Hanging Ziggurat | 4 | Canopic Store | treasure | ziggurat-design-08 | No |
| ziggurat-f05-r01 | The Hanging Ziggurat | 5 | Hall of Chains | combat | ziggurat-design-09 | No |
| ziggurat-f05-r02 | The Hanging Ziggurat | 5 | Jade Steps | combat | ziggurat-design-10 | No |
| ziggurat-f06-r01 | The Hanging Ziggurat | 6 | Sun Court | combat | ziggurat-design-11 | No |
| ziggurat-f06-r02 | The Hanging Ziggurat | 6 | Glyph Hall | combat | ziggurat-design-12 | No |
| ziggurat-f06-r03 | The Hanging Ziggurat | 6 | Priest Cells | combat | ziggurat-design-13 | No |
| ziggurat-f07-r01 | The Hanging Ziggurat | 7 | Mirror Hall | combat | ziggurat-design-05 | No |
| ziggurat-f07-r02 | The Hanging Ziggurat | 7 | Incense Walk | corridor | ziggurat-design-14 | No |
| ziggurat-f07-r03 | The Hanging Ziggurat | 7 | Gold Store | treasure | ziggurat-design-15 | No |
| ziggurat-f08-r01 | The Hanging Ziggurat | 8 | The Weighing | elite | ziggurat-design-16 | No |
| ziggurat-f09-r01 | The Hanging Ziggurat | 9 | Star Chart | combat | ziggurat-design-07 | No |
| ziggurat-f09-r02 | The Hanging Ziggurat | 9 | Lamp Hall | combat | ziggurat-design-17 | No |
| ziggurat-f10-r01 | The Hanging Ziggurat | 10 | Sky Court | combat | ziggurat-design-05 | No |
| ziggurat-f10-r02 | The Hanging Ziggurat | 10 | Chain Bridge | bridge | ziggurat-design-18 | No |
| ziggurat-f10-r03 | The Hanging Ziggurat | 10 | Throne Walk | combat | ziggurat-design-03 | No |
| ziggurat-f10-r04 | The Hanging Ziggurat | 10 | Hanging Garden | treasure | ziggurat-design-19 | No |
| ziggurat-f11-r01 | The Hanging Ziggurat | 11 | Antechamber | elite | ziggurat-design-20 | No |
| ziggurat-f12-r01 | The Hanging Ziggurat | 12 | The Sun Throne | boss | ziggurat-design-21 | No |
| needle-f01-r01 | The Starless Needle | 1 | The Gate | gate | needle-design-01 | No |
| needle-f01-r02 | The Starless Needle | 1 | Starwalk | bridge | needle-design-02 | No |
| needle-f01-r03 | The Starless Needle | 1 | Needle Foot | combat | needle-design-03 | No |
| needle-f02-r01 | The Starless Needle | 2 | Glass Stair | combat | needle-design-04 | No |
| needle-f02-r02 | The Starless Needle | 2 | Echo Cell | corridor | needle-design-05 | No |
| needle-f03-r01 | The Starless Needle | 3 | Prism Hall | combat | needle-design-06 | No |
| needle-f03-r02 | The Starless Needle | 3 | East Span | bridge | needle-design-02 | No |
| needle-f03-r03 | The Starless Needle | 3 | Shard Isle | treasure | needle-design-07 | No |
| needle-f04-r01 | The Starless Needle | 4 | Isle Crown | combat | needle-design-08 | No |
| needle-f04-r02 | The Starless Needle | 4 | High Span | bridge | needle-design-02 | No |
| needle-f04-r03 | The Starless Needle | 4 | Hollow Hall | combat | needle-design-09 | No |
| needle-f05-r01 | The Starless Needle | 5 | Black Choir | combat | needle-design-10 | No |
| needle-f05-r02 | The Starless Needle | 5 | Lens Cell | corridor | needle-design-11 | No |
| needle-f06-r01 | The Starless Needle | 6 | Orrery | combat | needle-design-04 | No |
| needle-f06-r02 | The Starless Needle | 6 | West Span | bridge | needle-design-02 | No |
| needle-f06-r03 | The Starless Needle | 6 | Comet Isle | combat | needle-design-12 | No |
| needle-f07-r01 | The Starless Needle | 7 | Moon Isle | treasure | needle-design-13 | No |
| needle-f07-r02 | The Starless Needle | 7 | Low Span | bridge | needle-design-02 | No |
| needle-f07-r03 | The Starless Needle | 7 | Hall of Echoes | combat | needle-design-03 | No |
| needle-f08-r01 | The Starless Needle | 8 | The Gaze | elite | needle-design-14 | No |
| needle-f09-r01 | The Starless Needle | 9 | Star Vault | combat | needle-design-08 | No |
| needle-f09-r02 | The Starless Needle | 9 | Far Span | bridge | needle-design-02 | No |
| needle-f09-r03 | The Starless Needle | 9 | Nova Isle | combat | needle-design-03 | No |
| needle-f10-r01 | The Starless Needle | 10 | Nova Rise | combat | needle-design-15 | No |
| needle-f10-r02 | The Starless Needle | 10 | Thin Span | bridge | needle-design-02 | No |
| needle-f10-r03 | The Starless Needle | 10 | Needle Eye | combat | needle-design-16 | No |
| needle-f11-r01 | The Starless Needle | 11 | The Last Hall | elite | needle-design-14 | No |
| needle-f12-r01 | The Starless Needle | 12 | The Cage | boss | needle-design-17 | No |
| summit-f01-r01 | The Summit | 1 | The Broken Cage | gate | summit-design-01 | No |
| summit-f01-r02 | The Summit | 1 | The Summit | boss | summit-design-02 | No |
| bloodspire-f01-r01 | The Blood Spire | 1 | The Gate | gate | bloodspire-design-01 | No |
| bloodspire-f01-r02 | The Blood Spire | 1 | Entry Passage | corridor | bloodspire-design-02 | No |
| bloodspire-f01-r03 | The Blood Spire | 1 | Guard Room | combat | bloodspire-design-03 | No |
| bloodspire-f02-r01 | The Blood Spire | 2 | Barracks | combat | bloodspire-design-04 | No |
| bloodspire-f02-r02 | The Blood Spire | 2 | Low Passage | corridor | bloodspire-design-02 | No |
| bloodspire-f02-r03 | The Blood Spire | 2 | Armory | combat | bloodspire-design-05 | No |
| bloodspire-f03-r01 | The Blood Spire | 3 | Mess Hall | combat | bloodspire-design-04 | No |
| bloodspire-f03-r02 | The Blood Spire | 3 | Larder | combat | bloodspire-design-05 | No |
| bloodspire-f04-r01 | The Blood Spire | 4 | Chapel | combat | bloodspire-design-04 | No |
| bloodspire-f04-r02 | The Blood Spire | 4 | Vestry | combat | bloodspire-design-06 | No |
| bloodspire-f05-r01 | The Blood Spire | 5 | Vault | treasure | bloodspire-design-07 | No |
| bloodspire-f05-r02 | The Blood Spire | 5 | Great Hall | combat | bloodspire-design-03 | No |
| bloodspire-f06-r01 | The Blood Spire | 6 | Library | combat | bloodspire-design-08 | No |
| bloodspire-f06-r02 | The Blood Spire | 6 | Reading Room | combat | bloodspire-design-09 | No |
| bloodspire-f07-r01 | The Blood Spire | 7 | Bone Gallery | combat | bloodspire-design-10 | No |
| bloodspire-f07-r02 | The Blood Spire | 7 | Ossuary | combat | bloodspire-design-05 | No |
| bloodspire-f08-r01 | The Blood Spire | 8 | The Narrows | elite | bloodspire-design-11 | No |
| bloodspire-f09-r01 | The Blood Spire | 9 | Overlook | treasure | bloodspire-design-12 | No |
| bloodspire-f09-r02 | The Blood Spire | 9 | Wind Hall | combat | bloodspire-design-09 | No |
| bloodspire-f10-r01 | The Blood Spire | 10 | Clockworks | combat | bloodspire-design-13 | No |
| bloodspire-f10-r02 | The Blood Spire | 10 | Gear Loft | combat | bloodspire-design-14 | No |
| bloodspire-f11-r01 | The Blood Spire | 11 | Antechamber | elite | bloodspire-design-15 | No |
| bloodspire-f12-r01 | The Blood Spire | 12 | The Belfry | boss | bloodspire-design-16 | No |
| bloodfangs-f01-r01 | The Blood Fangs | 1 | The Gate | gate | bloodfangs-design-01 | No |
| bloodfangs-f01-r02 | The Blood Fangs | 1 | Root Hall | combat | bloodfangs-design-02 | No |
| bloodfangs-f01-r03 | The Blood Fangs | 1 | East Cellar | combat | bloodfangs-design-03 | No |
| bloodfangs-f02-r01 | The Blood Fangs | 2 | Fang Stair | combat | bloodfangs-design-04 | No |
| bloodfangs-f02-r02 | The Blood Fangs | 2 | Rookery | combat | bloodfangs-design-05 | No |
| bloodfangs-f03-r01 | The Blood Fangs | 3 | Web Loft | combat | bloodfangs-design-04 | No |
| bloodfangs-f03-r02 | The Blood Fangs | 3 | Silk Hoard | treasure | bloodfangs-design-06 | No |
| bloodfangs-f04-r01 | The Blood Fangs | 4 | East Landing | combat | bloodfangs-design-07 | No |
| bloodfangs-f04-r02 | The Blood Fangs | 4 | Low Bridge | bridge | bloodfangs-design-08 | No |
| bloodfangs-f04-r03 | The Blood Fangs | 4 | West Landing | combat | bloodfangs-design-09 | No |
| bloodfangs-f05-r01 | The Blood Fangs | 5 | Hatchery | combat | bloodfangs-design-10 | No |
| bloodfangs-f05-r02 | The Blood Fangs | 5 | Shed Skins | combat | bloodfangs-design-03 | No |
| bloodfangs-f06-r01 | The Blood Fangs | 6 | Statue Row | combat | bloodfangs-design-07 | No |
| bloodfangs-f06-r02 | The Blood Fangs | 6 | Sculptor Cell | combat | bloodfangs-design-03 | No |
| bloodfangs-f07-r01 | The Blood Fangs | 7 | The Pinch | elite | bloodfangs-design-11 | No |
| bloodfangs-f08-r01 | The Blood Fangs | 8 | Venom Still | combat | bloodfangs-design-02 | No |
| bloodfangs-f08-r02 | The Blood Fangs | 8 | Antidote Store | treasure | bloodfangs-design-12 | No |
| bloodfangs-f09-r01 | The Blood Fangs | 9 | West Landing | combat | bloodfangs-design-10 | No |
| bloodfangs-f09-r02 | The Blood Fangs | 9 | High Bridge | bridge | bloodfangs-design-08 | No |
| bloodfangs-f09-r03 | The Blood Fangs | 9 | East Landing | combat | bloodfangs-design-13 | No |
| bloodfangs-f10-r01 | The Blood Fangs | 10 | Perch | combat | bloodfangs-design-14 | No |
| bloodfangs-f10-r02 | The Blood Fangs | 10 | Brood Hall | combat | bloodfangs-design-15 | No |
| bloodfangs-f11-r01 | The Blood Fangs | 11 | Fang Root | elite | bloodfangs-design-16 | No |
| bloodfangs-f12-r01 | The Blood Fangs | 12 | The Point | boss | bloodfangs-design-17 | No |
| bloodbeacon-f01-r01 | The Blood Beacon | 1 | The Gate | gate | bloodbeacon-design-01 | No |
| bloodbeacon-f01-r02 | The Blood Beacon | 1 | Jetty | bridge | bloodbeacon-design-02 | No |
| bloodbeacon-f01-r03 | The Blood Beacon | 1 | Boathouse | combat | bloodbeacon-design-03 | No |
| bloodbeacon-f01-r04 | The Blood Beacon | 1 | Net Loft | combat | bloodbeacon-design-04 | No |
| bloodbeacon-f02-r01 | The Blood Beacon | 2 | Tide Pools | combat | bloodbeacon-design-05 | No |
| bloodbeacon-f02-r02 | The Blood Beacon | 2 | Flooded Hall | combat | bloodbeacon-design-06 | No |
| bloodbeacon-f02-r03 | The Blood Beacon | 2 | Cistern | combat | bloodbeacon-design-07 | No |
| bloodbeacon-f03-r01 | The Blood Beacon | 3 | Salt Store | combat | bloodbeacon-design-08 | No |
| bloodbeacon-f03-r02 | The Blood Beacon | 3 | Bilge Stair | combat | bloodbeacon-design-09 | No |
| bloodbeacon-f04-r01 | The Blood Beacon | 4 | Oil Room | combat | bloodbeacon-design-10 | No |
| bloodbeacon-f04-r02 | The Blood Beacon | 4 | Wick Store | treasure | bloodbeacon-design-11 | No |
| bloodbeacon-f05-r01 | The Blood Beacon | 5 | Spiral Stair | corridor | bloodbeacon-design-12 | No |
| bloodbeacon-f05-r02 | The Blood Beacon | 5 | Barnacle Hall | combat | bloodbeacon-design-13 | No |
| bloodbeacon-f06-r01 | The Blood Beacon | 6 | Drowned Chapel | combat | bloodbeacon-design-14 | No |
| bloodbeacon-f06-r02 | The Blood Beacon | 6 | Bell Buoy | combat | bloodbeacon-design-09 | No |
| bloodbeacon-f07-r01 | The Blood Beacon | 7 | Chart Room | combat | bloodbeacon-design-05 | No |
| bloodbeacon-f07-r02 | The Blood Beacon | 7 | Logbook Hall | combat | bloodbeacon-design-15 | No |
| bloodbeacon-f08-r01 | The Blood Beacon | 8 | The Undertow | elite | bloodbeacon-design-16 | No |
| bloodbeacon-f09-r01 | The Blood Beacon | 9 | Lens Store | treasure | bloodbeacon-design-17 | No |
| bloodbeacon-f09-r02 | The Blood Beacon | 9 | Weather Room | combat | bloodbeacon-design-18 | No |
| bloodbeacon-f10-r01 | The Blood Beacon | 10 | East Gallery | combat | bloodbeacon-design-19 | No |
| bloodbeacon-f10-r02 | The Blood Beacon | 10 | Storm Walk | bridge | bloodbeacon-design-02 | No |
| bloodbeacon-f10-r03 | The Blood Beacon | 10 | West Gallery | combat | bloodbeacon-design-20 | No |
| bloodbeacon-f11-r01 | The Blood Beacon | 11 | Watch Room | elite | bloodbeacon-design-21 | No |
| bloodbeacon-f12-r01 | The Blood Beacon | 12 | The Lamp | boss | bloodbeacon-design-22 | No |
| bloodziggurat-f01-r01 | The Blood Ziggurat | 1 | The Gate | gate | bloodziggurat-design-01 | No |
| bloodziggurat-f01-r02 | The Blood Ziggurat | 1 | Tip Shrine | corridor | bloodziggurat-design-02 | No |
| bloodziggurat-f02-r01 | The Blood Ziggurat | 2 | Scarab Pit | combat | bloodziggurat-design-03 | No |
| bloodziggurat-f02-r02 | The Blood Ziggurat | 2 | Dust Stair | corridor | bloodziggurat-design-04 | No |
| bloodziggurat-f03-r01 | The Blood Ziggurat | 3 | Low Vault | combat | bloodziggurat-design-05 | No |
| bloodziggurat-f03-r02 | The Blood Ziggurat | 3 | Weighing Hall | combat | bloodziggurat-design-06 | No |
| bloodziggurat-f04-r01 | The Blood Ziggurat | 4 | Embalmers | combat | bloodziggurat-design-07 | No |
| bloodziggurat-f04-r02 | The Blood Ziggurat | 4 | Canopic Store | treasure | bloodziggurat-design-08 | No |
| bloodziggurat-f05-r01 | The Blood Ziggurat | 5 | Hall of Chains | combat | bloodziggurat-design-09 | No |
| bloodziggurat-f05-r02 | The Blood Ziggurat | 5 | Jade Steps | combat | bloodziggurat-design-10 | No |
| bloodziggurat-f06-r01 | The Blood Ziggurat | 6 | Sun Court | combat | bloodziggurat-design-11 | No |
| bloodziggurat-f06-r02 | The Blood Ziggurat | 6 | Glyph Hall | combat | bloodziggurat-design-12 | No |
| bloodziggurat-f06-r03 | The Blood Ziggurat | 6 | Priest Cells | combat | bloodziggurat-design-13 | No |
| bloodziggurat-f07-r01 | The Blood Ziggurat | 7 | Mirror Hall | combat | bloodziggurat-design-05 | No |
| bloodziggurat-f07-r02 | The Blood Ziggurat | 7 | Incense Walk | corridor | bloodziggurat-design-14 | No |
| bloodziggurat-f07-r03 | The Blood Ziggurat | 7 | Gold Store | treasure | bloodziggurat-design-15 | No |
| bloodziggurat-f08-r01 | The Blood Ziggurat | 8 | The Weighing | elite | bloodziggurat-design-16 | No |
| bloodziggurat-f09-r01 | The Blood Ziggurat | 9 | Star Chart | combat | bloodziggurat-design-07 | No |
| bloodziggurat-f09-r02 | The Blood Ziggurat | 9 | Lamp Hall | combat | bloodziggurat-design-17 | No |
| bloodziggurat-f10-r01 | The Blood Ziggurat | 10 | Sky Court | combat | bloodziggurat-design-05 | No |
| bloodziggurat-f10-r02 | The Blood Ziggurat | 10 | Chain Bridge | bridge | bloodziggurat-design-18 | No |
| bloodziggurat-f10-r03 | The Blood Ziggurat | 10 | Throne Walk | combat | bloodziggurat-design-03 | No |
| bloodziggurat-f10-r04 | The Blood Ziggurat | 10 | Hanging Garden | treasure | bloodziggurat-design-19 | No |
| bloodziggurat-f11-r01 | The Blood Ziggurat | 11 | Antechamber | elite | bloodziggurat-design-20 | No |
| bloodziggurat-f12-r01 | The Blood Ziggurat | 12 | The Sun Throne | boss | bloodziggurat-design-21 | No |
| bloodneedle-f01-r01 | The Blood Needle | 1 | The Gate | gate | bloodneedle-design-01 | No |
| bloodneedle-f01-r02 | The Blood Needle | 1 | Starwalk | bridge | bloodneedle-design-02 | No |
| bloodneedle-f01-r03 | The Blood Needle | 1 | Needle Foot | combat | bloodneedle-design-03 | No |
| bloodneedle-f02-r01 | The Blood Needle | 2 | Glass Stair | combat | bloodneedle-design-04 | No |
| bloodneedle-f02-r02 | The Blood Needle | 2 | Echo Cell | corridor | bloodneedle-design-05 | No |
| bloodneedle-f03-r01 | The Blood Needle | 3 | Prism Hall | combat | bloodneedle-design-06 | No |
| bloodneedle-f03-r02 | The Blood Needle | 3 | East Span | bridge | bloodneedle-design-02 | No |
| bloodneedle-f03-r03 | The Blood Needle | 3 | Shard Isle | treasure | bloodneedle-design-07 | No |
| bloodneedle-f04-r01 | The Blood Needle | 4 | Isle Crown | combat | bloodneedle-design-06 | No |
| bloodneedle-f04-r02 | The Blood Needle | 4 | High Span | bridge | bloodneedle-design-02 | No |
| bloodneedle-f04-r03 | The Blood Needle | 4 | Hollow Hall | combat | bloodneedle-design-08 | No |
| bloodneedle-f05-r01 | The Blood Needle | 5 | Black Choir | combat | bloodneedle-design-09 | No |
| bloodneedle-f05-r02 | The Blood Needle | 5 | Lens Cell | corridor | bloodneedle-design-10 | No |
| bloodneedle-f06-r01 | The Blood Needle | 6 | Orrery | combat | bloodneedle-design-04 | No |
| bloodneedle-f06-r02 | The Blood Needle | 6 | West Span | bridge | bloodneedle-design-02 | No |
| bloodneedle-f06-r03 | The Blood Needle | 6 | Comet Isle | combat | bloodneedle-design-11 | No |
| bloodneedle-f07-r01 | The Blood Needle | 7 | Moon Isle | treasure | bloodneedle-design-12 | No |
| bloodneedle-f07-r02 | The Blood Needle | 7 | Low Span | bridge | bloodneedle-design-02 | No |
| bloodneedle-f07-r03 | The Blood Needle | 7 | Hall of Echoes | combat | bloodneedle-design-03 | No |
| bloodneedle-f08-r01 | The Blood Needle | 8 | The Gaze | elite | bloodneedle-design-13 | No |
| bloodneedle-f09-r01 | The Blood Needle | 9 | Star Vault | combat | bloodneedle-design-06 | No |
| bloodneedle-f09-r02 | The Blood Needle | 9 | Far Span | bridge | bloodneedle-design-02 | No |
| bloodneedle-f09-r03 | The Blood Needle | 9 | Nova Isle | combat | bloodneedle-design-03 | No |
| bloodneedle-f10-r01 | The Blood Needle | 10 | Nova Rise | combat | bloodneedle-design-14 | No |
| bloodneedle-f10-r02 | The Blood Needle | 10 | Thin Span | bridge | bloodneedle-design-02 | No |
| bloodneedle-f10-r03 | The Blood Needle | 10 | Needle Eye | combat | bloodneedle-design-15 | No |
| bloodneedle-f11-r01 | The Blood Needle | 11 | The Last Hall | elite | bloodneedle-design-13 | No |
| bloodneedle-f12-r01 | The Blood Needle | 12 | The Cage | boss | bloodneedle-design-16 | No |
| bloodsummit-f01-r01 | The Blood Summit | 1 | The Ring of Shards | gate | bloodsummit-design-01 | No |
| bloodsummit-f01-r02 | The Blood Summit | 1 | The Blood Summit | boss | bloodsummit-design-02 | No |
