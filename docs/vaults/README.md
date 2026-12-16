# Optional field challenges

Open **M → Pin optional challenge** to set a normal waypoint. Each reward is available once per Adventure save. You can return after unlocking the appropriate form.

| Site | How to play | XP |
| --- | --- | --- |
| [Briar Below](rabbit-entry.jpg) · −164, −47 | As Rabbit, crouch with C under the roots, jump the obstruction with Space and crouch again. Use G in the [chamber](rabbit-chamber.jpg) to [open the chest](rabbit-reward.jpg). Reverse the route to leave. | 100 |
| [Lost Caravan](wolf-trail.jpg) · −62, −176 | As Wolf, press E beside the wagon. Follow the violet trail between the tents, press G to [dig up the medicine](wolf-cache.jpg), then G at the wagon to return it. | 150 |
| [Cloud Bastion](eagle-approach.jpg) · −300, −609 | Fly north through the open bay as Eagle, brake with S and press L over the [landing circle](eagle-landing.jpg). Shift to Human, press G at the winch to lift the [gate](eagle-blocked.jpg), then G at the [chest](eagle-reward.jpg). | 200 |

The original meshes share the Sedge timber recipe, coffer and lever. Run `tools/environment/vaults.py` with Blender Python 4.5 from the project root, then `node tools/environment/pack-vaults.mjs` for the compressed GLB. Static collision uses exported geometry. The grille has a movable blocking collider.

Run `node --experimental-strip-types --test tests/vaults.mjs`. For Chrome, copy `tests/browser-vaults.mjs` into the [Playwright environment](../shifting/README.md#repeat-verification) and run with one argument per attempt (`rabbit`, `wolf`, `eagle`). Set GAME_URL to the development server and optionally VAULT_GALLERY to a screenshot directory. Each isolated profile starts with unlocked forms and a saved approach position, including an airborne approach for Eagle. The script uses controls to complete the challenge, retries the reward, reloads and checks the receipt.
