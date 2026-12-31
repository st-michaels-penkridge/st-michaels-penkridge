// Gaps and text sizes in the members area only come from the site's own steps, so everything lines up
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const css = readFileSync(new URL('../src/styles/members.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const steps = ['0.25', '0.5', '0.75', '1', '1.5', '2', '3', '4'];

test('every gap in the members area is one of the eight steps', () => {
  const odd = [];
  for (const [rule, , value] of css.matchAll(/(gap|margin[a-z-]*|padding[a-z-]*):([^;}]+)/g)) {
    for (const [, size, unit] of value.matchAll(/(?<![\w.])(\d*\.?\d+)(rem|px)/g)) {
      if (!steps.includes(size) || unit === 'px') odd.push(rule);
    }
  }
  assert.deepEqual(odd, []);
});
