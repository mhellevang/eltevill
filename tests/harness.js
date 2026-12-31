'use strict';

// Laster index.html inn i jsdom for DOM-tester. Hver <script src="src/*.js">
// erstattes med innholdet inline, så jsdom slipper å hente noe over nett.

const path = require('path');
const fs = require('fs');
const { JSDOM } = require('jsdom');

const ROOT = path.join(__dirname, '..');

// Samme rekkefølge som i index.html.
const SRC_SCRIPTS = [
  'src/tema.js',
  'src/i18n.js',
  'src/logic.js',
  'src/plantilstand.js',
  'src/app.js',
];

async function loadPage(opts = {}) {
  const lang = opts.lang || 'nb';
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const inlinedHtml = SRC_SCRIPTS.reduce((acc, src) => {
    const code = fs.readFileSync(path.join(ROOT, src), 'utf8');
    return acc.replace(`<script src="${src}"></script>`, () => `<script>${code}</script>`);
  }, html);

  const dom = new JSDOM(inlinedHtml, {
    url: 'http://localhost:8765/',
    runScripts: 'dangerously',
    pretendToBeVisual: true,
    beforeParse(window) {
      window.scrollTo = () => {};
      window.confirm = () => true;
      window.matchMedia = () => ({ matches: false, addEventListener() {} });
      try {
        window.localStorage.setItem('eltevill-lang', lang);
        if (opts.rawState != null) window.localStorage.setItem('eltevill-state', opts.rawState);
        else if (opts.seedState != null) window.localStorage.setItem('eltevill-state', JSON.stringify(opts.seedState));
      } catch (e) {}
    }
  });
  const { window } = dom;

  await new Promise(resolve => {
    if (window.document.readyState === 'complete') resolve();
    else window.addEventListener('load', resolve, { once: true });
  });
  await tick(window, 0);

  return {
    window,
    document: window.document,
    tick: ms => tick(window, ms),
    close: () => window.close(),
  };
}

function tick(window, ms = 0) {
  return new Promise(resolve => window.setTimeout(resolve, ms));
}

function fire(window, target, type, init = {}) {
  const event = type === 'click' || type.startsWith('mouse')
    ? new window.MouseEvent(type, { bubbles: true, cancelable: true, ...init })
    : new window.Event(type, { bubbles: true, ...init });
  target.dispatchEvent(event);
  return event;
}

module.exports = { loadPage, fire };
