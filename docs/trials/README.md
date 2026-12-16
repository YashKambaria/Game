# Shrine trials

Open **J**, choose a trial and select **Track trial**. Follow the gold star to the ring at the Ancient Ruins north of camp. Press **E** beside it as Human. Each attempt lends you the form for up to three minutes. Open the journal to pause and review the steps.

| Trial | Level | XP | How to finish |
| --- | --- | --- | --- |
| Rabbit · Agility | 2 | 250 | Sprint north immediately with Shift + W. Press Space at the gold ring, release W over the trunk, then hold C + W between the roots. Jump the second log and crouch through the stump. Hide at the crystal for six uninterrupted seconds. |
| Wolf · Instinct | 5 | 500 | Press E and follow the amber scent south. Lunge with Shift + Z or bite with Z to hunt the moving rabbit. Stay in the clearing and survive the rival for 40 seconds or defeat it with bites. |
| Eagle · Freedom | 7 | 750 | Hold Space to launch. Fly north through the canyon at 7–17 m. Use C to descend and S to brake. Right-click to focus, aim at the moving rabbit and right-click again for a hunting dive. Climb above 15 m and press L over the gold perch. |

**T** restarts immediately. **V** cancels. After failure press **E** at the shrine to try again. Attempts have no retry limit. The shrine restores your Human body and resources. Only a win grants the permanent form and its one-time XP receipt. Reloading abandons an unfinished attempt.

## Focused Chrome checks

Use the [isolated Playwright setup](../shifting/README.md#repeat-verification) with the development server running. Each fresh browser context starts with a level-7 XP fixture and only Human unlocked. The script walks to the shrine, plays one course with keyboard and mouse controls, and checks the unlock and reward after reload. Run each species separately.

```sh
cp tests/browser-trials.mjs "$QA/"
GAME_URL=http://127.0.0.1:5176 node "$QA/browser-trials.mjs" rabbit
GAME_URL=http://127.0.0.1:5176 node "$QA/browser-trials.mjs" wolf
GAME_URL=http://127.0.0.1:5176 node "$QA/browser-trials.mjs" eagle
```
