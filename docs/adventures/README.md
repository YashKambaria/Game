# Multi-transformation adventures

Open **M → Pin optional challenge** to follow an adventure. The pin follows each new objective until you place a different pin. Press **E** as Wolf for scent and **G** to interact.

| The Forgotten Temple · 400 XP | The Lost Expedition · 600 XP |
| --- | --- |
| ![Wolf defending Mira at the opened gate](temple-fight.jpg) | ![Human beside the repaired bridge](expedition-span.jpg) |
| ![Mira arrives at the wagon](temple-safe.jpg) | ![Eagle beside the expedition journal at Cloud Bastion](expedition-journal.jpg) |

These are Chrome gameplay captures. The test profiles start with earned-form fixtures at the sites. The adventures, including their intermediate reloads, use keyboard controls. With Chrome, Playwright Core and the Vite dev server available, run:

```sh
node --experimental-strip-types --test tests/adventures.mjs
GAME_URL=http://127.0.0.1:5176 node tests/browser-adventures.mjs temple
GAME_URL=http://127.0.0.1:5176 node tests/browser-adventures.mjs expedition
```

The new props and moving collision meshes come from the original Blender recipe in [adventures.py](../../tools/environment/adventures.py). The settlements, explorer, wildlife and tower reuse local WildMorph assets.
