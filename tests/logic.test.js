'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../src/logic.js');
const P = require('../src/plantilstand.js');
const yeastTable = require('./gjaertabell.js');

const state = overrides => ({ ...P.defaults(), ...overrides });
const near = (actual, expected, tolerance) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} er ikke ${expected} ± ${tolerance}`);
const withinFactor = (actual, expected, factor) =>
  assert.ok(actual / expected < factor && expected / actual < factor, `${actual} mot ${expected}`);

test('gjærmodellen treffer hele kildetabellen innenfor 25 %', () => {
  assert.equal(yeastTable.length, 95);
  for (const { tempC, hours, pct } of yeastTable) {
    withinFactor(L.yeastPct(hours * L.fermentationFactor(tempC)), pct, 1.25);
  }
});

test('Wilfas 48-timers deig: 0,25 % ferskgjær', () => {
  const r = L.computeRecipe(state({ rise: 'cold', leaven: 'fresh', hydration: 67, coldHours: 48, temperHours: 4.5 }));
  withinFactor(r.yeastPct, 0.25, 1.5);
});

test('Oonis deig ved 18 °C: 0,7 g tørrgjær til 1200 g mel', () => {
  const r = L.computeRecipe(state({ roomTempC: 18, bulkHours: { long: 19 }, proofHours: { long: 5.5 } }));
  withinFactor(r.yeastPct, 0.7 / 12, 2);
});

test('ingrediensene summerer til ønsket deigvekt', () => {
  for (const style of ['neapolitan', 'pan']) {
    for (const leaven of ['dry', 'fresh']) {
      const r = L.computeRecipe(state({ style, leaven }));
      near(r.flour + r.water + r.salt + r.oil + r.yeast, r.dough, 1e-9);
    }
  }
});

test('deigvekt følger emner eller panneareal', () => {
  assert.equal(L.doughGrams(state({ count: 3, ballGrams: 260 })), 780);
  assert.equal(L.doughGrams(state({ style: 'pan', count: 2 })), 1200);
});

test('valgt melmengde styrer deigvekten', () => {
  const s = state({ style: 'pan', count: 1, flourGrams: 350 });
  const r = L.computeRecipe(s);
  assert.equal(r.flour, 350);
  near(r.flour + r.water + r.salt + r.oil + r.yeast, r.dough, 1e-9);
  near(r.doughEach, r.dough, 1e-9);
  assert.equal(r.yeastPct, L.computeRecipe({ ...s, flourGrams: null }).yeastPct);
});

test('ferskgjær er tre ganger tørrgjær', () => {
  near(L.computeRecipe(state({ leaven: 'fresh' })).yeastPct, 3 * L.computeRecipe(state()).yeastPct, 1e-12);
});

test('hydrering foreslås fra stil, men kan overstyres', () => {
  assert.equal(L.computeRecipe(state()).hydration, 67);
  assert.equal(L.computeRecipe(state({ style: 'pan' })).hydration, 68);
  assert.equal(L.computeRecipe(state({ hydration: 72 })).hydration, 72);
});

test('kaldt vann gir mer gjær i eltefri deig, og mest ved kort heving', () => {
  const ratio = rise => {
    const pct = waterTempC => L.computeRecipe(state({ method: 'noKnead', rise, waterTempC })).yeastPct;
    return pct(7) / pct(21);
  };
  assert.ok(ratio('long') > 1);
  assert.ok(ratio('short') > ratio('long'));
});

test('vanntemperaturen påvirker ikke eltet deig', () => {
  assert.equal(L.computeRecipe(state({ waterTempC: 7 })).yeast, L.computeRecipe(state({ waterTempC: 14 })).yeast);
});

test('fasene arver deigtemperaturen fra fasen før', () => {
  const bulk = { hours: 1, ambientC: 21, tau: 2.5 };
  const fridge = { hours: 24, ambientC: 6, tau: 3 };
  const together = L.effectiveHours([bulk, fridge], 21);
  near(together, 1 + L.effectiveHours([fridge], 21), 1e-9);
  assert.ok(together > 1 + 24 * L.fermentationFactor(6));
});

test('målt deigtemperatur justerer bulkhevingen', () => {
  for (const rise of ['short', 'long', 'cold']) {
    const s = state({ rise });
    near(L.adjustedBulkHours(s, L.expectedDoughTempC(s)), s.bulkHours[rise], 1e-6);
    assert.equal(L.bulkAdjustment(s, L.expectedDoughTempC(s)).clamped, null);
    assert.ok(L.adjustedBulkHours(s, 26) < s.bulkHours[rise]);
    assert.ok(L.adjustedBulkHours(s, 20) > s.bulkHours[rise]);
  }
});

test('målt deigtemperatur varsler når budsjettet ikke kan nås', () => {
  const s = state({ rise: 'short' });
  const warm = L.bulkAdjustment(s, 35);
  assert.equal(warm.clamped, 'tooWarm');
  assert.equal(warm.hours, 0);
  const normal = L.bulkAdjustment(s, 24);
  assert.equal(normal.clamped, null);
  assert.ok(normal.hours > 0);
});

const HOUR = 60 * 60 * 1000;
const NOW = Date.UTC(2026, 0, 10, 12);

test('bakeplanen starter nå uten anker, med stegene i rekkefølge', () => {
  const plan = L.bakePlan(state({ rise: 'cold' }), NOW);
  assert.equal(plan.start, NOW);
  assert.equal(plan.temper - plan.shape, 48 * HOUR);
  assert.equal(plan.bake - plan.temper, 4 * HOUR);
  assert.ok(plan.start < plan.mixed && plan.mixed < plan.shape);
  assert.equal(L.bakePlan(state(), NOW).temper, null);
});

test('start og steking er to ender av samme plan', () => {
  for (const rise of ['short', 'long', 'cold']) {
    const fromStart = L.bakePlan(state({ rise, anchor: { edge: 'start', time: NOW } }), 0);
    const fromBake = L.bakePlan(state({ rise, anchor: { edge: 'bake', time: fromStart.bake } }), 0);
    near(fromBake.start, NOW, 1);
    near(fromBake.bake, fromStart.bake, 1);
  }
});

test('målt deigtemperatur flytter resten av planen, ikke starten', () => {
  for (const edge of ['start', 'bake']) {
    const s = state({ anchor: { edge, time: NOW } });
    const planned = L.bakePlan(s, 0);
    const warm = L.bakePlan({ ...s, measuredTempC: 26 }, 0);
    assert.equal(warm.start, planned.start);
    assert.ok(warm.shape < planned.shape);
    near(planned.bake - warm.bake, planned.shape - warm.shape, 1);
  }
});

test('eltefri med kort heving gir advarsel', () => {
  assert.deepEqual(L.warnings(state({ method: 'noKnead', rise: 'short' })), ['noKneadShortRise']);
  assert.deepEqual(L.warnings(state({ method: 'noKnead', rise: 'long' })), []);
});

test('klokkeslett uten valgt dag havner på første dag planen rekker', () => {
  const now = new Date(2027, 0, 4, 20, 0).getTime();
  const at = (edge, clock, day = null) => new Date(L.anchorTime(state(), edge, clock, day, now));
  assert.deepEqual(at('start', '20:00'), new Date(2027, 0, 4, 20, 0));
  assert.deepEqual(at('start', '19:00'), new Date(2027, 0, 5, 19, 0));
  assert.deepEqual(at('bake', '18:00'), new Date(2027, 0, 6, 18, 0));
  assert.deepEqual(at('bake', '18:00', new Date(2027, 0, 9).getTime()), new Date(2027, 0, 9, 18, 0));
});
