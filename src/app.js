'use strict';

(function () {
  const L = window.EltevillLogic;
  const STORAGE_KEY = 'eltevill-state';
  const AMOUNT_PATHS = new Set(['count', 'ballGrams', 'panLengthCm', 'panWidthCm', 'gramsPerCm2']);
  const $ = selector => document.querySelector(selector);
  const $$ = selector => [...document.querySelectorAll(selector)];

  const load = () => {
    let saved = {};
    try {
      saved = JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
    } catch {}
    return {
      ...L.DEFAULTS, ...saved,
      bulkHours: { ...L.DEFAULTS.bulkHours, ...saved.bulkHours },
      proofHours: { ...L.DEFAULTS.proofHours, ...saved.proofHours }
    };
  };
  const save = () => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {}
  };

  const state = load();
  if (state.anchor && L.bakePlan(state, Date.now()).bake < Date.now()) {
    state.anchor = null;
    state.measuredTempC = null;
  }

  const getPath = path => path.split('.').reduce((value, key) => value[key], state);
  const setPath = (path, value) => {
    const keys = path.split('.');
    const last = keys.pop();
    keys.reduce((target, key) => target[key], state)[last] = value;
  };

  const number = (value, decimals = 0) =>
    value.toLocaleString('nb-NO', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  const plain = value => value.toLocaleString('nb-NO', { maximumFractionDigits: 2 });
  const grams = value => `${number(value)} g`;
  const smallGrams = value => (value < 0.05 ? 'under 0,1 g' : `${number(value, 1)} g`);
  const dayStart = ms => new Date(ms).setHours(0, 0, 0, 0);
  const clock = ms => {
    const days = Math.round((dayStart(ms) - dayStart(Date.now())) / 864e5);
    const day = { '-1': 'i går', 0: 'i dag', 1: 'i morgen' }[days] ||
      new Date(ms).toLocaleDateString('nb-NO', { weekday: 'long', ...(Math.abs(days) > 6 && { day: 'numeric', month: 'long' }) });
    return `${day} ${new Date(ms).toLocaleTimeString('nb-NO', { hour: '2-digit', minute: '2-digit' })}`;
  };
  const inputTime = ms => {
    const date = new Date(ms);
    return new Date(ms - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  };
  const duration = hours => {
    const minutes = Math.round(hours * 12) * 5;
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    return [h && `${h}\xa0t`, m && `${m}\xa0min`].filter(Boolean).join(' ') || '0 min';
  };

  function amountText(recipe) {
    return state.style === 'pan'
      ? `${state.count} ${state.count === 1 ? 'panne' : 'panner'} på ${plain(state.panLengthCm)} × ${plain(state.panWidthCm)} cm`
      : `${state.count} ${state.count === 1 ? 'pizza' : 'pizzaer'} på ${grams(recipe.doughEach)}`;
  }

  function renderDoughs(recipe) {
    const pan = state.style === 'pan';
    // Diameter følger emnevekten ved lik tykkelse, forankret i 30 cm for 250 g.
    const width = pan ? state.panLengthCm : 30 * Math.sqrt(recipe.doughEach / 250);
    const height = pan ? state.panWidthCm : width;
    const columns = state.count <= 3 ? state.count : Math.ceil(Math.sqrt(state.count));
    const rows = Math.ceil(state.count / columns);
    const gap = 5;
    const shapes = Array.from({ length: state.count }, (_, i) => {
      const row = Math.floor(i / columns);
      const inRow = row === rows - 1 ? state.count - row * columns : columns;
      const x = (i % columns) * (width + gap) + (columns - inRow) * (width + gap) / 2;
      const y = row * (height + gap);
      return pan
        ? `<rect class="dough" x="${x}" y="${y}" width="${width}" height="${height}" rx="3" stroke-width="2"/>`
        : `<circle class="dough" cx="${x + width / 2}" cy="${y + width / 2}" r="${width / 2 - 1.5}" stroke-width="3"/>`;
    });
    const svg = $('#doughs');
    svg.setAttribute('viewBox', `-2 -2 ${columns * (width + gap) - gap + 4} ${rows * (height + gap) - gap + 4}`);
    svg.setAttribute('aria-label', amountText(recipe));
    svg.innerHTML = shapes.join('');
  }

  function renderRecipe(recipe) {
    const yeastName = state.leaven === 'fresh' ? 'Ferskgjær' : 'Tørrgjær';
    const rows = [
      ['Vann', `${recipe.hydration} %`, grams(recipe.water)],
      ['Salt', `${plain(recipe.salt / recipe.flour * 100)} %`, grams(recipe.salt)],
      ...(recipe.oil ? [['Olivenolje', `${plain(recipe.oil / recipe.flour * 100)} %`, grams(recipe.oil)]] : []),
      [yeastName, `${plain(recipe.yeastPct)} %`, smallGrams(recipe.yeast)]
    ];
    $('#summary').textContent = `${amountText(recipe)}, ${grams(recipe.dough)} deig`;
    $('#ingredients').innerHTML = rows
      .map(([name, pct, amount]) => `<tr><th scope="row">${name}</th><td>${pct}</td><td>${amount}</td></tr>`).join('');
    $('#bar').innerHTML = [['Mel', '', grams(recipe.flour)], ...rows].filter(([name]) => name !== 'Olivenolje')
      .map(([name, , amount]) => `<span>${name}<b>${amount}</b></span>`).join('');
  }

  function mixStep() {
    if (state.method === 'noKnead') {
      return ['Bland', 'Rør alt sammen til det ikke er tørt mel igjen. Dekk til bollen.'];
    }
    if (state.method === 'hand') {
      return ['Elt for hånd', `Bland alt og elt til deigen er glatt og elastisk. Stopp senest ved ${L.MAX_KNEADED_TEMP_C} °C.`];
    }
    return ['Elt i kjøkkenmaskin', `Start med halve vannet og spe på resten. Elt i 12–14 minutter, til deigen er glatt og kan strekkes tynt. Stopp senest ved ${L.MAX_KNEADED_TEMP_C} °C.`];
  }

  function steps(recipe, plan) {
    const pan = state.style === 'pan';
    const cold = state.rise === 'cold';
    const [bulk, second, temper] = L.actualPhases(state);
    const each = grams(recipe.doughEach);
    const divide = state.count === 1 ? 'Form deigen til en stram kule.' : `Del i ${state.count} emner på ${each} og form dem til stramme kuler.`;
    const intoPan = 'Legg deigen i oljet panne og trekk den utover. Trekker den seg sammen, la den hvile litt og prøv igjen.';
    const { tempC, minMinutes, maxMinutes } = recipe.baking;
    return [
      [...mixStep(), plan.start],
      ...(bulk.hours ? [[`Hev i ${duration(bulk.hours)}`, `Tildekket, ved ${state.roomTempC} °C.`]] : []),
      ['Form', pan && !cold ? `${state.count === 1 ? '' : `Del i ${state.count} på ${each}. `}${intoPan}` : divide, plan.shape],
      cold
        ? [`Kaldhev i ${duration(second.hours)}`, `Tildekket i kjøleskapet, ved ${state.fridgeTempC} °C.`]
        : [`Etterhev i ${duration(second.hours)}`, `Tildekket, ved ${state.roomTempC} °C.`],
      ...(cold ? [[`Ta ut ${duration(temper.hours)} før steking`, pan ? intoPan : 'La emnene stå tildekket på benken.', plan.temper]] : []),
      ['Stek', `${tempC} °C i ${minMinutes}–${maxMinutes} minutter.${pan ? '' : ' Strekk emnene ut for hånd, uten kjevle.'}`, plan.bake]
    ];
  }

  function renderMeasurement() {
    const measured = state.measuredTempC;
    const input = $('#measured');
    if (input !== document.activeElement) input.value = measured ?? '';
    $('#expected').textContent = `Planen regner med ${number(L.expectedDoughTempC(state))} °C`;
    let text = '';
    if (measured != null) {
      const planned = L.risePhases(state)[0].hours;
      const adjusted = L.actualPhases(state)[0].hours;
      text = Math.abs(adjusted - planned) < 1 / 12
        ? 'Hold deg til planen.'
        : `Form deigen etter ${duration(adjusted)} i stedet for ${duration(planned)}.`;
      if (state.method !== 'noKnead' && measured > L.MAX_KNEADED_TEMP_C) text = `Deigen er for varm, ikke elt mer. ${text}`;
    }
    $('#adjusted').textContent = text;
  }

  // Utledede felt viser det oppskriften faktisk bruker, ikke det som ligger lagret.
  function shownValue(path, recipe) {
    if (path === 'hydration') return recipe.hydration;
    if (path === 'flourGrams') return Math.round(recipe.flour);
    if (state.flourGrams != null) {
      if (path === 'ballGrams') return Math.round(recipe.doughEach);
      if (path === 'gramsPerCm2') return Number((recipe.doughEach / (state.panLengthCm * state.panWidthCm)).toFixed(2));
    }
    return getPath(path);
  }

  function renderPlan(recipe, plan) {
    $$('[data-edge]').forEach(input => {
      if (input !== document.activeElement) input.value = inputTime(plan[input.dataset.edge]);
    });
    const late = state.anchor?.edge === 'bake' && plan.start < Date.now();
    $('#late').hidden = !late;
    $('#late').textContent = late
      ? `Planen startet ${clock(plan.start)}. Er du ikke i gang, velg senere steking eller kortere heving.` : '';
    $('#plan-reset').hidden = !state.anchor;
    $('#steps').innerHTML = steps(recipe, plan).map(([title, body, time]) =>
      `<li>${time ? `<time>${clock(time)}</time>` : ''}<strong>${title}</strong>${body}</li>`).join('');
  }

  function render() {
    const recipe = L.computeRecipe(state);
    const active = new Set([state.style, state.method, state.rise]);
    $$('[data-show]').forEach(element => { element.hidden = !active.has(element.dataset.show); });
    $$('input[type="radio"]').forEach(input => { input.checked = state[input.name] === input.value; });
    $$('[data-path]').forEach(input => {
      if (input === document.activeElement) return;
      input.value = shownValue(input.dataset.path, recipe);
    });
    const { min, max } = L.hydrationRange(state);
    $('#hydration-note').textContent = `Forslag for valgt ovn: ${min}–${max} %.`;
    $('#hydration-reset').hidden = state.hydration == null;
    $('#warning').hidden = !L.warnings(state).includes('noKneadShortRise');
    renderPlan(recipe, L.bakePlan(state, Date.now()));
    $('#flour-reset').hidden = state.flourGrams == null;
    $('#flour-reset').textContent = state.style === 'pan'
      ? `Tilbake til ${plain(state.gramsPerCm2)} g deig per cm²`
      : `Tilbake til ${plain(state.ballGrams)} g per pizza`;
    renderDoughs(recipe);
    renderRecipe(recipe);
    renderMeasurement();
    save();
  }

  document.addEventListener('input', ({ target }) => {
    if (target.type === 'radio') {
      state[target.name] = target.value;
      if (target.name === 'style' || target.name === 'oven') state.hydration = null;
      if (target.name === 'style') state.flourGrams = null;
    } else if (target.dataset.edge) {
      if (!target.checkValidity()) return;
      state.anchor = { edge: target.dataset.edge, time: new Date(target.value).getTime() };
      // Ny steketid er en ny plan, og målingen hørte til den forrige deigen.
      if (target.dataset.edge === 'bake') state.measuredTempC = null;
    } else if (target.id === 'measured') {
      if (!target.checkValidity()) return;
      state.measuredTempC = target.value ? target.valueAsNumber : null;
      // Målingen tas når deigen er blandet, så uten valgt tid startet vi nettopp.
      if (!state.anchor && target.value) {
        const { start, mixed } = L.bakePlan(state, Date.now());
        state.anchor = { edge: 'start', time: Date.now() - (mixed - start) };
      }
    } else if (target.dataset.path) {
      if (!target.checkValidity()) return;
      setPath(target.dataset.path, target.valueAsNumber);
      if (AMOUNT_PATHS.has(target.dataset.path)) state.flourGrams = null;
    }
    render();
  });

  document.addEventListener('focusout', ({ target }) => {
    if (target.matches('input')) setTimeout(render);
  });

  document.addEventListener('click', ({ target }) => {
    const button = target.closest('button');
    if (!button) return;
    if (button.id === 'plan-reset') {
      state.anchor = null;
      state.measuredTempC = null;
      render();
    } else if (button.id === 'flour-reset') {
      state.flourGrams = null;
      render();
    } else if (button.id === 'hydration-reset') {
      state.hydration = null;
      render();
    } else if (button.dataset.step) {
      const input = button.parentElement.querySelector('input');
      const by = Number(input.dataset.by);
      const current = input.valueAsNumber || 0;
      const next = !('snap' in input.dataset) ? current + Number(button.dataset.step) * by
        : button.dataset.step === '1' ? (Math.floor(current / by) + 1) * by
          : (Math.ceil(current / by) - 1) * by;
      input.value = Number(Math.min(input.max, Math.max(input.min, next)).toFixed(2));
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }
  });

  render();
  setInterval(render, 60000);
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js');
})();
