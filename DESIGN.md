# DESIGN: BhaviOS

## Concept
The site is a robot and it runs its own operating system. Opening the page powers on a
quadruped; it checks itself, stands up, and then stays beside the visitor through every section.

Why a quadruped: the work includes a robot-dog leg prototype (2023 internship), Unitree Go2
position control, and Go2 as a team member in CoMuRoS. The published focus is **multi-robot
coordination with LLM planning**, so the copy leads with that. The quadruped is the guide, not a
claim about locomotion research.

## Inventory in one line
1 bio, 1 photo, 1 CV, 3 education, 3 experience, 7 projects, 34 skills in 9 groups, 4 papers,
1 talk, 1 patent, 3 contact channels, routes `/ /projects /skills /about /contact /project/:slug`.
No analytics, forms or integrations exist. Strongest projects: CoMuRoS, TutorBot, Poultry Patrol.

## OS identity
- **Name:** BhaviOS (Bhavish + "behaviours" + OS).
- **Mark:** four foot contacts seen from above, with the diagonal that carries a trot. After boot
  the mark is live: a dot is filled only while that foot is on the ground.
- **Voice:** short, true, plain. Boot lines name something you can see happening.

## Palette (from materials)
| Token | Value | Source |
|---|---|---|
| graphite | `#17191B` | anodised hip and leg parts |
| graphite-2 | `#23272A` | second dark plane |
| aluminium | `#D5D8D8` | machined plates, main page ground |
| aluminium-2 | `#C3C8C8` | second light plane |
| off-white | `#F0F0EC` | polymer shell, text on dark |
| signal | `#FF4A1C` | status light. Active states and key actions only |
| signal-ink | `#A82A06` | the same signal, dark enough for text on aluminium |

## Type
- **Archivo** (variable weight and width). Display sizes run at extended width; during boot the name
  is condensed and extends into place like an actuator.
- **Atkinson Hyperlegible Next** for reading text.
- **Martian Mono** for boot lines and measured values only.

## Grid
12 columns, 1440 reference, fluid side margin. Every section has its own composition. The robot is
placed by DOM: elements marked `data-stage` are slots, and the 3D camera frames the robot in
whichever slot is on screen, so CSS alone decides the composition at every breakpoint.

## Motion rules
1. Animate only to explain, guide or respond.
2. Mechanical easing: fast attack, damped settle, no bounce. `cubic-bezier(.2,.9,.2,1)`.
3. Scroll sets where the robot should be; the gait gets it there. Planted feet never move.
4. One focal movement at a time. Native scroll is never intercepted.
5. Reduced motion or "Motion off": no boot, no walking, static poses, same content.

## Boot (first visit in a session, ~5 s, any input skips)
| t | Line | On the robot |
|---|---|---|
| 0.0 | mark + status light | black room |
| 0.6 | POWER | light spreads over the folded body |
| 1.1 | JOINTS | twelve joints twitch and lock in turn |
| 1.8 | SENSORS | head lifts, lens opens |
| 2.3 | BALANCE | body levels |
| 2.7 | MEMORY | real project names load |
| 3.2 | STAND | pushes up, settles, looks at you |
| 4.2 | READY | rows travel into the header and become the navigation |

## Scroll storyboard
1. **Identity**: robot faces the visitor beside the name.
2. **Skills**: robot separates; each skill group is wired to a part.
3. **Projects**: walks station to station. CoMuRoS = team diagram and trial counts; TutorBot =
   two-handed layout; Poultry = drawing sheet with bill of materials.
4. **Balance**: push the robot, it steps to recover (hand-written controller, labelled as such).
5. **Research and About**: test-track terrain changes under it: flat, blocks, ramp, steps.
6. **Contact**: robot sits. Email is the largest thing on screen.

## Implementation notes
- `src/robot/model.js` robot geometry (built in code), `rig.js` IK, gait, poses, push recovery,
  `terrain.js` test track, `studio.js` light, `director.js` page-to-robot link.
- `src/os/` boot clock, preferences, sound, live mark, canvas mount, stills.
- Added dependency: `three` (real-time 3D). Motion uses CSS and the Web Animations API, so no
  animation library is loaded.
- `npm run build` also writes `404.html`, so direct links to project pages work on GitHub Pages.
- `?gl=off` shows the no-WebGL version.

## Assets and licences
| Asset | Source | Licence |
|---|---|---|
| Quadruped, test track, OS mark, sounds, stills | original, made for this site | yours |
| three.js | threejs.org | MIT |
| Archivo, Atkinson Hyperlegible Next, Martian Mono | Google Fonts via Fontsource | SIL OFL 1.1, texts in `public/fonts` |
| Video posters, Poultry Patrol photo | your YouTube and Google Drive links | yours |

## Measured (production build, headless Chromium, local server, laptop RTX 5060)
| | Target | Desktop 1440 | Phone 390, 4x CPU slowdown, 1.6 Mbps |
|---|---|---|---|
| LCP | < 2.5 s | 0.1 to 0.2 s | 2.2 s |
| CLS, including boot and a full scroll | < 0.1 | 0.053 | 0.005 |
| Frame rate during a full scroll | 60 / 30 | 59 to 60 | 60 (laptop GPU, not a real phone) |
| Robot code and geometry, gzipped | < 3 MB | 169 kB | 169 kB |

Gait test: 0.00 mm slip of planted feet over walking, reversing and turning; diagonal pairs only.
axe (WCAG 2.2 AA rules): no violations on the home page and two project pages.
