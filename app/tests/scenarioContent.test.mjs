import test from 'node:test';
import assert from 'node:assert/strict';

test('tablet scenario copy is generated from the authoritative Scenario source', async () => {
  const { NURSING_PRIORITIZATION_SCENARIO: source } =
    await import('../../scenario/nursing-prioritization.js');
  const { NURSING_PRIORITIZATION_SCENARIO: tabletCopy } =
    await import('../../tablet/scenario.js');

  assert.deepEqual(tabletCopy, source);
});

test('Scenario source carries the clinical facts used by both surfaces', async () => {
  const { NURSING_PRIORITIZATION_SCENARIO: scenario } =
    await import('../../scenario/nursing-prioritization.js');

  assert.deepEqual(scenario.correctOrder, ['E', 'C', 'D', 'B', 'A']);
  assert.equal(scenario.patients.length, 5);
  assert.equal(new Set(scenario.patients.map((p) => p.id)).size, 5);
  assert.equal(scenario.infoCards.length, 10);

  for (const [index, patientId] of scenario.correctOrder.entries()) {
    const patient = scenario.patients.find((p) => p.id === patientId);
    assert.equal(patient?.correctPriority, index + 1);
    assert.equal('infoVideoId' in patient, false);
  }
});
