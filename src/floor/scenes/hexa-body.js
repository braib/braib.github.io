import { loadRobot, THREE } from './world';
import { LEGS } from './gait';

export const HEX_PAINT = { '1,0,0,1': '#d7372f', '0,0.8,0,1': '#33a350', '0,0.2,1,1': '#2272cf', '0,0.9,0.9,0.6': '#5cc4d4', '0,0,0,1': '#16171a', '0.15,0.15,0.15,1': '#2b2d31', '1,1,1,1': '#f1f0ea' };
/** The hexapod with its body centre at the origin, z away from the surface. */
export async function hexapodBody() {
  const bot = await loadRobot('hexapod', HEX_PAINT), g = new THREE.Group(); g.add(bot.root); bot.root.position.z = -0.1;
  return { g, bot, set(angles) { LEGS.forEach(([id], i) => ['coxa', 'femur', 'tibia'].forEach((n, k) => bot.joints[`${id}_${n}_joint`].set(angles[i][k]))); } };
}
