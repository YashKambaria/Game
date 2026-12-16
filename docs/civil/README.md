# Phase 11C.0D · Field guide

Gameplay captures from Chrome at 1440 × 900 on High in an isolated Sandbox profile, with the HUD hidden. Coordinates are X and Z in metres. These sites use the existing world and add no discovery or quest requirements.

| Orchard Row · Verdant Basin (−42, 194) | South of Waystone Meadow, just west of the trail |
|---|---|
| ![Clock hall, cottage, well and pottery workshop](terrace.jpg) | ![Inside the pottery workshop](pottery.jpg) |
| ![Villager resting beside the market](portrait.jpg) | ![Produce seller under a striped canopy](grocer.jpg) |

| Sunken Court · Verdant Basin (−354, −94) | West of Amber Hollow |
|---|---|
| ![Viaduct approach, bastion and gate](ruins.jpg) | ![Stone bridge across the dry ravine](bridge.jpg) |

| Rainwood Survey (−1094, 558) | South of the Rainwood approach trail |
|---|---|
| ![Lookout with three flights of stairs](lookout.jpg) | ![Ranger and field lab](crew.jpg) |
| ![Researcher at the lab bench](chemist.jpg) | ![Explorer walking beside the boardwalk](hike.jpg) |

| Light rain outside | Under cover |
|---|---|
| ![Orchard Row in the rain](drizzle.jpg) | ![Rain beyond the laboratory glazing](rain.jpg) |
| ![Exposed temple courtyard](exposed.jpg) | ![Sheltered mill at Sedge Crossing](covered.jpg) |

The original Blender recipes are [civil.py](../../tools/environment/civil.py) and [residents.py](../../tools/creatures/residents.py). Run each from the project root with the project's Blender 4.5 Python environment. Assets use the project’s existing terms.

Local moving samples averaged 60.0 FPS over 9.4 s walking across the viaduct and 59.8 FPS over 16.5 s flying north over Orchard Row. The 95th percentile frame times were 18.3 and 18.9 ms respectively. Neither run recorded a streaming hold.
