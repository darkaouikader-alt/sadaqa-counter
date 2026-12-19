import { test } from 'node:test';
import assert from 'node:assert/strict';
import { freshQada, addOwed, markDone, setOwed, qadaSummary, planPerDay, daysNeeded, cleanQada, LOG_MAX } from '../js/qada-core.js';

test('ajout à toutes les prières puis rattrapage', () => {
  const q = freshQada();
  assert.equal(addOwed(q, -1, 60), 300);
  assert.deepEqual(q.owed, [60, 60, 60, 60, 60]);
  assert.equal(markDone(q, 0), true);
  assert.deepEqual(q.owed, [59, 60, 60, 60, 60]);
  assert.deepEqual(q.done, [1, 0, 0, 0, 0]);
  const s = qadaSummary(q);
  assert.equal(s.owed, 299);
  assert.equal(s.done, 1);
  assert.equal(s.today, 1);
});

test('on ne peut pas rattraper une prière qui n’est pas due', () => {
  const q = freshQada();
  assert.equal(markDone(q, 2), false);
  assert.deepEqual(q.done, [0, 0, 0, 0, 0]);
  assert.equal(q.log.length, 0);
});

test('correction manuelle et nombres invalides', () => {
  const q = freshQada();
  assert.equal(setOwed(q, 4, 12), true);
  assert.equal(setOwed(q, 4, 12), false);
  assert.equal(addOwed(q, 1, 0), 0);
  assert.equal(addOwed(q, 1, -3), 0);
  setOwed(q, 3, -5);
  assert.deepEqual(q.owed, [0, 0, 0, 0, 12]);
});

test('planning du séjour', () => {
  assert.equal(planPerDay(300, 10), 30);
  assert.equal(planPerDay(301, 10), 31);
  assert.equal(planPerDay(0, 10), null);
  assert.equal(planPerDay(10, 0), null);
  assert.equal(daysNeeded(300, 25), 12);
});

test('nettoyage des données importées', () => {
  const q = cleanQada({ owed: [3, -1, 'x', 2.5, 7], done: [1], log: [{ t: 1, i: 0, k: 'done', n: 1 }, { t: 2, i: 9, k: 'done', n: 1 }, null], stayDays: 0 });
  assert.deepEqual(q.owed, [3, 0, 0, 0, 7]);
  assert.deepEqual(q.done, [1, 0, 0, 0, 0]);
  assert.equal(q.log.length, 1);
  assert.equal(q.stayDays, null);
  assert.deepEqual(cleanQada(undefined), freshQada());
});

test('historique limité', () => {
  const q = freshQada();
  addOwed(q, 0, LOG_MAX + 50);
  for (let i = 0; i < LOG_MAX + 10; i++) markDone(q, 0);
  assert.equal(q.log.length, LOG_MAX);
  assert.equal(q.done[0], LOG_MAX + 10);
});
