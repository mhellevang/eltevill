'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const P = require('../src/plantilstand.js');

const NOW = new Date(2026, 5, 1, 12, 0).getTime();
const HOUR = 3600 * 1000;
const DAY = 24 * HOUR;

test('load(null) gir standardverdiene', () => {
  const { state, resumed } = P.load(null, NOW);
  assert.deepEqual(state, P.defaults());
  assert.equal(state.baking, false);
  assert.equal(state.anchor, null);
  assert.equal(resumed, false);
});

test('gyldig lagret state beholdes og overlever serialize', () => {
  const saved = {
    ...P.defaults(),
    style: 'pan',
    method: 'noKnead',
    rise: 'cold',
    count: 2,
    hydration: 72,
    flourGrams: 400,
    leaven: 'fresh',
    roomTempC: 19,
    waterTempC: 8,
    bulkHours: { short: 5, long: 12, cold: 2 },
    proofHours: { short: 3, long: 6 },
    coldHours: 24,
    temperHours: 2,
    fridgeTempC: 4,
    anchor: { edge: 'bake', time: NOW + 5 * HOUR, day: NOW }
  };
  const { state } = P.load(P.serialize(saved), NOW);
  assert.deepEqual(state, saved);
});

test('ugyldige felter faller tilbake feltvis uten å krasje', () => {
  const raw = JSON.stringify({
    style: 'x',
    method: 42,
    rise: 'ukjent',
    count: '4',
    roomTempC: 99,
    hydration: 10,
    flourGrams: 200,
    leaven: 'fresh',
    bulkHours: { short: 5, long: 'x', cold: 9 },
    proofHours: null,
    baking: 'yes',
    measuredTempC: 25,
    anchor: { edge: 'start', time: NOW, day: null }
  });
  const { state } = P.load(raw, NOW);
  assert.equal(state.style, 'neapolitan');
  assert.equal(state.method, 'mixer');
  assert.equal(state.rise, 'long');
  assert.equal(state.count, 4);
  assert.equal(state.roomTempC, 21);
  assert.equal(state.hydration, null);
  assert.equal(state.flourGrams, 200);
  assert.equal(state.leaven, 'fresh');
  assert.deepEqual(state.bulkHours, { short: 5, long: 20, cold: 1 });
  assert.deepEqual(state.proofHours, { short: 2, long: 4 });
  assert.equal(state.baking, false);
  assert.equal(state.measuredTempC, null);
  assert.deepEqual(state.anchor, { edge: 'start', time: NOW, day: null });
});

test('korrupt lagret JSON krasjer ikke', () => {
  for (const raw of ['{ikke json', '[]', 'null', '"tekst"', JSON.stringify({ anchor: 'x', bulkHours: [] })]) {
    const { state } = P.load(raw, NOW);
    assert.deepEqual(state, P.defaults());
  }
});

test('foreldet baking ryddes bort ved oppstart', () => {
  const saved = {
    baking: true,
    rise: 'long',
    anchor: { edge: 'start', time: NOW - 5 * DAY, day: null },
    measuredTempC: 26
  };
  const { state, resumed } = P.load(JSON.stringify(saved), NOW);
  assert.equal(resumed, false);
  assert.equal(state.baking, false);
  assert.equal(state.anchor, null);
  assert.equal(state.measuredTempC, null);
});

test('pågående baking gjenopptas med målt temperatur', () => {
  const anchor = { edge: 'start', time: NOW - HOUR, day: null };
  const { state, resumed } = P.load(JSON.stringify({ baking: true, anchor, measuredTempC: 26 }), NOW);
  assert.equal(resumed, true);
  assert.equal(state.baking, true);
  assert.deepEqual(state.anchor, anchor);
  assert.equal(state.measuredTempC, 26);
});

test('baking like etter klar-tid gjenopptas innen fristen', () => {
  // Standardplan med lang heving varer 24 t og 25 min.
  const anchor = { edge: 'start', time: NOW - 26 * HOUR, day: null };
  const { state, resumed } = P.load(JSON.stringify({ baking: true, anchor }), NOW);
  assert.equal(resumed, true);
  assert.equal(state.baking, true);
});

test('baking uten startanker gjenopptas ikke', () => {
  for (const anchor of [null, { edge: 'bake', time: NOW + 5 * HOUR, day: null }]) {
    const { state, resumed } = P.load(JSON.stringify({ baking: true, anchor }), NOW);
    assert.equal(resumed, false);
    assert.equal(state.baking, false);
  }
});

test('anker utenfor gyldig tidsvindu forkastes', () => {
  for (const time of [NOW - 40 * DAY, NOW + 20 * DAY, NaN, 'i morgen']) {
    const { state } = P.load(JSON.stringify({ anchor: { edge: 'start', time, day: null } }), NOW);
    assert.equal(state.anchor, null);
  }
});

test('feltbordet og feltene i index.html har samme grenser', () => {
  const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
  const fieldAt = path => {
    const [head, tail] = path.split('.');
    return tail === undefined ? P.FIELDS[head] : P.HOUR_FIELDS[head][tail];
  };
  let checked = 0;
  for (const [, path, min, max] of html.matchAll(/data-path="([^"]+)" min="([^"]+)" max="([^"]+)"/g)) {
    const field = fieldAt(path);
    assert.ok(field, path);
    assert.equal(Number(min), field.min, path);
    assert.equal(Number(max), field.max, path);
    checked++;
  }
  assert.equal(checked, 17);
  const measured = html.match(/id="measured" min="([^"]+)" max="([^"]+)"/);
  assert.ok(measured);
  assert.equal(Number(measured[1]), P.FIELDS.measuredTempC.min);
  assert.equal(Number(measured[2]), P.FIELDS.measuredTempC.max);
});
