import { LessonStateManager, TeachingEvent } from '../src/services/teaching/LessonStateManager';
import * as sci from '../src/services/visuals/ScientificCalculationService';

let fail = 0;
const ok = (name: string, condition: boolean) => {
  console.log((condition ? 'PASS ' : 'FAIL ') + name);
  if (!condition) fail++;
};

// 1. Quadratic Equation Live Teaching Flow
const quadEvents: TeachingEvent[] = [
  {
    lessonId: 'quad_01',
    stepId: 'step_1',
    title: 'Solve the equation',
    speech: "Alright! Let's solve x squared plus 5x plus 6 equals zero together by factorising.",
    boardContent: [{ type: 'equation', expression: 'x² + 5x + 6 = 0' }],
  },
  {
    lessonId: 'quad_01',
    stepId: 'step_2',
    title: 'Factorise the expression',
    speech: 'We look for two numbers that multiply to 6 and add to 5: 2 and 3.',
    boardContent: [{ type: 'equation', expression: '(x + 2)(x + 3) = 0' }],
  },
  {
    lessonId: 'quad_01',
    stepId: 'step_3',
    title: 'Set each factor to zero',
    speech: 'If two factors multiply to zero, at least one must equal zero.',
    boardContent: [
      { type: 'equation', expression: 'x + 2 = 0' },
      { type: 'equation', expression: 'x + 3 = 0' },
    ],
  },
  {
    lessonId: 'quad_01',
    stepId: 'step_4',
    title: 'Final Solutions',
    speech: 'Solving each linear equation gives our roots: x equals negative 2 and x equals negative 3.',
    boardContent: [{ type: 'equation', expression: 'x = -2  or  x = -3' }],
  },
];

const manager = new LessonStateManager('quad_01', 'Solve x² + 5x + 6 = 0', quadEvents);

// Step 1: Lesson starts, token created
const t0 = manager.play();
ok('1. Lesson starts in playing state', manager.state.status === 'playing');
ok('2. Step 1 board shows original equation only', manager.boardAt().length === 1 && (manager.boardAt()[0] as any).expression === 'x² + 5x + 6 = 0');

// Step 2: Advance to factorise
manager.advance();
ok('3. Step 2 board has factorised line', manager.boardAt().length === 2);

// Step 3: Advance to set each factor to zero
manager.advance();
ok('4. Step 3 board has factors set to zero', manager.boardAt().length === 4);

// Step 4: Advance to final answer
manager.advance();
ok('5. Step 4 board shows final roots', manager.state.stepIndex === 3 && manager.boardAt().length === 5);
manager.advance();
ok('5b. Final advance concludes lesson to done', manager.state.status === 'done');

// 10. Student interrupts: "Wait, I don't understand number two"
const stepHint = LessonStateManager.parseStepReference("Wait, I don't understand number two");
ok('6. Interruption parses step 2 (index 1)', stepHint === 1);

manager.interrupt("Wait, I don't understand number two", stepHint);
ok('7. Board paused on interruption', manager.state.status === 'paused');
ok('8. Old playback token invalidated (stale audio dead)', !manager.isCurrent(t0));
ok('9. Manager step rewound to index 1 (Step 2)', manager.state.stepIndex === 1);
ok('10. Board state rewound to Step 2 content only (no premature final answer)', manager.boardAt().length === 2);

// 11. Command: "continue" resumes from Step 2
const contCmd = LessonStateManager.classifyCommand('continue');
ok('12. "continue" command recognized', contCmd === 'continue');
const t1 = manager.play();
manager.advance(); // goes to step 3
ok('13. Lesson continued to step 3', manager.state.stepIndex === 2);
manager.advance(); // goes to step 4
ok('14. Lesson reached final answer again', manager.state.stepIndex === 3 && manager.boardAt().length === 5);
manager.advance();
ok('15. Concluded resumed lesson', manager.state.status === 'done');

// 15. Speed control
manager.setSpeed(1.25);
ok('16. Speed adjustment works', manager.state.speed === 1.25 && manager.scaled(1000) === 800);

// 17. Restart lesson: versioning preserved without data loss
manager.restart();
ok('18. Non-destructive restart creates version 2', manager.state.versions.length === 2 && manager.state.stepIndex === 0);
ok('19. Version 1 interruption history preserved', manager.state.versions[0].interruptions.length === 1);

// 20. Science lesson (Projectile Motion) with interactive visual
const projEvents: TeachingEvent[] = [
  {
    lessonId: 'proj_01',
    stepId: 'step_1',
    title: 'Kinematics under Gravity',
    speech: 'When a projectile is launched at an angle, gravity accelerates it downward while horizontal velocity stays constant.',
    boardContent: [{ type: 'text', text: 'Horizontal: vx = v0*cos(θ) (constant)' }, { type: 'text', text: 'Vertical: vy = v0*sin(θ) - g*t' }],
  },
  {
    lessonId: 'proj_01',
    stepId: 'step_2',
    title: 'Range and Maximum Height',
    speech: 'The total range and maximum height are determined by initial velocity and gravity.',
    boardContent: [
      { type: 'equation', expression: 'R = (v0² * sin(2θ)) / g' },
      { type: 'visual', sceneRef: 'projectile_simulation' },
    ],
  },
];
const sciManager = new LessonStateManager('proj_01', 'Explain projectile motion', projEvents);
sciManager.play();
sciManager.advance();
const pBoard = sciManager.boardAt();
ok('21. Science whiteboard includes visual spec references', pBoard.some((b) => b.type === 'visual'));

console.log(`\nLive Teaching Test Summary: ${fail === 0 ? 'ALL PASS' : fail + ' FAILED'}`);
process.exit(fail ? 1 : 0);
