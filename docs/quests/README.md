# Phase 11C.1.2 · Village route

Open **J**, accept a quest and follow the gold star. On the map, **Quest objective** centers the target independently of your personal waypoint. Use **Show hint** and **More help** for directions. Interact as Human with **E**.

| Quest | Route | XP |
| --- | --- | ---: |
| Orchard Harvest | Walk south to Orchard Row. Ask the merchant, pick five apples and return. | 150 |
| Broken Well | Ask the villager, take rope from the pottery workshop and tie it at the well. | 250 |
| A Borrowed Heartbeat | At level 2, free the hare west of camp. Stay clear of wolves and release it at camp. | 350 |
| Ranger’s Request | Read the note by the campfire, observe live wildlife with **O** and file the report at the fire. | 550 |
| Silent Mill | At Sedge Crossing, enter via the south ramp. Read the ledger, open the chest, stop the wheel if running, fit the pin and restart the wheel. | 450 |

## Progression budget

Each level costs 100 × current level. Cumulative XP for level L is 50 × L × (L − 1). Start as Human at level 1. Rabbit requires level 2 (100 XP), Wolf level 5 (1,000 XP) and Eagle level 7 (2,100 XP). Each permanent unlock still requires its [shrine trial](../trials/README.md).

The first four quests give 1,300 XP. The starting clearing adds 50. Visit the Ancient Ruins north of camp once and complete Agility (+250) and Instinct (+500) to reach 2,100 before Freedom (+750). This ignores other discoveries and sighting XP. Save the mill trip for flight, or do all five quests and the first two trials for 2,500 XP without counting discoveries.

The existing save keeps earned amounts and unlocks. Eleven archived quests leave the journal and compass. Unfinished archived objectives are stored separately. Active village objectives retain their IDs and use updated destinations. Completed quests never pay again.

## Verification

Run `node --experimental-strip-types --test tests/quests.mjs` and `npm run build`. With [isolated Playwright](../shifting/README.md#repeat-verification), run the following against the actual development and preview ports.

```sh
cp tests/browser-quests.mjs tests/browser-village.mjs "$QA/"
GAME_URL=http://127.0.0.1:5176 node "$QA/browser-village.mjs"
GAME_URL=http://127.0.0.1:5176 PREVIEW_URL=http://127.0.0.1:4186 node "$QA/browser-quests.mjs"
```

Set `QUEST_GALLERY` to capture screenshots. The Chrome test uses the Human form, developer relocation between sites, movement controls inside the mill, real interactions, save reloads and optional production tracking checks. It does not walk every connecting trail.
