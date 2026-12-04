/**
 * Acceptance tests for:
 *  1. Teaching Annotation Engine (Matrix Multiplication reference, Vector Addition, Validator)
 *  2. Quiz Reaction Engine (5 score tiers, first-person Molly voice, streak reaction)
 */
import assert from 'node:assert/strict';
import {
  buildStepAnnotationPlan,
  computeMatrixProduct,
  planMatrixMultiplication,
  validateAnnotations,
} from '../src/services/teaching/annotation/planner.ts';
import {
  buildQuizResultFeedback,
  classifyQuizScore,
  getAnswerReaction,
} from '../src/services/quiz/QuizReactionEngine.ts';

// 1. Reference Matrix Multiplication: A=[[1,2],[3,4]], B=[[5,6],[7,8]] -> C=[[19,22],[43,50]]
const A = [
  [1, 2],
  [3, 4],
];
const B = [
  [5, 6],
  [7, 8],
];
const C = computeMatrixProduct(A, B);
assert.deepEqual(C, [
  [19, 22],
  [43, 50],
]);

const plan = planMatrixMultiplication(A, B);
assert.ok(plan, 'Matrix plan should be created');
assert.equal(plan.matrixMeta?.cellSteps.length, 4, 'Should generate 4 cell steps for 2x2 result');

// Verify C11 = (1×5) + (2×7) = 19 arrows & destination
const c11Arrows = plan.annotations.filter(
  (a) => a.type === 'curved_arrow' && a.id.startsWith('m-arrow-1-1-')
);
assert.equal(c11Arrows.length, 2);
assert.equal(c11Arrows[0].from, 'matrix_A.r1.c1');
assert.equal(c11Arrows[0].to, 'matrix_B.r1.c1');
assert.equal(c11Arrows[0].label, '1×5');
assert.equal(c11Arrows[1].from, 'matrix_A.r1.c2');
assert.equal(c11Arrows[1].to, 'matrix_B.r2.c1');
assert.equal(c11Arrows[1].label, '2×7');
assert.equal(plan.matrixMeta?.cellSteps[0].sum, 19);

// Verify C12 = (1×6) + (2×8) = 22 arrows & destination
const c12Arrows = plan.annotations.filter(
  (a) => a.type === 'curved_arrow' && a.id.startsWith('m-arrow-1-2-')
);
assert.equal(c12Arrows[0].from, 'matrix_A.r1.c1');
assert.equal(c12Arrows[0].to, 'matrix_B.r1.c2');
assert.equal(c12Arrows[1].from, 'matrix_A.r1.c2');
assert.equal(c12Arrows[1].to, 'matrix_B.r2.c2');
assert.equal(plan.matrixMeta?.cellSteps[1].sum, 22);

// Verify auto-detection from text
const autoMat = buildStepAnnotationPlan({
  id: 'step-1',
  role: 'example',
  label: 'Matrix Multiplication',
  content: 'Multiply [[1, 2], [3, 4]] × [[5, 6], [7, 8]]',
});
assert.equal(autoMat?.visual?.kind, 'matrix_multiplication');
assert.deepEqual(autoMat?.matrixMeta?.result, [
  [19, 22],
  [43, 50],
]);

// Verify Vector Addition auto-detection
const autoVec = buildStepAnnotationPlan({
  id: 'step-2',
  role: 'question',
  label: 'Practice Question',
  content: 'If A = (3, 2) and B = (1, -4), find the resultant vector A + B.',
});
assert.equal(autoVec?.visual?.kind, 'vector_addition');

// Verify Validator drops unknown semantic IDs & dedupes
const validIds = new Set(['matrix_A.r1.c1', 'matrix_B.r1.c1']);
const validated = validateAnnotations(
  [
    { id: 'ok', type: 'curved_arrow', from: 'matrix_A.r1.c1', to: 'matrix_B.r1.c1', beat: 0 },
    { id: 'ok', type: 'curved_arrow', from: 'matrix_A.r1.c1', to: 'matrix_B.r1.c1', beat: 0 },
    { id: 'bad', type: 'curved_arrow', from: 'matrix_A.r1.c1', to: 'unknown.id', beat: 0 },
  ],
  validIds
);
assert.equal(validated.length, 1);
assert.equal(validated[0].id, 'ok');

// 2. Quiz Reaction Engine
for (const [pct, expectedTier] of [
  [95, 'excellent'],
  [80, 'veryGood'],
  [65, 'progress'],
  [50, 'encourage'],
  [20, 'supportive'],
]) {
  assert.equal(classifyQuizScore(pct).id, expectedTier);
  const fb = buildQuizResultFeedback({ scorePct: pct, correctCount: 3, totalCount: 5, seed: 1 });
  assert.ok(!/molly says|molly is/i.test(fb.headline + ' ' + fb.body), 'Molly must speak in first person');
}
assert.equal(getAnswerReaction(true, 3).sound, 'streak');
assert.equal(getAnswerReaction(false, 0).animation, 'concerned');

console.log('ALL ACCEPTANCE TESTS PASSED');
