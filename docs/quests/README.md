# Phase 11C.1.1 · Village quests

Open **J** and accept **Orchard Harvest**. Follow the gold star south past Waystone Meadow to Orchard Row. As Human, press **E** near the merchant, then beside each marked bush. Return to the merchant with five apples. Open the active entry and choose **Show hint** or **More help** for directions.

**The Silent Ring** is optional. From camp, follow the trail north, then northwest to the stone arch. Stand near the ring and press **E** when prompted. Use the verse in the journal to activate three seals. Mistakes reveal stronger hints. **J** or **Escape** resumes play. Click the landscape to recapture the mouse.

Accepting a quest tracks it. All accepted quests advance even when untracked. The gold star shows the first unfinished objective of the current stage. On the map, click **Quest objective** to center it. The cyan personal waypoint stays independent. Both show straight-line guidance, so follow paths around water and cliffs.

[Journal](journal.jpg) · [Shrine inscription](shrine.jpg) · [Map and objective](map.jpg)

| Quest | Requires | Route | XP |
| --- | --- | --- | ---: |
| Orchard Harvest | Level 1 | Merchant → five apples → merchant | 100 |
| Broken Well | Level 1 | Villager → pottery workshop rope → well | 150 |
| Across the River | Level 1 | Worker → three workshop planks → Sedge bridge | 200 |
| Missing Supplies | Level 1 | Villager → wagon parcel → villager | 250 |
| Silent Mill | Level 1 | Worker → Sedge mill chest → drive pin → lever | 300 |
| Ranger’s Request | Level 1 | Rainwood ranger → observe wildlife with O → lab researcher | 350 |
| The Silent Ring | Level 1 | Read verse → solve sky seals | 150 |
| A Borrowed Heartbeat | Level 2 and The Silent Ring | Free the hare → avoid wolves → release at camp | 250 |
| The Sunward Oath | Level 3 and A Borrowed Heartbeat | Sunken Court → align both mirrors → activate altar | 450 |
| Three Shadows | Level 4 and The Sunward Oath | Orchard Row → compare testimony and wagon → identify escape route | 500 |
| The River’s Memory | Level 1 | Sedge mill → ledger → chest → stop and repair runner → restart wheel | 200 |
| Under the Elderwood | Level 2 and The Silent Ring | Moonstone Cavern → choose passage → open chamber | 400 |
| Above the Silverflow | Level 2 | West approach → jump two spars → east bank | 350 |
| The Smallest Scout | Level 2 and Agility | West trail → crouch as Rabbit → camp | 750 |
| The Pack’s Reply | Level 5 and Instinct | Track as Wolf at camp → west trail → howl at the ruins | 800 |
| The Long Road Home | Level 3 | Waystone Meadow → southwest bend → Court of the Sun → camp | 900 |

## Progression budget

Each step costs `progression.base × current level`. With the default base of 100, cumulative XP at level L is 50 × L × (L − 1). The sixteen quests pay 6,100 XP in total. Without ancient puzzles, the six village quests give 1,350 XP. Agility and Instinct add 750 XP. The Smallest Scout, The Pack’s Reply, The Long Road Home and Above the Silverflow bring the total to 4,900 XP, enough for Freedom. This shorter route needs six quests, six landmarks, one major region and the first two trials to qualify for Eagle.

| Milestone | Additional XP | Lifetime XP |
| --- | ---: | ---: |
| Discover the clearing and ruins, qualifying for Rabbit | 2 × 50 | 100 |
| The Silent Ring and Agility | 150 + 250 | 500 |
| Ancient Forest and The Smallest Scout, qualifying for Wolf | 50 + 750 | 1,300 |
| Crystal Lake, A Borrowed Heartbeat and Instinct | 50 + 250 + 500 | 2,100 |
| The Pack’s Reply | 800 | 2,900 |
| Verdant Basin, Waystone Meadow and Court of the Sun | 150 + 2 × 50 | 3,150 |
| The Sunward Oath and The Long Road Home, qualifying for Eagle | 450 + 900 | 4,500 |
| Freedom | 750 | 5,250 |

Accept A Borrowed Heartbeat before scouting. Restore the mirrors at Sunken Court northwest of camp. The separate courier route still uses the southern Court of the Sun. The other four quests offer alternative XP. No reward needs repeating.

## Implementation

- `src/game/quests/catalog.ts` uses stable quest and objective IDs. Stages execute in sequence. Within a stage, objectives run in parallel. Reuse world anchors and specify interaction radii in metres.
- `engine.ts` handles accept, track, discovery, position, interaction and ability events. A stage can require a fresh visit or checkpoint. Only discovery objectives credit older landmark receipts. Creature requirements check the current form. A challenge can also require a completed [shrine trial](../trials/README.md).
- `src/stores/quests.ts` binds events to the game. Grounded movement checks only live zones. Successful action changes supply ability events. Developer unlocks pause quest progress and XP.
- `primal.progression.v1` stores active objective IDs, branch choices, hint attempts and one optional tracked quest. Old active quests retain acceptance and tracking. Obsolete steps drop out on load. Completion comes from the existing `quest:<id>` XP receipt, written alongside the updated log. Pre-quest saves start with an empty log and keep all existing records. Use a single tab. Browser storage is local and simultaneous edits from multiple tabs can overwrite active progress.

## Verification

Run `node --experimental-strip-types --test tests/quests.mjs` and `npm run build`. With [isolated Playwright](../shifting/README.md#repeat-verification), run the following against the actual development and preview ports.

```sh
cp tests/browser-quests.mjs tests/browser-village.mjs "$QA/"
GAME_URL=http://127.0.0.1:5176 node "$QA/browser-village.mjs"
GAME_URL=http://127.0.0.1:5176 PREVIEW_URL=http://127.0.0.1:4186 node "$QA/browser-quests.mjs"
```

Set `QUEST_GALLERY` to capture screenshots. The Chrome test uses the Human form, developer relocation between sites, movement controls on the bridge, real interactions, save reloads and production tracking checks. It does not walk every connecting trail.
