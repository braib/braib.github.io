// Presentation copy for the redesign. Every statement comes from data.js or from the résumé.
import { allProjects, skills } from './data';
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
export const bootNames = allProjects.map((p) => shortName[p.slug]);

/** Robot pose while a project module is open. */
export const modulePose = {
  comuros: 'tall', tutorbot: 'curious', 'poultry-patrol-robot': 'sniff', 'home-security-system': 'tall',
  'helical-spring': 'low', 'farm-water-pump': 'sniff', '3dof-robotic-arm': 'bow',
};

const names = (k) => skills[k].map((s) => s.name);
/** Each skill group is attached to the part of the robot it relates to. side: label column. */
export const parts = [
  { id: 'head', side: -1, part: 'Sensor head', group: 'Perception', items: ['OpenCV', 'YOLOv5', 'OwlViT'], note: 'Used in Poultry Patrol, Home Security and CoMuRoS' },
  { id: 'harness', side: -1, part: 'Wiring harness', group: 'Robotics', items: names('ROBOTICS'), note: 'What connects everything else' },
  { id: 'compute', side: -1, part: 'Compute', group: 'Programming', items: names('PROGRAMMING') },
  { id: 'hips', side: -1, part: 'Hip actuators', group: 'Control', items: names('CONTROL') },
  { id: 'feet', side: -1, part: 'Foot pads', group: 'Simulation', items: names('SIMULATION'), note: 'Where the model meets the floor' },
  { id: 'shell', side: 1, part: 'Body shell', group: 'Hardware', items: names('HARDWARE') },
  { id: 'boards', side: 1, part: 'Controller stack', group: 'Boards', items: names('BOARDS') },
  { id: 'chassis', side: 1, part: 'Chassis', group: 'CAD and design', items: names('CAD & DESIGN') },
  { id: 'battery', side: 1, part: 'Battery and service bay', group: 'Tools', items: names('TOOLS'), note: 'What keeps it running' },
  { id: 'legs', side: 1, part: 'Legs', group: 'Platforms', items: names('PLATFORMS'), note: 'Robots I have worked with' },
];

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
    role: 'Final-year project in a team of four, from SolidWorks design to a robot running on a farm.',
    result: 'mAP@50 of about 0.9, tested in a real chicken farm at Beliyurukatte, Puttur.',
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
export const recognition = [
  ['SAE AEROTHON 2024', 'All India Rank 22'],
  ['Mattarme Robo Race', 'First place, autonomous robot racing'],
  ['Team Challengers Club', 'Built team robots and mentored junior members, 2022 to 2025'],
];
