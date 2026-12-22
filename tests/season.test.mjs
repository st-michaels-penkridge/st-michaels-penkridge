import { test } from 'node:test';
import assert from 'node:assert/strict';
import { easterDay, seasonOn } from '../src/lib/season.ts';

const day = (text) => new Date(`${text}T12:00:00`);

test('Easter Day falls on the published dates', () => {
  for (const date of ['2024-03-31', '2025-04-20', '2026-04-05', '2027-03-28', '2038-04-25']) {
    assert.equal(easterDay(Number(date.slice(0, 4))).toDateString(), day(date).toDateString());
  }
});

test('each season starts and ends on the right day', () => {
  const expected = {
    '2026-01-06': 'christmas', '2026-01-07': 'ordinary',
    '2026-02-17': 'ordinary', '2026-02-18': 'lent', '2026-04-04': 'lent',
    '2026-04-05': 'easter', '2026-05-23': 'easter',
    '2026-05-24': 'pentecost', '2026-05-30': 'pentecost', '2026-05-31': 'ordinary',
    '2026-11-28': 'ordinary', '2026-11-29': 'advent', '2026-12-23': 'advent', '2026-12-24': 'christmas',
  };
  for (const [date, season] of Object.entries(expected)) assert.equal(seasonOn(day(date)), season, date);
});
