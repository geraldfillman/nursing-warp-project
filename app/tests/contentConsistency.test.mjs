// Guards the deliberate content duplication between the cylinder app and the standalone
// tablet dashboard (see docs/adr/0003-tablet-self-contained.md). The tablet keeps its own
// copy of the answer key + patients on purpose (portability), so this test fails CI the
// moment the two drift apart — instead of the cylinder score screen and the tablet Result
// tab silently disagreeing in front of a class.

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  CORRECT_ORDER as APP_ORDER,
  PATIENTS as APP_PATIENTS,
  PATIENT_IDS,
  INSPECT_PATIENT_IDS as APP_INSPECT_IDS,
} from '../src/sceneGraph.js';
import {
  CORRECT_ORDER as TABLET_ORDER,
  PATIENTS as TABLET_PATIENTS,
  INSPECT_IDS as TABLET_INSPECT_IDS,
} from '../../tablet/data.js';

test('tablet answer key matches the cylinder app answer key', () => {
  assert.deepEqual(TABLET_ORDER, [...APP_ORDER]);
});

test('tablet and app agree on the patient set and conditions', () => {
  const tabletById = new Map(TABLET_PATIENTS.map((p) => [p.id, p]));

  assert.deepEqual(
    [...tabletById.keys()].sort(),
    [...PATIENT_IDS].sort(),
    'tablet and app must list the same patient ids',
  );

  for (const id of PATIENT_IDS) {
    assert.equal(
      tabletById.get(id)?.condition,
      APP_PATIENTS[id].condition,
      `condition for patient ${id} must match between tablet and app`,
    );
  }
});

test('tablet and app agree on which patients are inspectable', () => {
  assert.deepEqual(TABLET_INSPECT_IDS, [...APP_INSPECT_IDS]);
});

test('app answer key is consistent with each patient\'s correctPriority', () => {
  APP_ORDER.forEach((pid, i) => {
    assert.equal(
      APP_PATIENTS[pid].correctPriority,
      i + 1,
      `CORRECT_ORDER position ${i + 1} (${pid}) must match its correctPriority`,
    );
  });
});
