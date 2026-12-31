'use strict';

// DOM-tester via jsdom. Laster index.html og kjører appen mot ekte DOM.

const test = require('node:test');
const assert = require('node:assert/strict');
const { loadPage, fire } = require('./harness');

const savedState = document => JSON.parse(document.defaultView.localStorage.getItem('eltevill-state'));

test('standardsiden viser oppskrift, bakeplan og oppstartsvalg', async () => {
  const { window, document, close } = await loadPage();
  try {
    assert.match(document.getElementById('summary').textContent, /4 pizzaer/);
    assert.equal(document.querySelectorAll('#ingredients tr').length, 4);
    assert.equal(document.querySelectorAll('#steps li').length, 4);
    assert.equal(document.getElementById('bake-heading').closest('section').hidden, true);
    assert.equal(document.querySelector('.settings').hidden, false);
    assert.equal(document.getElementById('bake-start').closest('.card').hidden, false);
    assert.equal(window.getComputedStyle(document.getElementById('warning')).display, 'none');
  } finally {
    close();
  }
});

test('korrupt eller utdatert lagret state krasjer ikke', async () => {
  for (const opts of [
    { seedState: { style: 'x', method: 42, count: 'fire', bulkHours: null, proofHours: 7, measuredTempC: 99 } },
    { rawState: '{ikke json' },
    { rawState: '[]' },
  ]) {
    const { document, close } = await loadPage(opts);
    try {
      assert.equal(document.getElementById('count').value, '4');
      assert.equal(document.getElementById('bulkHours.long').value, '20');
      assert.equal(document.querySelector('input[name="style"][value="neapolitan"]').checked, true);
      assert.match(document.getElementById('summary').textContent, /4 pizzaer/);
    } finally {
      close();
    }
  }
});

test('gammel baking ryddes bort, pågående baking gjenopptas', async () => {
  const DAY = 24 * 3600 * 1000;
  const now = Date.now();

  const stale = await loadPage({
    seedState: { baking: true, anchor: { edge: 'start', time: now - 5 * DAY, day: null }, measuredTempC: 26 },
  });
  try {
    const { document } = stale;
    assert.equal(document.querySelector('.settings').hidden, false);
    assert.equal(document.getElementById('bake-heading').closest('section').hidden, true);
    assert.equal(savedState(document).baking, false);
    assert.equal(document.getElementById('start').disabled, false);
  } finally {
    stale.close();
  }

  const active = await loadPage({
    seedState: { baking: true, anchor: { edge: 'start', time: now - 60 * 1000, day: null }, measuredTempC: 26 },
  });
  try {
    const { document } = active;
    assert.equal(document.querySelector('.settings').hidden, true);
    assert.equal(document.getElementById('bake-heading').closest('section').hidden, false);
    assert.equal(document.getElementById('start').disabled, true);
    assert.equal(document.getElementById('bake').disabled, true);
    for (const control of document.querySelectorAll('[data-edge], [data-day]')) assert.equal(control.disabled, true);
    assert.match(document.getElementById('next-time').textContent, /om |siden /);
    assert.equal(document.getElementById('measured').value, '26');
  } finally {
    active.close();
  }
});

test('starttiden kan ikke endres mens bakingen pågår', async () => {
  const now = Date.now();
  const anchor = { edge: 'start', time: now, day: null };
  const { window, document, close } = await loadPage({ seedState: { baking: true, anchor } });
  try {
    const start = document.getElementById('start');
    start.value = '03:17';
    fire(window, start, 'input');
    assert.equal(savedState(document).anchor.time, anchor.time);
    assert.equal(start.disabled, true);

    const day = document.querySelector('[data-day="start"]');
    fire(window, day, 'change');
    assert.equal(savedState(document).anchor.time, anchor.time);

    fire(window, document.getElementById('bake-stop'), 'click');
    assert.equal(savedState(document).baking, false);
    assert.equal(document.querySelector('.settings').hidden, false);
    assert.equal(document.getElementById('start').disabled, false);
  } finally {
    close();
  }
});

test('for varm deig varsler når bulkhevingen ikke kan reddes', async () => {
  const now = Date.now();
  const { window, document, close } = await loadPage({
    seedState: { rise: 'short', baking: true, anchor: { edge: 'start', time: now, day: null } },
  });
  try {
    const measured = document.getElementById('measured');
    measured.value = '35';
    fire(window, measured, 'input');
    const expected = window.EltevillI18n.TEXTS['measure.clampedWarm'][0];
    assert.ok(document.getElementById('adjusted').textContent.includes(expected));
    assert.ok(document.getElementById('adjusted').textContent.includes(window.EltevillI18n.TEXTS['measure.tooWarm'][0]));
    assert.doesNotMatch(document.getElementById('steps').textContent, /Bulkheving/);
  } finally {
    close();
  }
});

test('engelsk tekst og tema følger lagrede valg', async () => {
  const { document, close } = await loadPage({ lang: 'en' });
  try {
    assert.equal(document.documentElement.lang, 'en');
    assert.match(document.getElementById('summary').textContent, /pizzas/);
    assert.match(document.title, /pizza dough calculator/i);
  } finally {
    close();
  }
});
