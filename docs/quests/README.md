# Phase 7A · The first oath

Open **J** and accept **The Silent Ring**. From camp, follow the trail north, then northwest to the stone arch. Stand near the ring and press **E** when prompted. Its words remain in the completed journal entry. **J** or **Escape** resumes play. Click the landscape to recapture the mouse.

Accepting a quest tracks it. All accepted quests advance even when untracked. The gold star shows the first unfinished objective of the current stage. On the map, click **Quest objective** to center it. The cyan personal waypoint stays independent. Both show straight-line guidance, so follow paths around water and cliffs.

[Journal](journal.jpg) · [Shrine inscription](shrine.jpg) · [Map and objective](map.jpg)

| Quest | Requires | Route | XP |
| --- | --- | --- | ---: |
| The Silent Ring | Level 1 | Ruins → ring inscription | 150 |
| A Borrowed Heartbeat | Level 2 and The Silent Ring | Forest and lake in either order → ring | 250 |
| The Sunward Oath | Level 3 and A Borrowed Heartbeat | Waystone Meadow → Court of the Sun | 450 |
| Three Shadows | Level 4 and The Sunward Oath | Mountain Ridge → ring | 500 |
| The River’s Memory | Level 1 | Falls → campfire | 200 |
| Under the Elderwood | Level 2 and The Silent Ring | Western grove → cavern → crystals | 400 |
| Above the Silverflow | Level 2 | West approach → arch deck → east bank | 350 |

## Progression budget

The cumulative thresholds are 100 XP for level 2, 1,703 for level 5 and 11,106 for level 10. With a fresh save, the clearing and ruins earn 100 before the first interaction. The main story pays 1,350 XP. Its seven landmarks including the clearing plus Verdant Basin add 500, reaching 1,850. No animal form is necessary.

All seven quests pay 2,300. With 11 distinct route landmarks and the Basin, the route yields 3,000 before incidental discoveries. Even counting all 26 landmarks and four regions, the current theoretical ceiling is 4,200, leaving 6,906 to level 10.

There are no configured trial rewards yet. One future budget would give the Rabbit and Wolf trials 250 and 500 XP respectively. That would still leave 6,156 XP at full exploration, or 7,356 on the seven-quest route. Ten further pre-Eagle adventures averaging 750 XP would bring that route to 11,250. Tune these future rewards in their definitions and exclude the Eagle trial itself from eligibility calculations. Phase 7A leaves the curve, trials and form gates unchanged.

## Implementation

- `src/game/quests/catalog.ts` uses stable quest and objective IDs. Stages execute in sequence. Within a stage, objectives run in parallel. Reuse world anchors and specify interaction radii in metres.
- `engine.ts` handles accept, track, discovery, position, interaction and ability events. A stage can require a fresh visit or checkpoint. Only discovery objectives credit older landmark receipts. Creature requirements check the current form. No trial definitions ship here.
- `src/stores/quests.ts` binds events to the game. Grounded movement checks only live zones. Successful action changes supply ability events. Developer unlocks pause quest progress and XP.
- `primal.progression.v1` stores active objective IDs and one optional tracked quest. Completion comes from the existing `quest:<id>` XP receipt, written alongside the updated log. Pre-quest saves start with an empty log and keep all existing records. Use a single tab. Browser storage is local and simultaneous edits from multiple tabs can overwrite active progress.

## Verification

Run `npm test` and `npm run build`. With [isolated Playwright](../shifting/README.md#repeat-verification), run the following against the actual development and preview ports.

```sh
cp tests/browser-quests.mjs "$QA/"
GAME_URL=http://127.0.0.1:5176 PREVIEW_URL=http://127.0.0.1:4186 node "$QA/browser-quests.mjs"
```

Set `QUEST_GALLERY` to capture screenshots. The Chrome test uses the Human form, developer relocation between sites, movement controls on the bridge, real interactions, save reloads and production tracking checks. It does not walk every connecting trail.
