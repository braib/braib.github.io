# DESIGN: the lab

## Concept
The site is a robot lab in daylight, seen from above. The page scrolls, and the lab goes on: robots work on the
same floor that the text stands on. Every project has its own working scene, and visitors can take over.

- **Voice:** short, plain and true. Say what the robot does, not how impressive it is.
- **Honest labels:** simulation and real robots are always told apart. Numbers made up for an animation are
  called that on the page. Facts come from the CV, the papers and the project reports.

## Pages
| Address | What it is |
|---|---|
| `/` | Hero with three robots, projects, videos, research, skills, about, contact |
| `/project/...` | Nine projects. Each opens with a scene to play with |
| `/cv` | Opens the PDF |
| `/projects /research /publications /skills /about /contact` | Old addresses. They go to that part of the home page |
| anything else | "No robot lives here" |

CoMuRoS, TutorBot, Poultry Patrol, Hexapod and Omni also have a story that plays as you scroll.

## Look
Floor `#e4e4e0`, ink `#15171c`, robots in clear colours (see `src/floor/paths.js`). **Archivo** condensed for
headings, **Atkinson Hyperlegible** for reading. Project titles are painted on the floor.

## Rules for scenes
- A scene loads only when it is near, and stops drawing when it is off screen or nothing moves.
- Wheels and feet do not slide. Arms use real inverse kinematics.
- Reduced motion: still pictures, same content. No WebGL: the text stays, without the scene.
- Each scene can be used with a mouse, by touch and with the keyboard where there is something to control.

## Code map
- `src/App.js` addresses. `src/floor/index.jsx` pages and their titles.
- `src/floor/*.jsx` pages and shared parts: `Scene` (interactive hero), `Story` (scroll story), `Room` (scene
  behind text), `Parts` (menu, films, footer), `Firsts` (the four early projects).
- `src/floor/scenes/` the 3D scenes. `world.js` is the shared base: camera, light, floor, drawing loop.
- `src/robot/` part builder and the robot dog used by the scenes.
- `src/data.js` project facts, `src/content.js` texts, `src/floor/clips.js` videos.
- `public/robots/` 3D models made with `tools/urdf_to_web.py`.
- `npm run build` also writes `404.html`, so direct links work on GitHub Pages.

The earlier site (BhaviOS) is kept outside this project in `../old-site-backup`.

## Licences
Hexapod body by MakeYourPet, MIT (text in `public/robots/LICENSE-hexapod.txt`), three.js MIT, lucide icons ISC, fonts SIL OFL 1.1 (texts in `public/fonts`).
