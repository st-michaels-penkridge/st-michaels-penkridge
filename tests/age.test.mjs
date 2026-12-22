import { test } from 'node:test';
import assert from 'node:assert/strict';
import { churchAge } from '../src/lib/age.ts';

test('the church has a birthday on 29 September', () => {
  const before = churchAge(new Date(2026, 8, 28, 23, 59, 59));
  assert.deepEqual(before, { years: 799, days: 364, hours: 23, minutes: 59, seconds: 59 });
  const birthday = churchAge(new Date(2026, 8, 29));
  assert.deepEqual(birthday, { years: 800, days: 0, hours: 0, minutes: 0, seconds: 0 });
});
