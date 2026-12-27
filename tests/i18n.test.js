'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const I = require('../src/i18n.js');
const L = require('../src/logic.js');

const read = path => readFileSync(join(__dirname, '..', path), 'utf8');

test('begge språk har tekst, med de samme parameterne', () => {
  const params = text => [...new Set(text.match(/\{\w+\}/g))].sort();
  for (const [key, texts] of Object.entries(I.TEXTS)) {
    assert.ok(texts.length === 2 && texts.every(Boolean), key);
    assert.deepEqual(params(texts[0]), params(texts[1]), key);
  }
});

test('alle nøkler i HTML finnes, og den norske teksten er lik', () => {
  const html = read('index.html');
  for (const [, key, text] of html.matchAll(/data-i18n="([^"]+)">([^<]*)</g)) assert.equal(text, I.TEXTS[key]?.[0], key);
  for (const [, text, key] of html.matchAll(/aria-label="([^"]+)" data-i18n-label="([^"]+)"/g)) assert.equal(text, I.TEXTS[key]?.[0], key);
});

test('alle nøkler i app.js finnes', () => {
  for (const [, key] of read('src/app.js').matchAll(/\bt\('([^']+)'/g)) assert.ok(I.TEXTS[key], key);
});

test('alle ovner har navn', () => {
  for (const { baking } of Object.values(L.STYLES)) {
    for (const oven of Object.keys(baking)) assert.ok(I.TEXTS[`oven.${oven}`], oven);
  }
});

test('språket gjettes fra nettleseren', () => {
  assert.equal(I.detectLang(['nn-NO', 'en']), 'nb');
  assert.equal(I.detectLang(['en-US', 'nb']), 'en');
  assert.equal(I.detectLang(['de', 'no']), 'nb');
  assert.equal(I.detectLang(['fr-FR']), 'en');
});
