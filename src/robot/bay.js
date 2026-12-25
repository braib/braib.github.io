// The electronics bay: battery head or supply terminals, contactor, power board, robot PC, controllers and motion
// sensor on one tray, wired together. The bay lies flat with +y out of the tray; each robot mounts it where it fits.
import * as THREE from 'three';
import { HALF, M, Part } from './kit';
import { createGauge } from './common';
import { createPowertrain, createWires } from './powertrain';

/** Cable start points on the controller board: front and rear edge, at offset z. */
export const PLUG = { front: (z) => [0.1145, 0.0057, z], rear: (z) => [0.0625, 0.0057, z], pc: [[0.034, 0.0034, 0.0285], [0.036, 0.0035, 0.035], [0.047, 0.004, 0.0435], [0.056, 0.0035, 0.0555], [0.07, 0.004, 0.0605], [0.1, 0.012, 0.0605]] };

/**
 * leads: [[points, radius, delay]] data cables that leave the bay. gauges: more charge gauges that follow the main one.
 * switchAt: matrix of the main switch in the bay frame.
 */
export function createBay(kit, bay, { name, joints, reg, switchAt, leads, supply = 'BATTERY', gauges = [], tray = true, scale }) {
  const { mats, box, cyl, screwHead, label } = kit;
  const mount = (part, dir) => { const g = part.build(mats); bay.add(g); return reg(part.system, g, dir); };
  const t = new Part('frame');
  if (tray) {
    t.add('graph', box(0.246, 0.003, 0.124, 0.001), M(0, -0.0065, 0));
    for (const x of [-0.12, 0.12]) for (const z of [-0.055, 0.055]) t.add('steel', screwHead, M(x, -0.005, z));
  }
  // bridge that lifts the motion sensor over the controller board
  t.add('alu', box(0.024, 0.0014, 0.016, 0.0005), M(0.0885, 0.0136, 0));
  for (const s of [-1, 1]) t.add('brass', cyl(0.0016, 0.012, 6), M(0.0885 + s * 0.0098, 0.0076, 0));
  mount(t, [0, 0, 0]);

  const h = new Part('battery');
  h.add('poly', box(0.05, 0.015, 0.0215, 0.002), M(0.0135, 0.0015, 0.0505));
  h.add('graph', box(0.046, 0.002, 0.018, 0.0008), M(0.0135, 0.0093, 0.0505));
  h.add('copper', box(0.013, 0.002, 0.0066, 0.0004), M(-0.0155, 0.0125, 0.0505));
  h.add('steel', cyl(0.0024, 0.005, 6), M(-0.0095, 0.0115, 0.0505));
  label(h, supply, 0.0044, M(0.0145, 0.0105, 0.0463, -HALF, 0, 0));
  const main = createGauge(mount(h, [0, -0.15, 0]), 5, (i) => [-0.0005 + i * 0.0072, 0.0108, 0.0538, 0.0052, 0.0009, 0.0042]);
  const gauge = { set(v) { main.set(v); gauges.forEach((g) => g.set(v)); } };

  const wires = { power: createWires(kit, 'wiring', 'red', 0xff5a26), bus: createWires(kit, 'wiring', 'poly', 0xdfe8ff) };
  const train = createPowertrain(kit, bay, {
    name, joints, reg, supply, scale,
    place: {
      switch: switchAt,
      contactor: M(-0.036, 0, 0.0505, 0, 0, 0, 0.75, 0.75, 0.75),
      power: M(-0.0885, 0.002, 0),
      pc: M(0, -0.005, -0.015, 0, 0, 0, 0.84, 0.84, 0.84),
      ctrl: M(0.0885, 0.002, 0),
      imu: M(0.0885, 0.0145, 0, 0, 0, 0, 0.8, 0.8, 0.8),
    },
  });
  const P = wires.power, B = wires.bus;
  // battery head -> contactor -> power board, along the rear edge
  P.add([[-0.0515, 0.0155, 0.0505], [-0.064, 0.0185, 0.0525], [-0.1, 0.014, 0.0555], [-0.1185, 0.0125, 0.044], [-0.1195, 0.0125, 0], [-0.118, 0.014, -0.033], [-0.109, 0.0165, -0.041], [-0.1055, 0.0135, -0.0405]], 0.0024, 0);
  P.add([[-0.006, 0.0075, 0.043], [-0.014, 0.0105, 0.0367], [-0.05, 0.0115, 0.0365], [-0.062, 0.0135, 0.044], [-0.082, 0.0085, 0.0545], [-0.106, 0.0075, 0.0545], [-0.1192, 0.0068, 0.04], [-0.1195, 0.0068, 0], [-0.119, 0.009, -0.038], [-0.11, 0.0185, -0.046], [-0.0955, 0.0135, -0.0405]], 0.0024, 0.06);
  // power board -> PC and controllers, low between the PC and the battery head
  P.add([[-0.064, 0.01, -0.005], [-0.055, 0.017, 0.008], [-0.048, 0.01, 0.0285], [-0.03, 0.0045, 0.033], [0.002, 0.004, 0.0345], [0.0105, 0.0034, 0.029]], 0.0017, 0.55);
  P.add([[-0.064, 0.01, 0.0125], [-0.056, 0.0125, 0.024], [-0.048, 0, 0.0312], [-0.035, -0.0027, 0.0315], [0.034, -0.0027, 0.0315], [0.0455, 0, 0.0318], [0.054, 0.012, 0.0302], [0.0635, 0.009, 0.029]], 0.0017, 0.75);
  P.add([[-0.064, 0.01, 0.03], [-0.056, 0.0125, 0.034], [-0.048, 0, 0.0358], [-0.035, -0.0027, 0.0356], [0.034, -0.0027, 0.0356], [0.046, 0, 0.0368], [0.054, 0.012, 0.041], [0.0635, 0.009, 0.044]], 0.0017, 0.85);
  // data: PC -> controllers, then out to each leg and the head
  B.add([[0.0223, 0.0034, 0.0285], [0.0235, 0.0035, 0.0345], [0.04, 0.0075, 0.0345], [0.053, 0.0175, 0.024], [0.07, 0.01, 0.015], [0.082, 0.007, 0.0165]], 0.0016, 0);
  leads.forEach(([pts, r, k]) => B.add(pts, r, k));
  reg('wiring', wires.power.build(bay), [0, 0.125, 0]);
  reg('wiring', wires.bus.build(bay), [0, 0.125, 0]);
  return { train, wires, gauge };
}

/** An empty group used as the mounting frame of a bay. */
export const bayFrame = (parent, m) => { const g = new THREE.Group(); if (m) m.decompose(g.position, g.quaternion, g.scale); parent.add(g); return g; };
