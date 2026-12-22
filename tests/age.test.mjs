import { test } from 'node:test';
import assert from 'node:assert/strict';
import { churchAge } from '../src/lib/age.ts';

test('the church has a birthday on 29 September', () => {
  assert.deepEqual(churchAge(new Date(2026, 8, 28, 23, 59, 59)), { years: 799, months: 11 });
  assert.deepEqual(churchAge(new Date(2026, 8, 29)), { years: 800, months: 0 });
  assert.deepEqual(churchAge(new Date(2026, 11, 22)), { years: 800, months: 2 });
  assert.deepEqual(churchAge(new Date(2027, 1, 27)), { years: 800, months: 4 });
  assert.deepEqual(churchAge(new Date(2027, 1, 28)), { years: 800, months: 5 });
});
