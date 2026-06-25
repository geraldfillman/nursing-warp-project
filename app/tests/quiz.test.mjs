import test from 'node:test';
import assert from 'node:assert/strict';

import {
  createRanking,
  recordPick,
  isComplete,
  currentPriorityIndex,
  score,
} from '../src/quiz.js';

test('records a priority ranking immutably and ignores duplicate picks', () => {
  const start = createRanking();
  const first = recordPick(start, 'E');
  const duplicate = recordPick(first, 'E');

  assert.deepEqual(start.picks, []);
  assert.deepEqual(first.picks, ['E']);
  assert.equal(duplicate, first);
  assert.equal(currentPriorityIndex(first), 2);
});

test('scores a complete ranking against the answer key', () => {
  let ranking = createRanking();
  for (const patient of ['E', 'C', 'D', 'B', 'A']) {
    ranking = recordPick(ranking, patient);
  }

  assert.equal(isComplete(ranking), true);
  assert.equal(score(ranking).correct, 5);
});
