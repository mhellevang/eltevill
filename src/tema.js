'use strict';

// Lastes i <head>, så siden ikke blinker i feil tema.
(function () {
  const KEY = 'eltevill-theme';
  const dark = matchMedia('(prefers-color-scheme: dark)');
  let choice = 'auto';
  try {
    choice = localStorage.getItem(KEY) || 'auto';
  } catch {}

  const apply = () => {
    const theme = choice === 'auto' ? (dark.matches ? 'dark' : 'light') : choice;
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]').content = theme === 'dark' ? '#6b231d' : '#f6cdc8';
  };
  apply();
  dark.addEventListener('change', apply);

  window.EltevillTema = {
    choice: () => choice,
    choose(value) {
      choice = value;
      try {
        localStorage.setItem(KEY, value);
      } catch {}
      apply();
    }
  };
})();
