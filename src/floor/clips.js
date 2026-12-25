// Every video linked in the CV and the project data. "part" is what the CV says about the work shown.
export const CLIPS = [
  { id: 'W_0TnEH_UwU', title: 'The object falls off. The team makes a new plan.', part: 'Position control on the Unitree Go2, and vision and PID controllers for the wheeled robots.', kind: 'Real robots' },
  { id: '9QmhTMsfcgM', title: 'Seven robots, each following its own path', part: 'Path planners for single robots and for mixed teams.', kind: 'Real robots', white: true },
  { id: 'UtOMZBV_mUQ', title: 'Three robots carry a box in formation, and an arm drops the ball in', part: 'Formation control on TurtleBot3 with ChoiRbot, and pick and place on the X-arm with MoveIt.', kind: 'Real robots' },
  { id: '7QZDq5MSq1A', title: 'The ball misses, so the robots ask a person for help', part: 'Replanning while the job is running.', kind: 'Real robots' },
  { id: 'PTaiFttYWuo', title: 'Something happens that does not matter, and the team carries on', part: 'Prompts for the event detector and the Task Manager.', kind: 'Real robots' },
  { id: 'eW0Lzo4yQyo', title: 'Pick and place with a fine-tuned GR00T model', part: 'Built 3 LeRobot arms, collected the data and fine-tuned the model.', kind: 'Real robots' },
  { id: 'hFM8OZQFCnQ', title: 'Poultry Patrol among real chickens', part: 'From SolidWorks design to a robot running on my own farm, in a team of four.', kind: 'Real robots', tall: true },
  { id: 'GfmLSM3qX9k', title: 'A drone finds survivors and a quadruped brings first aid', part: 'Built the disaster relief world in Gazebo.', kind: 'Simulation' },
  { id: 'qp81etRRkfg', title: 'A person interrupts the robots in a hospital', part: 'Built the hospital world in Gazebo.', kind: 'Simulation' },
  { id: 'fdNjkd4LQEo', title: 'A drone finds the right table and a robot serves it', part: 'Built the restaurant world in Gazebo.', kind: 'Simulation' },
];
/** From the CV: work at IIT Gandhinagar that has no project page of its own. */
export const PLATFORMS = [['Quadruped', 'Unitree Go2 Edu'], ['Wheeled', 'TurtleBot4, TurtleBot3 Burger, TurtleBot3 Waffle Pi, LeKiwi'], ['Arms', 'SO-101, OpenManipulator-X, X-arm'], ['My own', 'Poultry Patrol']];
const file = (id) => `https://drive.google.com/file/d/${id}/view?usp=sharing`;
export const CERTS = { 'ros2-course': [['Level 1', file('1QE5FC12vs0T2DSFpW_7z2g9g9TrWH9NI')], ['Level 3', file('19Vt5JxpfZoX4ycXxWKLGec81dDCBeP-R')]], opencv: [['Certificate', file('1YvrgqScsX9Ju2pjvSYGLxE339092bpN2')]] };
