// Robot dog: twelve joints, trot gait. An original illustration, not a product.
import * as THREE from 'three';
import { HALF, M, Part, clamp, createKit, ramp } from '../kit';
import { BaseRobot, JointLamps, createGauge, createRegistry, homing } from '../common';
import { PLUG, createBay } from '../bay';
import { DIM, LEGS, POSES, Rig } from './dogRig';

const JOINTS = LEGS.flatMap((l) => ['ABD', 'HIP', 'KNEE'].map((j) => `${l.id} ${j}`));

function build(lite) {
  const kit = createKit({ lite });
  const { mats, seg, box, cyl, lathe, tube, plate, poly, fillet, circle, linkShape, screwHead, screws, ringPts, actuator, label, loft } = kit;
  const root = new THREE.Group(); // body frame
  const { reg, systems } = createRegistry();
  let packGauge;
  const mount = (part, dir, parent = root) => {
    const g = part.build(mats);
    parent.add(g);
    return reg(part.system, g, dir);
  };

  // =====================================================================
  // CHASSIS: two pocketed side rails, bulkheads, four abduction actuators
  // =====================================================================
  {
    const c = new Part('frame');
    const rail = fillet([[-0.148, -0.04], [0.148, -0.04], [0.158, -0.02], [0.158, 0.024], [0.14, 0.038], [-0.14, 0.038], [-0.158, 0.024], [-0.158, -0.02]], 0.006);
    const tri = [[-0.13, -0.028, -0.082, -0.028, -0.13, 0.02], [-0.068, -0.028, -0.068, 0.026, -0.116, 0.026]];
    for (const k of [0, 1]) for (const [ax, ay, bx, by, cx, cy] of tri) {
      const f = k ? -1 : 1;
      const pts = [[ax * f, ay], [bx * f, by], [cx * f, cy]];
      rail.holes.push(fillet(pts, 0.005, THREE.Path));
    }
    rail.holes.push(fillet([[-0.052, -0.026], [0.052, -0.026], [0.052, 0.024], [-0.052, 0.024]], 0.007, THREE.Path));
    for (const s of [-1, 1]) {
      c.add('alu', plate(rail, 0.005), M(0, 0, s * 0.068));
      screws(c, [[-0.146, 0.028], [-0.146, -0.031], [0.146, 0.028], [0.146, -0.031], [-0.06, 0.032], [0.06, 0.032], [-0.06, -0.034], [0.06, -0.034]].map((p) => [p[0], p[1], s * 0.0705]), [s * HALF, 0, 0]);
    }
    for (const s of [-1, 1]) {
      // bulkhead
      const bh = fillet([[-0.062, -0.042], [0.062, -0.042], [0.066, 0], [0.062, 0.04], [-0.062, 0.04], [-0.066, 0]], 0.01);
      [-0.056, 0.056].forEach((z) => bh.holes.push(circle(z, 0, 0.018)));
      c.add('graph', plate(bh, 0.01), M(s * 0.128, 0, 0, 0, HALF, 0));
      for (const z of [-1, 1]) actuator(c, 0.0395, 0.048, M(s * 0.158, 0, z * DIM.hipZ, 0, 0, -s * HALF), { connector: false, fins: 4 });
      // tie plate under the hips and tow eye
      c.add('graph', box(0.05, 0.007, 0.082, 0.003), M(s * 0.158, -0.043, 0));
      c.add('steel', new THREE.TorusGeometry(0.008, 0.002, 8, seg(20)), M(s * 0.188, -0.043, 0, HALF, 0, 0));
    }
    mount(c, [0, 0, 0]);
  }

  // =====================================================================
  // COVERS: hinged top cover, fixed tail with the main switch, two side doors
  // =====================================================================
  const lid = new THREE.Group(), door = new THREE.Group();
  {
    const f = (x, a, b) => clamp((x - a) / (b - a), 0, 1);
    const sec = (x) => {
      const e = x > 0 ? f(x, 0.095, 0.196) : f(x, -0.13, -0.197), k = e * e * (1.6 - 0.6 * e);
      return { y: 0.0415, w: 0.0785 - k * (x > 0 ? 0.017 : 0.012), h: 0.0445 - k * (x > 0 ? 0.027 : 0.02), n: 4.6 - k * 1.2 };
    };
    // tail: stays on the frame and carries the switch
    const tail = new Part('covers');
    tail.add('shell', loft(-0.193, -0.1035, sec, { nx: 12 }));
    tail.add('graph', cyl(0.0105, 0.004, 28), M(-0.1585, 0.0775, 0, 0, 0, 0.32));
    tail.add('poly', cyl(0.0072, 0.005, 24), M(-0.1585, 0.0785, 0, 0, 0, 0.32));
    for (const s of [-1, 1]) screws(tail, [[-0.1085, 0.0828, s * 0.056]], [0, 0, 0], 0.9);
    mount(tail, [-0.05, 0.17, 0]);

    // top cover: hinged along the far edge
    const top = new Part('covers');
    top.add('shell', loft(-0.101, 0.0835, sec, { nx: 6 }));
    top.add('shell', loft(0.0862, 0.194, sec, { nx: 14 }));
    top.add('poly', box(0.148, 0.004, 0.046, 0.0018), M(0, 0.0862, 0));
    for (const s of [-1, 1]) {
      const r = poly([[-0.0045, 0], [0.0045, 0], [0.0028, 0.0035], [0.0055, 0.0062], [0.0055, 0.0085], [-0.0055, 0.0085], [-0.0055, 0.0062], [-0.0028, 0.0035]]);
      top.add('alu', plate(r, 0.132, 0.0004, 1), M(0, 0.0872, s * 0.0145, 0, HALF, 0));
      for (const x of [-0.07, 0.07, 0.097]) screws(top, [[x, 0.0832, s * 0.055]], [0, 0, 0], 0.9);
      top.add('signal', box(0.03, 0.003, 0.002, 0.0009), M(0.124, 0.0615, s * 0.0757, 0, s * 0.045, 0));
    }
    for (let i = 0; i < 4; i++) top.add('steel', screwHead, M(-0.054 + i * 0.036, 0.0882, 0, 0, 0, 0, 0.8, 0.8, 0.8));
    label(top, 'BHAVIOS', 0.0062, M(0.118, 0.0826, 0, -HALF, 0, -HALF), { color: '#2a2e31' });
    lid.position.set(0, 0.046, -0.077);
    const lg = top.build(mats);
    lg.position.set(0, -0.046, 0.077);
    lid.add(lg);
    const hold = new THREE.Group();
    hold.add(lid);
    root.add(hold);
    reg('covers', hold, [0, 0.19, 0]);

    for (const s of [-1, 1]) {
      const side = new Part('covers');
      const sh = fillet([[-0.1, -0.044], [0.1, -0.044], [0.108, -0.03], [0.108, 0.026], [0.096, 0.039], [-0.096, 0.039], [-0.108, 0.026], [-0.108, -0.03]], 0.01);
      for (let i = 0; i < 6; i++) {
        const x = 0.022 + i * 0.0125;
        sh.holes.push(fillet([[x, -0.026], [x + 0.0055, -0.026], [x + 0.0135, 0.016], [x + 0.008, 0.016]], 0.0024, THREE.Path));
      }
      side.add('shell2', plate(sh, 0.006, 0.002), M(0, 0, 0));
      side.add('poly', box(0.105, 0.052, 0.002, 0.001), M(0.055, -0.004, -s * 0.0035));
      for (const [mx, my] of [[-0.079, 0.018], [-0.055, 0.018], [-0.079, -0.002], [-0.055, -0.002]]) side.add('alu', cyl(0.0048, 0.0014, 24), M(mx, my, s * 0.003, HALF, 0, 0));
      side.add('alu', box(0.031, 0.003, 0.0014, 0.0006), M(-0.067, 0.008, s * 0.003, 0, 0, s * 0.695));
      screws(side, [[-0.098, 0.028], [-0.098, -0.033], [0.098, 0.028], [0.098, -0.033]].map((p) => [p[0], p[1], s * 0.0029]), [s * HALF, 0, 0], 1);
      side.add('graph', box(0.014, 0.006, 0.004, 0.0015), M(-0.03, -0.034, s * 0.0031));
      const g = side.build(mats), hold2 = new THREE.Group(), hinge = s > 0 ? door : new THREE.Group();
      hinge.position.set(0.108, 0, s * 0.0765);
      g.position.x = -0.108;
      hinge.add(g);
      hold2.add(hinge);
      root.add(hold2);
      reg('covers', hold2, [0, 0.03, s * 0.17]);
    }
  }

  // =====================================================================
  // INTERIOR: battery pack and the electronics bay
  // =====================================================================
  {
    const p = new Part('battery');
    p.add('graph', box(0.196, 0.034, 0.104, 0.007), M(0, -0.066, 0));
    for (let i = 0; i < 9; i++) p.add('poly', box(0.005, 0.0375, 0.1035, 0.002), M(-0.072 + i * 0.018, -0.066, 0));
    p.add('poly', box(0.012, 0.022, 0.07, 0.004), M(-0.101, -0.064, 0));
    p.add('alu', box(0.006, 0.008, 0.044, 0.003), M(-0.1085, -0.06, 0));
    for (const s of [-1, 1]) {
      p.add('rubber', box(0.17, 0.011, 0.015, 0.005), M(0, -0.0855, s * 0.036));
      p.add('alu', box(0.15, 0.004, 0.006, 0.0015), M(0, -0.053, s * 0.0545));
    }
    p.add('poly', box(0.052, 0.015, 0.003, 0.0012), M(-0.02, -0.0665, 0.0522));
    label(p, 'BATTERY', 0.0046, M(-0.02, -0.0632, 0.0539));
    label(p, 'SLIDE OUT TO CHANGE', 0.0028, M(0.045, -0.0665, 0.0521), { color: '#a9afb1' });
    const bg = mount(p, [0, -0.15, 0]);
    packGauge = createGauge(bg, 5, (i) => [-0.036 + i * 0.008, -0.0695, 0.0539, 0.0056, 0.0026]);
  }
  const leads = LEGS.map(({ sx, sz }, i) => [[
    ...(sx > 0 ? [PLUG.front(sz * 0.036), [0.1185, 0.012, sz * 0.041], [0.1175, 0.03, sz * 0.049]]
      : [PLUG.rear(sz * 0.05), [0.0535, 0.009, sz * 0.0565], [0.034, 0.029, sz * 0.0622], [0, 0.0335, sz * 0.0625], [-0.08, 0.0345, sz * 0.0625]]),
    [sx * 0.13, 0.0435, sz * 0.053], [sx * 0.155, 0.0415, sz * 0.066], [sx * 0.182, 0.04, sz * 0.085], [sx * 0.19, 0.03, sz * 0.1],
  ], 0.0026, 0.35 + i * 0.12]);
  leads.push([[...PLUG.pc, [0.112, 0.036, 0.0585], [0.12, 0.0475, 0.048], [0.14, 0.047, 0.02], [0.178, 0.0435, 0.006]], 0.002, 0.9]);
  const { train, wires, gauge } = createBay(kit, root, {
    name: 'Robot dog', joints: JOINTS, reg, leads, gauges: [packGauge], switchAt: M(-0.119, 0.0838, 0, 0, HALF, 0, 0.8, 0.8, 0.8),
  });

  // =====================================================================
  // HEAD: pan/tilt neck, sensor bar with one main lens, two depth eyes, status light
  // =====================================================================
  const neck = new THREE.Group();
  neck.position.set(0.196, 0.047, 0);
  root.add(neck);
  reg('sensors', neck, [0.13, 0.03, 0]);
  const pan = new THREE.Group();
  const tilt = new THREE.Group();
  const pupil = new THREE.Group();
  {
    const n = new Part('sensors');
    n.add('graph', box(0.05, 0.012, 0.058, 0.004), M(-0.018, -0.002, 0));
    n.add('alu', lathe([[0, 0.002], [0.022, 0.002], [0.022, 0.01], [0.0195, 0.0115], [0.0195, 0.014], [0.016, 0.016], [0, 0.016]], 40));
    screws(n, [[-0.034, 0.004, 0.022], [-0.034, 0.004, -0.022]], [0, 0, 0]);
    neck.add(n.build(mats));
    neck.add(pan);

    const y = new Part('sensors'); // yoke
    y.add('graph', box(0.03, 0.007, 0.052, 0.003), M(0.002, 0.0195, 0));
    for (const s of [-1, 1]) {
      const yk = linkShape(0.002, 0.021, 0.011, 0.016, 0.047, 0.0095);
      y.add('graph', plate(yk, 0.005), M(0, 0, s * 0.0275));
      y.add('steel', cyl(0.0055, 0.003, 20), M(0.016, 0.047, s * 0.0306, HALF, 0, 0));
    }
    pan.add(y.build(mats));
    tilt.position.set(0.016, 0.047, 0);
    pan.add(tilt);

    const h = new Part('sensors');
    // housing: rounded wedge, split by a seam into front and rear halves
    const prof = (x0, x1, y0a, y1a, y0b, y1b, r) => fillet([[x0, y0a], [x1, y0b], [x1, y1b], [x0, y1a]], r);
    h.add('shell', plate(prof(-0.026, 0.0185, -0.019, 0.026, -0.027, 0.0305, 0.011), 0.05, 0.004), M(0, 0.002, 0));
    for (const s of [-1, 1]) {
      h.add('shell', plate(prof(-0.014, 0.0185, -0.017, 0.022, -0.026, 0.0295, 0.012), 0.032, 0.0085), M(0, 0.002, s * 0.046));
    }
    h.add('shell', box(0.019, 0.059, 0.134, 0.0092), M(0.0305, 0.0035, 0));
    // face: black glass, inset
    h.add('poly', box(0.008, 0.0485, 0.1235, 0.0038), M(0.0387, 0.0035, 0));
    h.add('glass', box(0.0046, 0.0415, 0.1165, 0.0022), M(0.042, 0.0035, 0));
    // main lens barrel
    const lx = 0.0435;
    h.add('alu', lathe([[0.0185, 0], [0.0185, 0.006], [0.0172, 0.0078], [0.0156, 0.0078], [0.0148, 0.004], [0.0148, 0]], 48), M(lx, 0.0035, 0, 0, 0, -HALF));
    h.add('graph', lathe([[0.0149, 0.0045], [0.0125, 0.0022], [0.0118, 0.001], [0, 0.001]], 40), M(lx, 0.0035, 0, 0, 0, -HALF));
    // depth pair and illuminator
    for (const s of [-1, 1]) {
      h.add('graph', lathe([[0.0082, 0], [0.0082, 0.0022], [0.0066, 0.0032], [0.006, 0.0012], [0, 0.0012]], 32), M(0.0438, 0.0035, s * 0.0415, 0, 0, -HALF));
      h.add('lens', new THREE.SphereGeometry(0.0062, seg(20), 10, 0, Math.PI * 2, 0, 1.0), M(0.0432, 0.0035, s * 0.0415, 0, 0, -HALF));
    }
    h.add('signal', box(0.0014, 0.0026, 0.03, 0.0007), M(0.0445, 0.0195, 0.0415));
    // rear vents, side bosses
    for (let i = 0; i < 5; i++) h.add('poly', box(0.004, 0.0024, 0.034, 0.001), M(-0.0255, 0.018 - i * 0.0065, 0));
    for (const s of [-1, 1]) {
      h.add('graph', cyl(0.0125, 0.003, 32), M(0.006, 0.0035, s * 0.0615, HALF, 0, 0));
      ringPts(5, 0.0088).forEach(([a, b]) => h.add('steel', screwHead, M(0.006 + a, 0.0035 + b, s * 0.063, s * HALF, 0, 0, 0.65, 0.65, 0.65)));
    }
    tilt.add(h.build(mats));
    const pg = new Part('sensors');
    pg.add('lens', new THREE.SphereGeometry(0.0155, seg(36), 14, 0, Math.PI * 2, 0, 0.86), M(-0.0062, 0, 0, 0, 0, -HALF));
    pupil.add(pg.build(mats));
    pupil.position.set(lx + 0.001, 0.0035, 0);
    tilt.add(pupil);
  }

  // =====================================================================
  // LEGS
  // =====================================================================
  const legs = LEGS.map(({ id, sx, sz }) => {
    const abd = new THREE.Group(); // rotates about x
    abd.position.set(sx * DIM.hipX, 0, sz * DIM.hipZ);
    root.add(abd);
    const abdEx = new THREE.Group();
    abd.add(abdEx);
    reg('actuators', abdEx, [sx * 0.03, 0, sz * 0.085]);

    // hip carrier with pitch actuator (inboard) and knee actuator (outboard)
    const h = new Part('actuators');
    h.add('graph', lathe([[0, -0.006], [0.03, -0.006], [0.031, 0.002], [0.026, 0.006], [0, 0.006]], 40), M(-sx * 0.012, 0, 0, 0, 0, -sx * HALF));
    const arm = fillet([[-0.03, -0.031], [0.024, -0.031], [0.032, 0], [0.024, 0.031], [-0.03, 0.031]], 0.012);
    h.add('graph', plate(arm, 0.014, 0.002), M(0, 0, sz * 0.012));
    h.add('graph', box(0.018, 0.046, 0.034, 0.005), M(-sx * 0.004, 0, sz * 0.004));
    actuator(h, 0.0465, 0.046, M(0, 0, sz * 0.044, sz * HALF, 0, 0), { connector: false });
    h.add('poly', box(0.017, 0.013, 0.015, 0.002), M(-sx * 0.022, 0.044, sz * 0.036, 0, 0, sx * 0.46));
    h.add('brass', cyl(0.004, 0.005, 12), M(-sx * 0.0295, 0.0515, sz * 0.036, 0, 0, sx * 0.46));
    abdEx.add(h.build(mats));

    // thigh frame: origin on the pitch axis, in the leg plane
    const thigh = new THREE.Group();
    thigh.position.set(0, 0, sz * DIM.abd);
    abd.add(thigh);
    const thighEx = new THREE.Group();
    thigh.add(thighEx);
    reg('links', thighEx, [0, -0.02, sz * 0.21]);

    const t = new Part('links');
    const L = DIM.thigh;
    const outline = linkShape(0, 0, 0.044, 0, -L, 0.0225);
    const pk = (y0, y1, w0, w1) => fillet([[-w0, y0], [w0, y0], [w1, y1], [-w1, y1]], 0.006, THREE.Path);
    outline.holes.push(pk(-0.058, -0.1, 0.024, 0.02), pk(-0.109, -0.148, 0.019, 0.0155), pk(-0.157, -0.184, 0.0145, 0.012));
    for (const z of [-0.0105, 0.0105]) t.add('alu', plate(outline, 0.005, 0.0012, 20), M(0, 0, z));
    // spacers between plates
    for (const [x, y] of [[-0.021, -0.104], [0.021, -0.104], [-0.016, -0.1525], [0.016, -0.1525], [0.033, -0.032], [-0.033, -0.032]]) {
      t.add('graph', cyl(0.0038, 0.017, 12), M(x, y, 0, HALF, 0, 0));
      for (const s of [-1, 1]) t.add('steel', screwHead, M(x, y, s * 0.013, s * HALF, 0, 0, 1.1, 1.1, 1.1));
    }
    // hub and coaxial knee actuator on the outside
    t.add('graph', cyl(0.036, 0.018, 40), M(0, 0, 0, HALF, 0, 0));
    actuator(t, 0.0415, 0.03, M(0, 0, sz * 0.028, sz * HALF, 0, 0), { connector: false, fins: 3 });
    // knee bearing caps
    for (const s of [-1, 1]) {
      t.add('graph', lathe([[0, 0.0045], [0.0125, 0.0045], [0.0155, 0.003], [0.0165, 0]], 32), M(0, -L, s * 0.0128, s * HALF, 0, 0));
      t.add('steel', cyl(0.0062, 0.0022, 6), M(0, -L, s * 0.0182, HALF, 0, 0));
    }
    // knee stop bumper + cable clipped to the rear edge
    t.add('rubber', box(0.008, 0.016, 0.015, 0.003), M(0.0205, -L + 0.034, 0));
    t.add('rubber', tube([[-0.036, 0.022, sz * 0.006], [-0.045, -0.02, sz * 0.004], [-0.0375, -0.075, 0], [-0.0315, -0.13, 0], [-0.026, -0.172, 0], [-0.0215, -0.196, sz * 0.002]], 0.0029));
    for (const [x, y] of [[-0.0365, -0.082], [-0.0292, -0.146]]) t.add('poly', box(0.01, 0.007, 0.011, 0.002), M(x + 0.002, y, 0, 0, 0, 0.12));
    thighEx.add(t.build(mats));

    // knee drive: crank at the hip, push rod down the thigh, lever on the shank (a true parallelogram)
    const crank = new THREE.Group();
    thighEx.add(crank);
    const rod = new THREE.Group();
    thighEx.add(rod);
    const rp = new Part('links');
    rp.add('steel', cyl(0.0032, L - 0.022, 12), M(0, -L / 2, 0));
    for (const y of [0, -L]) {
      rp.add('graph', cyl(0.0068, 0.0072, 20), M(0, y, 0, HALF, 0, 0));
      rp.add('steel', cyl(0.0032, 0.0115, 12), M(0, y, 0, HALF, 0, 0));
      rp.add('graph', cyl(0.0046, 0.014, 6), M(0, y + (y ? 0.013 : -0.013), 0));
    }
    rod.add(rp.build(mats));

    // shank frame: origin on the knee axis
    const knee = new THREE.Group();
    knee.position.y = -L;
    thighEx.add(knee);
    const k = new Part('links');
    const S = DIM.shank;
    // forged shank: slight forward bow, lever behind the knee
    const s = new THREE.Shape();
    s.moveTo(-0.0125, 0.0125);
    s.bezierCurveTo(-0.004, 0.0215, 0.0135, 0.0165, 0.0165, 0.002);
    s.bezierCurveTo(0.0205, -0.03, 0.0175, -0.08, 0.0105, -0.13);
    s.lineTo(0.0072, -S + 0.036);
    s.lineTo(-0.0072, -S + 0.036);
    s.bezierCurveTo(-0.0085, -0.13, -0.0105, -0.09, -0.0125, -0.05);
    s.bezierCurveTo(-0.014, -0.03, -0.0165, -0.018, -0.0165, -0.004);
    s.closePath();
    const slot = new THREE.Path();
    slot.moveTo(0.0088, -0.03);
    slot.bezierCurveTo(0.0118, -0.06, 0.0092, -0.09, 0.0052, -0.122);
    slot.bezierCurveTo(-0.001, -0.128, -0.0036, -0.122, -0.0042, -0.112);
    slot.bezierCurveTo(-0.0052, -0.08, -0.0072, -0.055, -0.0068, -0.034);
    slot.bezierCurveTo(-0.003, -0.024, 0.0068, -0.022, 0.0088, -0.03);
    s.holes.push(slot);
    k.add('graph', plate(s, 0.0145, 0.0028, 16));
    k.add('poly', plate(s.clone().holes.length ? new THREE.Shape(slot.getPoints(10)) : s, 0.006, 0), M(0, 0, 0));
    const lever = linkShape(0, 0, 0.0125, -0.0215, 0.0125, 0.0066);
    for (const z of [-0.0058, 0.0058]) k.add('graph', plate(lever, 0.0036, 0.0008), M(0, 0, z));
    k.add('steel', cyl(0.0085, 0.0158, 28), M(0, 0, 0, HALF, 0, 0));
    // polymer shin guard
    const guard = new THREE.Shape();
    guard.moveTo(0.0175, -0.028);
    guard.bezierCurveTo(0.0225, -0.055, 0.0195, -0.09, 0.013, -0.132);
    guard.lineTo(0.0095, -0.131);
    guard.bezierCurveTo(0.0148, -0.09, 0.0175, -0.06, 0.0142, -0.03);
    guard.closePath();
    k.add('shell', plate(guard, 0.0215, 0.0018), M(0.0008, 0, 0));
    knee.add(k.build(mats));

    // foot: aluminium ferrule, load cell collar, rubber pad
    const footEx = new THREE.Group();
    knee.add(footEx);
    reg('contact', footEx, [0, -0.065, 0]);
    const f = new Part('contact');
    const R = DIM.foot;
    f.add('alu', lathe([[0, -S + 0.052], [0.0098, -S + 0.052], [0.0112, -S + 0.05], [0.0112, -S + 0.036], [0.0128, -S + 0.034], [0.0128, -S + 0.026], [0.0165, -S + 0.0155], [0.0165, -S + 0.009], [0, -S + 0.009]], 32));
    f.add('steel', lathe([[0.0118, -S + 0.0455], [0.0118, -S + 0.0425]], 32));
    for (const z of [-1, 1]) f.add('steel', screwHead, M(0, -S + 0.042, z * 0.011, z * HALF, 0, 0, 0.9, 0.9, 0.9));
    f.add('rubber', new THREE.SphereGeometry(R, seg(30), seg(20)), M(0, -S, 0));
    for (let i = -1; i <= 1; i++) f.add('rubber', new THREE.TorusGeometry(Math.sqrt(R * R - (i * 0.0075) ** 2) - 0.0004, 0.0013, 6, seg(30)), M(0, -S, i * 0.0075));
    footEx.add(f.build(mats));

    return { id, sx, sz, abd, abdEx, thigh, knee, crank, rod, footEx };
  });
  const lamps = new JointLamps(JOINTS);
  legs.forEach((l, i) => lamps.add(l.abdEx, [0, 1, 2].map((k) => [i * 3 + k, -l.sx * 0.006 + k * 0.006 - 0.003, 0.0475, l.sz * 0.044, 0.0038, 0.0016, 0.005])));
  const setKnee = (leg, q) => {
    leg.knee.rotation.z = q;
    // lever pin in the thigh frame: turns with the shank, while the rod keeps its orientation
    const a = Math.atan2(0.0125, -0.0215) + q, r = 0.02487;
    leg.rod.position.set(Math.cos(a) * r, Math.sin(a) * r, 0);
    leg.crank.rotation.z = q;
  };
  return { kit, root, systems, train, wires, gauge, lamps, joints: JOINTS, legs, neck, pan, tilt, pupil, setKnee, lid, door };
}

export default class Dog extends BaseRobot {
  constructor({ lite }) {
    const m = build(lite);
    super(m);
    this.m = m;
    this.id = 'dog';
    this.rig = new Rig(m);
    this.rig.explode = this.explode;
    this.size = { c: [0.02, 0.2, 0], w: 0.36, h: 0.235, home: [0.72, 0.2] };
    this.shadow = 0.9;
    this.open = 0;
    this.moves = null;
  }

  // ---- boot ----
  shots = [
    [-3, 'switch', [0.035, 0.085, 0.085]], [0.2, 'switch', [0.03, 0.08, 0.085]],
    [0.62, 'contactor', [0.02, 0.165, 0.05], [0.028, 0, 0]], [1.3, 'contactor', [0.026, 0.155, 0.046], [0.03, 0, 0]],
    [1.95, 'power', [0.075, 0.115, 0.075], [-0.003, 0, 0.002]], [2.42, 'power', [0.07, 0.105, 0.065], [0.004, 0, 0.008]],
    [3.05, 'pc', [-0.006, 0.12, 0.1], [-0.006, 0, 0.02]], [5.3, 'pc', [-0.012, 0.102, 0.08], [-0.01, 0, 0.024]],
    [6.1, 'pc', [0.055, 0.14, 0.13], [0.052, 0, 0.02]],
    [7.0, 'ctrl', [0.02, 0.135, 0.08]], [7.8, 'ctrl', [0.035, 0.12, 0.07]],
    [8.12, 'imu', [0.05, 0.08, 0.055]], [8.75, 'eye', [0.2, 0.035, 0.09]], [9.0, 'eye', [0.27, 0.06, 0.16], [-0.03, 0, 0.02]],
    [9.7, 'body', [0.46, 0.27, 0.6]], [10.5, 'body', [0.66, 0.3, 0.76]],
  ];
  anchor(id, v) {
    if (id === 'body') return v.set(0.02, 0.14, 0);
    if (id === 'eye') return this.m.pupil.getWorldPosition(v);
    this.m.train.anchors[id].getWorldPosition(v);
    v.y += id === 'pc' ? 0.018 : 0.008;
    return v;
  }
  boot(t, dt) {
    const r = this.rig, stand = t >= 10.5;
    this.setElectric(t);
    this.open = 1 - ramp(t, 8.95, 9.75);
    const eye = ramp(t, 8.45, 8.85);
    r.lens.t = eye;
    r.pose = stand ? POSES.stand : POSES.lie;
    r.riseW = 5;
    r.headOverride = stand ? null : { pan: 0.3 * ramp(t, 8.9, 9.3) * (1 - ramp(t, 9.9, 10.4)), tilt: -0.28 + 0.36 * eye };
    r.joint.forEach((j, i) => ['abd', 'hip', 'knee'].forEach((k, q) => {
      const h = homing(t, i * 3 + q, 12), s = Math.sin(h * Math.PI) * Math.sin(h * Math.PI);
      j[k] = s * (q === 0 ? r.feet[i].sz * -0.16 : q === 1 ? 0.14 : -0.2);
    }));
    r.look = t > 11.2 ? this.aim() : null;
    r.update(dt);
    this.shape(dt);
  }
  /** Dark and folded, before the switch. */
  off() {
    const r = this.rig;
    this.moves = null; r.paw = null;
    r.pose = POSES.lie;
    r.headOverride = { pan: 0, tilt: -0.28 };
    r.head.pan.set(0); r.head.tilt.set(-0.28);
    r.lens.set(0);
    r.teleport(0, 0, 0);
    this.open = 1;
    this.inspect(null);
    this.setElectric(-1);
    r.settle();
    r.head.tilt.set(-0.28);
    this.updateView(0, true);
  }
  /** Standing and awake, with nothing in motion. */
  settle(pose = 'ready') {
    const r = this.rig;
    this.moves = null; r.paw = null;
    r.headOverride = null;
    r.lens.set(1);
    r.joint.forEach((j) => { j.abd = j.hip = j.knee = 0; });
    this.pose(pose);
    this.open = 0;
    r.look = this.aim();
    if (r.look) { r.head.pan.set(r.look.pan); r.head.tilt.set(r.look.tilt); }
    r.teleport(0, 0, 0);
    r.settle();
    this.setElectric(99);
    this.updateView(0, true);
    this.shape(0);
  }
  shutdown() { this.moves = null; this.rig.paw = null; Object.assign(this.rig.goal, { x: 0, z: 0, yaw: 0 }); this.rig.pose = POSES.lie; this.rig.headOverride = { pan: 0, tilt: -0.28 }; this.rig.lens.t = 0; }

  // ---- behaviour ----
  idle() { this.pose('ready'); }
  pose(name) {
    this.rig.headOverride = null;
    this.rig.lens.t = 1;
    this.rig.riseW = 7;
    this.rig.pose = { ready: POSES.stand, attentive: POSES.tall, curious: POSES.curious, low: POSES.sniff, work: POSES.bow, relax: POSES.sit, rest: POSES.lie, parts: POSES.stand }[name] || POSES.stand;
  }
  demos = { wave: 'Raise a paw', walk: 'Walk a circle', sit: 'Sit', push: 'Balance after a push', stretch: 'Stretch' };
  demo(name) {
    const r = this.rig;
    if (name === 'sit') { this.pose('relax'); return true; }
    if (name === 'stretch') { this.moves = { t: 0, f: (t) => { r.pose = t < 1.3 ? POSES.bow : t < 2.5 ? POSES.tall : POSES.stand; return t < 3; } }; return true; }
    if (name === 'push') { r.pose = POSES.stand; r.shove(0.25, 0.85); return true; }
    if (name === 'wave') {
      r.pose = POSES.sit;
      this.moves = { t: 0, f: (t) => {
        if (t > 0.7 && !r.stepping) r.paw = { k: ramp(t, 0.7, 1.15) * (1 - ramp(t, 3.1, 3.6)), s: Math.sin((t - 1.1) * 8.5) * ramp(t, 1.1, 1.3) * (1 - ramp(t, 2.8, 3.1)) };
        if (t > 3.65) { r.paw = null; r.pose = POSES.stand; return false; }
        return true;
      } };
      return true;
    }
    if (name === 'walk') {
      r.pose = POSES.stand;
      r.vmax = 0.55;
      const R = 0.42, n = 26, pts = Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * Math.PI * 2; return [Math.sin(a) * R, (Math.cos(a) - 1) * -R * 0.8]; });
      let i = 0;
      this.moves = { t: 0, f: () => {
        const p = pts[Math.min(i, n)], d = Math.hypot(p[0] - r.p.x, p[1] - r.p.y);
        if (i > n) { Object.assign(r.goal, { x: 0, z: 0, yaw: 0 }); r.vmax = 1.35; return false; }
        if (d < 0.09) i++;
        const q = pts[Math.min(i, n)], a = pts[Math.min(i + 1, n)];
        Object.assign(r.goal, { x: q[0], z: q[1], yaw: i >= n ? 0 : Math.atan2(-(a[1] - q[1]), a[0] - q[0]) });
        return true;
      } };
      return true;
    }
    return false;
  }
  aim() {
    if (!this.look) return null;
    const r = this.rig, v = (this._v = this._v || new THREE.Vector3()).copy(this.look), c = Math.cos(r.yaw), s = Math.sin(r.yaw);
    const x = (v.x - r.p.x) * c - (v.z - r.p.y) * s - 0.21, z = (v.x - r.p.x) * s + (v.z - r.p.y) * c, y = v.y - (r.h.x + 0.095);
    return { pan: clamp(Math.atan2(z, Math.max(x, 0.02)), -1, 1), tilt: clamp(Math.atan2(y, Math.hypot(x, z)), -0.5, 0.5) };
  }
  update(dt) {
    const r = this.rig;
    if (this.moves) { this.moves.t += dt; if (!this.moves.f(this.moves.t)) this.moves = null; }
    r.look = this.aim();
    r.quiet = this.explode.t > 0;
    this.open *= Math.exp(-dt * 5);
    r.joint.forEach((j) => { j.abd *= 0.85; j.hip *= 0.85; j.knee *= 0.85; });
    r.update(dt);
    this.setElectric(this.t < 90 ? 99 : this.t + dt);
    this.updateView(dt);
    this.shape(dt);
  }
  shape() {
    this.m.lid.rotation.x = -1.92 * this.open;
    this.m.door.rotation.y = 1.9 * this.open;
  }
  /** Points where the robot touches the floor: x, height, z, radius. */
  contacts() { return this.rig.feet.map((f) => [f.pos.x, f.pos.y - DIM.foot, f.pos.z, 0.05]); }
  get base() { return [this.rig.p.x, this.rig.p.y]; }
  get busy() { return !!this.moves || this.rig.stepping || !!this.rig.push; }
  get state() { return this.rig.push ? 'Balancing' : this.rig.stepping ? 'Walking' : this.rig.pose === POSES.sit ? 'Sitting' : this.rig.pose === POSES.lie ? 'Resting' : 'Standing'; }
  dispose() { this.disposeBase(); }
}
