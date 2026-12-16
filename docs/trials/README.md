# Shrine trials

In **J**, choose a trial and select **Track trial**. Alternatively, open **P**, select an eligible locked form and choose **View shrine trial** to track it and read the instructions. Close the journal and follow the gold star north from the clearing to the ring inside the Ancient Ruins. Stand on the ground as Human and press **E**. You have two minutes of play time. Opening the collection, map or journal pauses the clock.

| Challenge | How to finish |
| --- | --- |
| [Agility](Agility.jpg) | Sprint straight ahead with Shift + W. Press Space at the first hoop and release W over the log. On landing hold C + W through the stump tunnel into the crystal hollow. |
| [Instinct](scent.jpg) | Press E, follow the amber trail west through two fragments, then jump a few strides before the log. Turn north toward the last fragment. Collect each with scent active. Press E again after cooldown if needed. |
| [Freedom](glide.jpg) | Hold Space through the first ring, release it and press G. Glide through the second ring. Brake with S and press L over the Sunspire terrace. Wait for the perch. |

**T** starts the current course over. **V** cancels. Leaving the valley course, landing early or running out of time returns you to the shrine. Press **E** there to try again. Winning returns you as Human too. Select the earned form with **Q** or its number key. Each permanent unlock and its XP are awarded once. Follow the [local route](../quests/README.md#progression-budget) to earn all three.

## Implementation

- `src/game/trials/course.ts` defines the ordered gates. Each fixed step tests the current gate against form, position and actual movement. The leap checks upward motion and clearance. The tunnel uses the existing rabbit collider. The glide needs 0.35 seconds of continuous gliding. A normal ground landing cannot substitute for a perch.
- `src/stores/trials.ts` handles idle, seeking, running, failed and won states. `Player.tsx` places the borrowed form at a collision-checked start using the same Rapier body and collider. Returning restores the original Human pose, shrine position, all five [resources](../resources/README.md) and the stamina recovery timer. The shrine stands in resident, static terrain. A future movable shrine would need fresh clearance checks on return.
- Only the next gate replaces the normal tracked marker. Custom waypoints stay independent. Trial actions cannot complete quests or spend shift energy. Developer unlock preview prevents trial entry and completion. Form selection, developer refill and relocation are blocked during an attempt.
- The existing `primal.progression.v1` save stores the trial ID, permanent unlock and `trial:<species>` receipt together. Lifetime receipts determine level and remainder under the new curve. The old map and quest records remain valid. Borrowed forms and partial courses stay in memory. Reloading returns you to camp as Human. Use a single browser tab with local storage enabled.

## Historical verification before the quest archive

Run `npm test`, `npm run build` and the development server. Use the [isolated Playwright setup](../shifting/README.md#repeat-verification) and the actual development port.

```sh
cp tests/browser-trials.mjs "$QA/"
GAME_URL=http://127.0.0.1:5176 node "$QA/browser-trials.mjs"
```

Set `TRIAL_GALLERY` to a writable screenshot directory. Chrome uses a fresh context and keyboard and journal controls. It reads development telemetry for timing and assertions. It reloads to check persistence and return to camp between outings. The route does not use developer unlocks, relocation, energy refill or injected XP. The script assumes the initial camera heading and a responsive desktop browser.

### Phase 7B results

- 83 Node tests passed, including gate order, failed attempts, ability and location checks, migration, duplicate receipts and the campaign budget. The TypeScript and Vite production build passed. The existing engine and physics size warning and Rapier initialization warning remain.
- The [production journal](journal.jpg) was checked from the locked form selector. Entry, pause and cancellation worked in preview. With the developer override enabled, the shrine refused entry. During an attempt the override was disabled.
- Separate developer-assisted course tuning used seeded XP and relocation to the shrine. The older quest, progression and navigation suites also use test helpers. These checks passed separately from the fresh-save route.
- Fresh Chrome playthrough passed from level 1 through all three permanent unlocks. Agility paid exactly 250 XP. The first forest XP arrived later on foot. The campaign reached 4,500 XP before Freedom and 5,250 after it. Reloading mid-course discarded the loan. Cancellation and retry worked. Flying out of bounds restored the shrine position, Human body and collider, stamina and energy without changing the save. All three earned forms worked after reload. No browser errors were recorded.

The development run used headless desktop Chrome at 1440 × 900 on High. The streaming monitor recorded the last 240 frames at each completion, about four seconds per sample. These are short local samples and include the end of the course.

| Course | Mean FPS | p95 frame time | p99 frame time |
| --- | ---: | ---: | ---: |
| Agility | 60.0 | 18.1 ms | 18.6 ms |
| Instinct | 60.0 | 17.9 ms | 18.5 ms |
| Freedom | 60.0 | 18.0 ms | 18.5 ms |
