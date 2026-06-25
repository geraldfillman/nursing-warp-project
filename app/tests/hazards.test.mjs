// Guards the patient -> safety-item mapping that drives the Inspect-tab fill-in (self-check)
// and the Review tab's by-patient grouping. The mapping must be a bijection onto the 10 info
// cards: every patient has exactly two items, and every card belongs to exactly one patient.

import test from 'node:test';
import assert from 'node:assert/strict';

import { PATIENT_HAZARDS, INFO_CARDS, PATIENTS, hazardsFor } from '../../tablet/data.js';

test('every patient has exactly two safety items', () => {
  for (const p of PATIENTS) {
    assert.equal(PATIENT_HAZARDS[p.id]?.length, 2, `patient ${p.id} must map to two items`);
  }
});

test('safety items reference real info cards and cover all ten exactly once', () => {
  const cardIds = new Set(INFO_CARDS.map((c) => c.id));
  const used = [];
  for (const p of PATIENTS) {
    for (const id of PATIENT_HAZARDS[p.id]) {
      assert.ok(cardIds.has(id), `item "${id}" must be a real info card`);
      used.push(id);
    }
  }
  // Bijection: 10 references, no duplicates, covering every card.
  assert.equal(used.length, INFO_CARDS.length);
  assert.equal(new Set(used).size, INFO_CARDS.length, 'no info card may belong to two patients');
});

test('hazardsFor returns the patient\'s info-card objects in order', () => {
  const cards = hazardsFor('A');
  assert.deepEqual(cards.map((c) => c.id), PATIENT_HAZARDS.A);
  assert.ok(cards.every((c) => c.label && c.image), 'each hazard card carries a label + image');
  assert.deepEqual(hazardsFor('ZZ'), [], 'unknown patient yields no cards');
});
