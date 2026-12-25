import { PATHS } from '../paths';

export const WHEEL_COLORS = ['#1f77d0', '#d96f0e', '#c43d93'];
/** The values from the two controller.yaml files. */
export const ROBOTS = {
  kaya: { name: 'Kaya', color: PATHS.burger2, radius: 0.0413, base: 0.1177, theta: [90, 210, 330], alpha: [180, 300, 60], wheels: ['Rear', 'Front right', 'Front left'], joints: ['axle_0_joint', 'axle_1_joint', 'axle_2_joint'] },
  lekiwi: { name: 'LeKiwi', color: PATHS.burger3, radius: 0.0508, base: 0.1292, theta: [150, 270, 30], alpha: [60, 180, 300], wheels: ['Front left', 'Rear', 'Front right'], joints: ['servo_left_to_omni_mount_left', 'servo_rear_to_omni_mount_rear', 'servo_right_to_omni_mount_right'] },
};
