// Presentation copy. Every statement comes from data.js, the résumé, or the linked paper.
import { allProjects } from './data';
import photo from './assets/media/bhavish.webp';
import poultryPhoto from './assets/media/poultry-robot.webp';

const req = require.context('./assets/media', false, /^\.\/[\w-]{11}\.webp$/);
/** Locally stored poster frames, keyed by YouTube id. */
export const posters = Object.fromEntries(req.keys().map((k) => [k.slice(2, -5), req(k)]));
export const portrait = photo;
/** The image that data.js stores as a Google Drive link. */
export const localImages = { 'https://drive.google.com/file/d/1d408hknNpKFARYUtFlV5sjxnRHhftlmA/view?usp=sharing': poultryPhoto };

export const shortName = {
  comuros: 'CoMuRoS', tutorbot: 'TutorBot', 'poultry-patrol-robot': 'Poultry Patrol',
  'home-security-system': 'Home Security', 'helical-spring': 'Helical Spring',
  'farm-water-pump': 'Farm Water Pump', '3dof-robotic-arm': '3-DOF Arm',
};
export const projectOf = (slug) => allProjects.find((p) => p.slug === slug);
export const youTubeId = (url) => (url.match(/(?:youtu\.be\/|shorts\/|v=|embed\/)([\w-]{11})/) || [])[1] || null;

/** Reads the "## Heading" sections of a project description. */
export function sections(p) {
  const parts = p.fullDescription.split(/\n?## /), out = { intro: parts[0].trim() };
  parts.slice(1).forEach((s) => { const i = s.indexOf('\n'); out[s.slice(0, i).trim()] = s.slice(i + 1).trim(); });
  return out;
}

export const cases = {
  comuros: {
    problem: 'A team of different robots needs one plan, and that plan has to survive whatever happens while it runs.',
    approach: 'A Task Manager LLM reads a goal in plain language and allocates tasks. Each robot has its own LLM that composes Python from primitive ROS2 skills, and watches the scene with an onboard VLM (OwlViT and GPT-4.1 VQA). A relevant event triggers a new plan.',
    role: 'Contributed to the design and code of the ROS2 architecture, prompts for the event-detection VLM and the Task Manager, the Navigation Manager that turns language into goal poses, the scenario dataset, and the Gazebo worlds.',
    result: '0.91 average correctness with Grok-3. 8 LLMs were evaluated over 22 scenarios, and replanning was fully correct in all 5 of its scenarios.',
    trials: [
      { label: 'Collaborative object recovery', ok: 9, n: 10 },
      { label: 'Coordinated transport', ok: 8, n: 8 },
      { label: 'Human-assisted recovery', ok: 5, n: 5 },
    ],
  },
  tutorbot: {
    problem: 'Help a student through an assembly task by talking with them and by showing them.',
    approach: 'Two SO-101 arms are treated as a two-robot team on the CoMuRoS backbone. A microphone takes questions, a display shows facial expressions, and the dialogue guides in a Socratic style.',
    role: 'Built the robot from scratch, fabricated 3 LeRobot arms, collected data, and fine-tuned the NVIDIA GR00T VLA.',
    result: 'Real-time voice interaction, visual hints, and successful pick and place with the fine-tuned VLA.',
  },
  'poultry-patrol-robot': {
    problem: 'Checking a poultry farm for disease by hand is labour-intensive and error-prone, and Salmonella or Coccidiosis can spread before anyone notices.',
    approach: 'A differential-drive robot patrols the shed, detects sick birds and droppings with YOLOv5, and marks the bird with a servo-actuated colour sprayer.',
    role: 'Final-year project in a team of four, from SolidWorks design to a robot running on my own farm.',
    result: 'mAP@50 of about 0.9, tested on my own chicken farm at Beliyurukatte, Puttur.',
    bom: [
      ['Compute', 'Raspberry Pi 5, YOLOv5 on webcam video'],
      ['Sensing', 'ESP32, wireless telemetry'],
      ['Drive', '4 × Johnson DC motor, 200 RPM, on L298N drivers'],
      ['Marker', 'Servo-actuated colour sprayer'],
      ['Chassis', 'Aluminium sheet, 3D-printed PLA, black acrylic'],
      ['Total cost', '~₹28,600'],
    ],
  },
};

/** Extra lines taken from the résumé. */
export const experienceNotes = {
  'Program Assistant - I': 'Across both roles at the lab: CoMuRoS, TutorBot, position control on the Unitree Go2, formation control on TurtleBot3, and pick and place on an X-arm with MoveIt.',
  'Research Intern': 'Robotic Puppy Dog project: prototyped the leg of a quadruped with servo motors.',
};
/** From the résumé. from/to are years with months as decimals; null when the résumé gives no date. */
export const recognition = [
  { id: 'aerothon', title: 'SAE AEROTHON 2024', text: 'All India Rank 22 in a national-level aerospace competition.', from: 2024, when: '2024' },
  { id: 'robo-race', title: 'Mattarme Robo Race', text: 'First place in an autonomous robot racing competition.', from: null, when: 'Date not listed' },
  { id: 'challengers', title: 'Team Challengers Club', text: 'Contributed to team robotics projects while mentoring junior members.', from: 2022.1, to: 2025.05, when: 'February 2022 - January 2025' },
  { id: 'aerophilia', title: 'Aerophilia 2023', text: 'Core team member for the techno-cultural fest.', from: 2023.95, when: 'December 2023' },
  { id: 'ros2-course', title: 'ROS2 for Beginners, Level 1 and 3', text: 'Certificates in ROS2 fundamentals and advanced robotics.', from: 2024.3, to: 2024.65, when: 'April and August 2024' },
  { id: 'opencv', title: 'OpenCV Bootcamp', text: 'Certificate in computer vision and image processing fundamentals.', from: 2024.37, when: 'May 2024' },
];
