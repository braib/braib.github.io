import React from 'react';

/** How CoMuRoS is put together, redrawn from the description in the paper (arXiv 2511.22354). */
const ComurosDiagram = () => (
  <div className="cmr-dia" tabIndex={0} role="group" aria-label="System diagram, scrolls sideways on small screens">
    <svg viewBox="0 0 860 444" role="img" aria-label="A person gives a goal to the Task Manager LLM. The Task Manager sends tasks to each robot. Each robot has its own LLM, its own skills and its own event detection. Robots report status and relevant events back, and the Task Manager plans again. Irrelevant events stop at the robot.">
      <defs><marker id="ah" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 10 5 0 10z" fill="currentColor" /></marker>
        <marker id="ahs" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 10 5 0 10z" className="sig" /></marker></defs>
      <g className="node"><rect x="10" y="46" width="190" height="92" rx="3" /><text x="28" y="82" className="h">Person</text><text x="28" y="110">Goal, feedback, stop</text></g>
      <g className="node main"><rect x="300" y="20" width="330" height="144" rx="3" /><text x="322" y="58" className="h">Task Manager LLM</text>
        <text x="322" y="88">Sorts the task: independent, sequential,</text><text x="322" y="110">coordinated or infeasible</text><text x="322" y="140">Gives each robot its part</text></g>
      <g className="node soft"><rect x="700" y="46" width="150" height="92" rx="3" /><text x="716" y="74">Task history</text><text x="716" y="97">Robot status</text><text x="716" y="120">Robot abilities</text></g>
      <path className="wire" d="M200 92H296" markerEnd="url(#ah)" /><path className="wire" d="M700 92H634" markerEnd="url(#ah)" />
      {['Robot 1', 'Robot 2', 'Robot 3'].map((r, i) => (
        <g key={r} transform={`translate(${10 + i * 290} 262)`}>
          <g className="node"><rect width="260" height="170" rx="3" /><text x="18" y="34" className="h">{r}</text><text x="18" y="66">Own LLM writes Python</text><text x="18" y="88">from its skills</text><path d="M18 102H242" className="rule" /><text x="18" y="126">Camera and VLM watch</text><text x="18" y="146">for events</text></g>
        </g>
      ))}
      <path className="wire" d="M370 164V210H100V258" markerEnd="url(#ah)" /><path className="wire" d="M430 164V258" markerEnd="url(#ah)" /><path className="wire" d="M560 164V210H690V258" markerEnd="url(#ah)" />
      <path className="wire sig" d="M200 258V232H400V168" markerEnd="url(#ahs)" /><path className="wire sig" d="M500 258V168" markerEnd="url(#ahs)" /><path className="wire sig" d="M790 258V232H600V168" markerEnd="url(#ahs)" />
    </svg>
    <figcaption><span className="key dark" /> Tasks <span className="key sig" /> Status and relevant events. Irrelevant events stop at the robot.</figcaption>
  </div>
);
export default ComurosDiagram;
