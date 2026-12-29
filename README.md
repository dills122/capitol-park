# Capitol Park from the David Stott

[Watch Capitol Park](https://dills122.github.io/capitol-park/) · [January snowstorm](https://dills122.github.io/capitol-park/?seed=Farwell&at=2026-01-16T22:32:02.139Z&weather=storm) · [September rain](https://dills122.github.io/capitol-park/?seed=Farwell&at=2026-09-19T00:13:54.775Z&weather=rain)

From a window high in Detroit’s David Stott Building, look across the square toward the Farwell. Watch the lamps warm up along Griswold as people head out to dinner. The clock follows Detroit time. Ordinary Hours simulates the weather and street life.

![Snow falling over Capitol Park at dusk, with the Farwell windows lit](docs/dusk.jpg)

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright).

## Leave it running

Open the [live painting](https://dills122.github.io/capitol-park/) in a recent WebGL 2 browser or build **Stott.html** below for a single offline file. **Live** follows the clock in Detroit and catches up when the tab returns to the foreground. The painting fills the window. Press **F** or use the picture icon to fit the entire composition. The adjacent fullscreen button hides the browser controls on supported devices.

The controls fade after a few seconds. Move the pointer, tap the picture or press Tab to bring them back. With the controls visible, tap the picture to pause or resume. Space works at any time while the painting has focus. Drag the timeline to visit a minute of the selected day. Press L to return to live time. D visits noon and N visits 11 PM. Reduced motion starts paused.

**Daybook** lets you change the date, visit a scheduled moment, try a different seed and override the weather. **Watch a day** travels from local midnight through the evening in 90 seconds, while the street moves at its natural pace. Select **Stay here** to continue at normal speed or **Live** to return to now. The tour condenses the weather and shows one flock in real time. Its traffic illustrates the changing pace of the street. Use the timeline or Daybook to see the exact cast at a particular moment.

## At the window

Drag the painting or use arrow keys to look left, right, up and down. Use the scroll wheel, pinch, + and − or the lower right controls to zoom. Press 0 or the crosshair to return to the original view. These work while paused and in full view. The turn is limited to about 3.4° sideways and 1.9° vertically, with up to 1.17× magnification. The lens crops in as needed to keep every corner in the painting. The eye stays at the Stott window. One perspective transformation covers the whole scene after depth testing, so a turning view cannot reveal scenery outside the painted frame or behind a building.

Each visit starts muted. Press M or tap the speaker. The small arrow next to it opens separate Music and City sliders, initially 30% and 33%, and a next-piece button. Only the levels are remembered when local storage is available. Audio is decoded on demand and fades out when the tab is hidden. Pausing the view fades away passing vehicles and prevents new rail sounds, leaving music, rain and the steady city audible. M mutes everything.

The first piece follows the light. Warm Stone and After Eleven then alternate with gaps for just the view and city. The audio clock stays at normal speed in the tour and when scrubbing. The music stays in the room as you turn. Distant tires follow the admitted vehicle routes and a faint group murmur follows the walkers. Air and rain are closer to the window. This is a designed soundscape, with no live recordings from the Stott.

## Weather scenes

In Daybook, **Quiet rain** visits a September evening as the streetlights come up. **Snowstorm** visits dusk in January. Both run at regular speed, respect reduced motion and leave the current seed and sound settings alone. **Live** returns to Detroit time with the weather setting from before the scene. Use the Weather menu to apply rain, light flurries or a snowstorm to any date instead.

The same effects accompany scheduled showers. The longer midwinter showers can build into storms. Wind, drifting flakes and sound use a shared real-time clock even during Watch a day. The tour still compresses the arrival and departure of showers. The two weather scenes are interpretations of the summer model. Rain reflections are sampled from the painted lights.

Storm intensity controls snow cover. At build time the day and night depth maps locate roofs and pavement in metres. Snow banks against raised edges and gathers around vents. Cleared walks connect the plaza, shop entrances and both sides of State. Tire marks follow both turns onto Grand River. The road straight ahead stays snowier. Moving cars still use the original routes. The lighting changes with the scene. Tracks are painted suggestions of traffic, with no history of individual steps or persistent accumulation. Parked cars and plant geometry keep their original shapes.

## Ordinary Hours

The player embeds ordinary-hours 0.3.0-alpha.7. The first visit requests a persistent seed through openSeed with the dedicated key capitol-park.stott.v1. If IndexedDB is blocked the engine keeps a page-only seed. Daybook overrides last for one visit. Use the same browser and origin for continuity. File storage policies vary, so keep a copy of the seed to reproduce a view elsewhere.

The date in America/Detroit sets the plan. Each createWorld plan covers the actual 23, 24 or 25 hours between two local midnights. It schedules commutes, meals, flocks, weather and recurring dispatches. Each walker or vehicle checks the dispatch at entry, including on a trip begun the previous day. Only five plans are retained. The cast uses absolute elapsed seconds so a change in local offset does not teleport a vehicle. Sunrise and sunset are solar estimates for the park. Seasonal transitions shape the light, foliage colour and likelihood of snowfall. Weather is invented from the seed. No network, location permission or live feed is used.

For a repeatable visit, append **?seed=Farwell&at=2026-08-06T16:00:00Z&still** to the file URL. Supply an ISO instant with Z or an explicit UTC offset. Remove still for motion or use tour for the 90-second preview. The weather parameter accepts auto, clear, rain, snow or storm. The two hours that share a label on the autumn clock change can be addressed by offset or separately using the slider.

## The view

The camera sits about 58 metres up, facing the Farwell across Capitol Park. The Albert frames Griswold at the right and State Street runs up the left. This is an interpretation of a summer day and blue hour. The map anchors the block, with artistic latitude in the skyline, roof equipment, lighting, planting and furniture.

The base scene is a pair of 1920 × 1080 Cycles renders painted with the Park lights finish. Each lighting state has its own depth image to hide moving geometry behind branches, lamps, buildings and parked cars. The viewer draws both sets of occlusions during a dissolve so the changing canopy can reveal and hide walkers gradually. The daylight render also supplies a grid of sunlight visibility for moving people and vehicles. These resources are embedded in the player. The browser draws the moving 3D models with WebGL and keeps brush positions on the buildings fixed.

The model has 23 year-round walkers, four additional winter walkers and 13 moving vehicles on eight paths. In winter the walkers wear coats, scarves and knit hats. Short daylight hours have less influence on foot traffic near the shops. A scheduled midwinter shower reduces walk departures by 13%, compared with 40% in summer. The additional trips can begin between 7 am and 10 pm Detroit time. The numbers are estimates for this painting. Weather overrides leave trip decisions intact. Some are behind buildings or outside the frame. Cars slow into turns. Steps use planted feet and a two-segment knee solve. The flock follows a three-dimensional flight path. Window clusters come on at different times. Seasons are colour and atmosphere treatments on the same summer architecture and landscaping. The parked cars, people seated at the cafés, foliage geometry and shadows on the buildings are part of the painted backgrounds.

## Build and check

The included renders are ready to use. Run the following in this folder with Node 22 or newer and cwebp installed. The browser checks and repaint step use Chrome. The optional film capture needs ffmpeg with libx264.

```sh
npm ci
npm run build
npm test
npm run test:page
```

The [Pages workflow](.github/workflows/pages.yml) builds on pull requests and pushes to `main`. It runs the calendar and route checks and opens the staged page in Chrome before deployment. Only the standalone painting ships as `index.html`. The full local suite adds extended motion, controls and offline audio checks. Use `npm run test:page -- https://dills122.github.io/capitol-park/` to check the deployed site.

Optional film commands are `npm run film:tour` and `npm run film:sound`.

The calendar checks cover an entire Detroit year, both clock changes, seed replay and the accelerated preview. The offline Chrome checks cover live time from another time zone, midnight, storage fallback, the controls and phone layouts. The route check samples an hour in tenths of a second, measuring spacing between walkers and cars and testing the stance phase of the walk cycle. It checks route clearance against nearby vertices in the supplied GLB, adjusts for moved objects with window/placement.json and checks recycling points against the rendered depth field. This is a sample of the geometry. It cannot prove continuous collision avoidance. The browser tests exercise the controls, sample two fixed parts of the picture at quarter-second intervals over 22 seconds in each light and midway through a dissolve, check for ongoing street movement and compare the first and replayed frames.

The live tests compare the brightness of cleared sidewalks, untouched snow, both turns, the street ahead, roofs and masonry at noon, dusk and night. The view tests check the lens bounds, mouse, keyboard and simulated touch, exact reset, saved levels, muting and visibility changes. The audio tests render the same Web Audio graph offline, checking both sliders, headroom, the weather and quiet periods. The optional film:sound script uses ffmpeg with AAC and libx264 to record two 30-second scenes, Quiet Rain with the default mix and Snowstorm with city effects alone. For listening outside the player, Quiet Rain is raised 17 dB and the much quieter effects-only Snowstorm is raised 26 dB. Use `npm run film:sound -- --snow-only` to record just Snowstorm. Set FFMPEG to select the encoder.

## Change the painting

Edit code/look.js for the lens, code/listen.js for audio controls and code/sound.js for mixing. The build embeds the MP3 files in code/sounds. Edit code/park.js for the seeded schedule and solar timing, code/atmosphere.js for weather and twilight, code/surfaces.js for the coverage masks, code/tools/window-snow.js for snow depth and drifts, and code/flock.js for the birds. Edit code/routes.js for paths and timing and code/walkers.js for the winter and regular cast, code/street-cast.js for the moving geometry and code/street-light.js for its light. Then run `npm run build`. Use `npm run paint` to repaint both backgrounds after changing code/finishes.js or code/paint.js.

To rebuild the architecture or sunlight, use Python 3.11 with bpy 4.5.18 and numpy 1.26.4. The inputs are the June GLB, data/plan.json, atelier.py, streetscape.py, summer.py and patina.py. The summer module builds the daytime façades, canopy and planting beds. The patina module adds the daylight details on the Farwell, shop windows, rooftop vents, streets and garden edges. Its colours and fan geometry match the June model. If you re-export the model, check the fittings at the right edge and the ironwork in the middle of the picture. The short brush marks in code/finishes.js are baked into the daylight layer before playback. The sunlight and flowering plants are an interpretation of summer in the park. Keep both renders at 1920 pixels wide and use the same camera in the renderer, player and route test. Add --cpu for a CPU render.

```sh
python atelier.py --window-plate --prefix window/night --width 1920 --samples 48 stott
python atelier.py --window-plate --sun --prefix window/day --width 1920 --samples 56 stott
npm run paint
npm test
```

The object names in atelier.py are specific to this GLB. If the model changes, check which parked cars, pedestrians and seats to keep in the background. Each render writes its own depth field. The 1920-pixel daytime render also writes the sunlight grid. To update only daylight, run the daytime render command followed by `npm run paint -- --day`. Use `npm run film -- --day` to record only the daylight clip. Run `node code/tools/window-compare.mjs before.jpg after.jpg Compare.html` on two frames captured at the same instant for a portable comparison. The slider can show the entire view or aligned crops of the Farwell and plaza.

## Credits

OpenAI Sound generated two original instrumental pieces, the breeze, rain on the sill and winter wind for this window. The daylight recording was trimmed and joined, and the two tracks were level matched and faded. The window effects were filtered, gain adjusted and crossfaded into loops. The storm softens distant traffic. Rain brings in a separate wet tire hiss along the car routes. A subtle delayed reflection follows the street mix across the square. The street wash, rain, road, terrace and rail layers reuse the original Sound effects from the Library Street project with new spatial mixing and filtering.

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under ODbL. The plan and map extracts are in data. The bundle includes Ordinary Hours under MIT and Cormorant under the SIL Open Font License. Three.js and the Open All Night brushes retain their notices in code/vendor/three/LICENSE and code/LICENSE-open-all-night.txt. The paper and pastel finish is adapted from Library Street. The model builds on the Capitol Park handoff and supplied architectural references.
