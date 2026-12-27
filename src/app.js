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
  if (!state.baking) {
    state.measuredTempC = null;
    if (state.anchor && L.bakePlan(state, Date.now()).bake < Date.now()) state.anchor = null;
  }

  const HELP = {
    style: { neapolitan: 'Tynn bunn, formet for hånd.', pan: 'Tykkere bunn, stekt i panne.' },
    method: {
      noKnead: 'Tiden gjør jobben. Trenger lang eller kald heving.',
      hand: 'Eltes til deigen er glatt og elastisk.',
      mixer: 'Eltes i 12–14 minutter.'
    },
    rise: {
      short: 'På benken, klar samme dag. Trenger mest gjær.',
      long: 'På benken over natten eller lenger. Trenger lite gjær.',
      cold: 'I kjøleskapet i et halvt til tre døgn.'
    }
  };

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
  const smallGrams = value => (value < 0.005 ? 'under 0,01 g' : `${number(value, value < 1 ? 2 : 1)} g`);
  const dayStart = ms => new Date(ms).setHours(0, 0, 0, 0);
  const dayName = ms => {
    const days = Math.round((dayStart(ms) - dayStart(Date.now())) / 864e5);
    return { '-1': 'i går', 0: 'i dag', 1: 'i morgen' }[days] ||
      new Date(ms).toLocaleDateString('nb-NO', Math.abs(days) > 6 ? { weekday: 'short', day: 'numeric', month: 'short' } : { weekday: 'long' });
  };
  const time = ms => new Date(ms).toLocaleTimeString('nb-NO', { hour: '2-digit', minute: '2-digit' });
  const clock = ms => `${dayName(ms)} ${time(ms)}`;
  const minutesText = minutes => {
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    return [h && `${h}\xa0t`, m && `${m}\xa0min`].filter(Boolean).join(' ') || '0 min';
  };
  const duration = hours => minutesText(Math.round(hours * 12) * 5);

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

  function renderRecipe(recipe, plan) {
    const yeastName = state.leaven === 'fresh' ? 'Ferskgjær' : 'Tørrgjær';
    const rows = [
      ['Mel', '', grams(recipe.flour)],
      ['Vann', `${recipe.hydration} %`, grams(recipe.water)],
      ['Salt', `${plain(recipe.salt / recipe.flour * 100)} %`, grams(recipe.salt)],
      ...(recipe.oil ? [['Olivenolje', `${plain(recipe.oil / recipe.flour * 100)} %`, grams(recipe.oil)]] : []),
      [yeastName, `${plain(recipe.yeastPct)} %`, smallGrams(recipe.yeast)]
    ];
    $('#summary').textContent = `${amountText(recipe)}, ${grams(recipe.dough)} deig`;
    $('#ingredients').innerHTML = rows
      .map(([name, pct, amount]) => `<tr><th scope="row">${name}</th><td>${pct}</td><td>${amount}</td></tr>`).join('');
    // 1 g gjær i 99 g vann gir en blanding der 1 g inneholder 0,01 g gjær.
    const mixture = grams(Math.max(1, recipe.yeast * 100));
    $('#dilute').textContent = recipe.yeast < 1
      ? `Vanskelig å veie så lite gjær? Rør 1 g ut i 99 g vann og bruk ${mixture} av blandingen. Trekk ${mixture} fra vannet.` : '';
    const short = { Olivenolje: 'Olje', Ferskgjær: 'Gjær', Tørrgjær: 'Gjær' };
    $('#bar').innerHTML = rows.map(([name, , amount]) => `<span>${short[name] || name}<b>${amount}</b></span>`).join('') +
      `<p>Klar til steking ${clock(plan.bake)}</p>`;
  }

  function mixStep() {
    if (state.method === 'noKnead') {
      return ['Bland', 'Rør alt sammen til det ikke er tørt mel igjen. Dekk til bollen.'];
    }
    if (state.method === 'hand') {
      return ['Elt for hånd', `Bland alt og elt til deigen er glatt og elastisk. Stopp senest ved ${L.MAX_KNEADED_TEMP_C}\xa0°C. Dekk til.`];
    }
    return ['Elt i kjøkkenmaskin', `Start med halve vannet og spe på resten. Elt i 12–14 minutter, til deigen er glatt og kan strekkes tynt. Stopp senest ved ${L.MAX_KNEADED_TEMP_C}\xa0°C. Dekk til.`];
  }

  function steps(recipe, plan) {
    const pan = state.style === 'pan';
    const cold = state.rise === 'cold';
    const [bulk, second, temper] = L.actualPhases(state);
    const each = grams(recipe.doughEach);
    const divide = state.count === 1 ? 'Form deigen til en stram kule. Dekk til.' : `Del i ${state.count} emner på ${each} og form dem til stramme kuler. Dekk til.`;
    const intoPan = 'Legg deigen i oljet panne og trekk den utover. Trekker den seg sammen, la den hvile litt og prøv igjen.';
    const { tempC, minMinutes, maxMinutes } = recipe.baking;
    return [
      [...mixStep(), plan.start],
      ...(bulk.hours ? [[`Bulkheving · ${duration(bulk.hours)} ved ${state.roomTempC}\xa0°C`]] : []),
      ['Form', pan && !cold ? `${state.count === 1 ? '' : `Del i ${state.count} på ${each}. `}${intoPan}` : divide, plan.shape],
      cold
        ? [`Etterheving · ${duration(second.hours)} i kjøleskap, ${state.fridgeTempC}\xa0°C`]
        : [`Etterheving · ${duration(second.hours)} ved ${state.roomTempC}\xa0°C`],
      ...(cold ? [
        ['Ta ut av kjøleskapet', pan ? intoPan : 'La emnene stå tildekket på benken.', plan.temper],
        [`Temperering · ${duration(temper.hours)} ved ${state.roomTempC}\xa0°C`]
      ] : []),
      ['Stek', `${tempC}\xa0°C i ${minMinutes}–${maxMinutes} minutter.${pan ? '' : ' Strekk emnene ut for hånd, uten kjevle.'}`, plan.bake]
    ];
  }

  function renderMeasurement() {
    const measured = state.measuredTempC;
    const input = $('#measured');
    if (input !== document.activeElement) input.value = measured ?? '';
    $('#expected').textContent = `Planen regner med ${number(L.expectedDoughTempC(state))}\xa0°C`;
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

  // Skinna følger klokka, som i Eltefritt: natt, morgen, dag og kveld.
  const RAIL_KEYS = [
    [0, [56, 63, 105]], [4.5, [56, 63, 105]], [7.5, [222, 158, 92]], [10, [235, 200, 122]],
    [16.5, [235, 200, 122]], [19.5, [200, 116, 60]], [23, [56, 63, 105]], [24, [56, 63, 105]]
  ];
  function railColor(ms) {
    const date = new Date(ms);
    const hour = date.getHours() + date.getMinutes() / 60;
    const i = RAIL_KEYS.findIndex(([at]) => at > hour);
    const [h0, from] = RAIL_KEYS[i - 1];
    const [h1, to] = RAIL_KEYS[i];
    return `rgb(${from.map((value, j) => Math.round(value + (to[j] - value) * (hour - h0) / (h1 - h0)))})`;
  }

  function renderRail(plan) {
    const rail = $('#steps');
    const height = rail.offsetHeight;
    const points = [[0, plan.start], ...$$('#steps li[data-time]').map(li =>
      [(li.offsetTop + 12) / height, Number(li.dataset.time)]), [1, plan.bake]];
    const stops = points.slice(1).flatMap(([p1, t1], i) => {
      const [p0, t0] = points[i];
      const samples = Math.max(1, Math.min(24, Math.round((t1 - t0) / 3.6e6)));
      return Array.from({ length: samples }, (_, k) =>
        `${railColor(t0 + (t1 - t0) * k / samples)} ${((p0 + (p1 - p0) * k / samples) * 100).toFixed(1)}%`);
    });
    rail.style.setProperty('--rail', `linear-gradient(${[...stops, `${railColor(plan.bake)} 100%`]})`);
    $('#start-dot').style.background = railColor(plan.start);
    $('#bake-dot').style.background = railColor(plan.bake);
  }

  function renderDays(select, ms) {
    const days = Array.from({ length: state.baking ? 2 : 11 }, (_, i) => {
      const date = new Date(dayStart(Date.now()));
      date.setDate(date.getDate() + i - (state.baking ? 1 : 0));
      return date.getTime();
    });
    const chosen = dayStart(ms);
    const html = [...new Set([...days, chosen])].sort((x, y) => x - y)
      .map(day => `<option value="${day}">${dayName(day)}</option>`).join('');
    // En åpen nedtrekksliste lukkes hvis den bygges på nytt.
    if (select.dataset.html !== html) {
      select.innerHTML = html;
      select.dataset.html = html;
    }
    select.value = chosen;
  }

  function renderPlan(recipe, plan) {
    $$('[data-edge]').forEach(input => {
      if (input !== document.activeElement) input.value = time(plan[input.dataset.edge]);
    });
    $$('[data-day]').forEach(select => renderDays(select, plan[select.dataset.day]));
    $('#bake').disabled = $('[data-day="bake"]').disabled = state.baking;
    const late = state.anchor?.edge === 'bake' && plan.start < Date.now();
    $('#late').hidden = !late;
    $('#late').textContent = late
      ? `Planen startet ${clock(plan.start)}. Er du ikke i gang, velg senere steking eller kortere heving.` : '';
    $('#plan-reset').hidden = state.baking || !state.anchor;
    const list = steps(recipe, plan);
    const next = list.findIndex(([, , at]) => at > Date.now());
    const end = next < 0 ? list.length : next;
    const from = list.findLastIndex(([, , at], i) => i < end && at);
    $('#steps').innerHTML = list.slice(0, -1).map(([title, body, at], i) =>
      `<li${body ? '' : ' class="phase"'}${i && at ? ` data-time="${at}"` : ''}${state.baking && i >= from && i < end ? ' aria-current="step"' : ''}>` +
      `${i && at ? `<i class="dot" style="background:${railColor(at)}"></i>` : ''}<div><strong>${title}</strong>` +
      `${i && at ? `<time>${time(at)} <small>${dayName(at)}</small></time>` : ''}</div>${body ? `<p>${body}</p>` : ''}</li>`).join('');
    $('#bake-body').textContent = list.at(-1)[1];
    renderRail(plan);
    const atNight = list.slice(1).find(([, , at]) => at && (new Date(at).getHours() < 6 || new Date(at).getHours() >= 23));
    $('#night').hidden = state.baking || !atNight;
    $('#night').textContent = atNight ? `«${atNight[0]}» havner midt på natten, ${clock(atNight[2])}. Endre start eller steketid om det ikke passer.` : '';
    if (state.baking) renderBaking(list[next], plan);
  }

  function renderBaking(next, plan) {
    $('#bake-choices').textContent = ['style', 'method', 'rise', 'oven']
      .map(name => $(`input[name="${name}"]:checked + span`).textContent).join(' · ');
    $('#next-title').textContent = next ? `Neste: ${next[0]}` : 'Klar til steking';
    $('#next-time').textContent = next
      ? `om ${minutesText(Math.ceil((next[2] - Date.now()) / 60000))}, ${clock(next[2])}`
      : `siden ${clock(plan.bake)}`;
  }

  function render() {
    const recipe = L.computeRecipe(state);
    const active = new Set([state.style, state.method, state.rise, state.baking ? 'baking' : 'planning']);
    $$('[data-show]').forEach(element => { element.hidden = !active.has(element.dataset.show); });
    $$('input[type="radio"]').forEach(input => { input.checked = state[input.name] === input.value; });
    $$('[data-path]').forEach(input => {
      if (input === document.activeElement) return;
      input.value = shownValue(input.dataset.path, recipe);
    });
    $$('.row').forEach(row => {
      const input = row.querySelector('input');
      const share = value => `${Math.max(0, Math.min(1, (value - input.min) / (input.max - input.min))) * 100}%`;
      input.style.width = `${Math.max(2, input.value.length) + .5}ch`;
      row.style.setProperty('--fill', share(input.valueAsNumber || 0));
      if (input.id === 'hydration') {
        const range = L.hydrationRange(state);
        row.style.setProperty('--from', share(range.min));
        row.style.setProperty('--to', share(range.max));
      }
    });
    $$('[data-step]').forEach(button => {
      const input = button.closest('.row').querySelector('input');
      button.disabled = button.dataset.step === '1' ? input.valueAsNumber >= input.max : input.valueAsNumber <= input.min;
    });
    Object.entries(HELP).forEach(([name, texts]) => { $(`#${name}-help`).textContent = texts[state[name]]; });
    const { min, max } = L.hydrationRange(state);
    $('#hydration-note').textContent = `Forslag for valgt ovn: ${min}–${max} %.`;
    $('#hydration-reset').hidden = state.hydration == null;
    $('#warning').hidden = !L.warnings(state).includes('noKneadShortRise');
    const plan = L.bakePlan(state, Date.now());
    renderPlan(recipe, plan);
    $('#flour-reset').hidden = state.flourGrams == null;
    $('#flour-reset').textContent = state.style === 'pan'
      ? `Tilbake til ${plain(state.gramsPerCm2)} g deig per cm²`
      : `Tilbake til ${plain(state.ballGrams)} g per pizza`;
    renderDoughs(recipe);
    renderRecipe(recipe, plan);
    renderMeasurement();
    save();
  }

  const rangeError = document.createElement('p');
  rangeError.className = 'error';
  rangeError.setAttribute('role', 'alert');

  document.addEventListener('input', ({ target }) => {
    rangeError.remove();
    if (target.type === 'radio') {
      state[target.name] = target.value;
      if (target.name === 'style' || target.name === 'oven') state.hydration = null;
      if (target.name === 'style') state.flourGrams = null;
    } else if (target.dataset.edge) {
      if (!target.checkValidity()) return;
      const edge = target.dataset.edge;
      // Har den andre enden bestemt dagen, skal bare klokkeslettet endres.
      const shown = Number($(`[data-day="${edge}"]`).value);
      const day = state.anchor && (state.baking || state.anchor.edge !== edge) ? shown : state.anchor?.day ?? null;
      state.anchor = { edge, day, time: L.anchorTime(state, edge, target.value, day, Date.now()) };
    } else if (target.dataset.day) {
      const edge = target.dataset.day;
      const day = Number(target.value);
      state.anchor = { edge, day, time: L.anchorTime(state, edge, $(`#${edge}`).value, day, Date.now()) };
    } else if (target.id === 'measured') {
      if (!target.checkValidity()) return;
      state.measuredTempC = target.value ? target.valueAsNumber : null;
    } else if (target.dataset.path) {
      if (!target.checkValidity()) return;
      setPath(target.dataset.path, target.valueAsNumber);
      if (AMOUNT_PATHS.has(target.dataset.path)) state.flourGrams = null;
    }
    render();
  });

  document.addEventListener('change', ({ target }) => {
    const { rangeUnderflow, rangeOverflow } = target.validity;
    if (target.type !== 'number' || !(rangeUnderflow || rangeOverflow)) return;
    const limits = `Må være mellom ${plain(Number(target.min))} og ${plain(Number(target.max))}.`;
    if (target.dataset.path) {
      target.value = rangeUnderflow ? target.min : target.max;
      target.dispatchEvent(new Event('input', { bubbles: true }));
      rangeError.textContent = `${limits} Satt til ${plain(target.valueAsNumber)}.`;
    } else {
      rangeError.textContent = limits;
    }
    target.closest('.row, .measure').after(rangeError);
  });

  let holdDelay, holdRepeat, held;
  const stopHold = () => {
    clearTimeout(holdDelay);
    clearInterval(holdRepeat);
  };
  document.addEventListener('pointerdown', ({ target, button }) => {
    held = false;
    stopHold();
    const step = target.closest('[data-step]');
    if (!step || button !== 0) return;
    holdDelay = setTimeout(() => {
      held = true;
      holdRepeat = setInterval(() => (step.disabled ? stopHold() : stepInput(step)), 80);
    }, 400);
  });
  document.addEventListener('pointerup', () => {
    stopHold();
    // Klikket etter pointerup skal ikke gi et ekstra steg.
    setTimeout(() => { held = false; });
  });
  document.addEventListener('pointercancel', stopHold);

  function stepInput(button) {
    const input = button.closest('.row').querySelector('input');
    const by = Number(input.dataset.by);
    const current = input.valueAsNumber || 0;
    const next = !('snap' in input.dataset) ? current + Number(button.dataset.step) * by
      : button.dataset.step === '1' ? (Math.floor(current / by) + 1) * by
        : (Math.ceil(current / by) - 1) * by;
    input.value = Number(Math.min(input.max, Math.max(input.min, next)).toFixed(2));
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }

  document.addEventListener('focusout', ({ target }) => {
    if (target.matches('input')) setTimeout(render);
  });

  document.addEventListener('click', ({ target }) => {
    const button = target.closest('button');
    if (!button) return;
    if (button.id === 'plan-reset') {
      state.anchor = null;
      render();
    } else if (button.id === 'bake-start') {
      state.anchor = { edge: 'start', day: null, time: L.bakePlan(state, Date.now()).start };
      state.baking = true;
      render();
      scrollTo(0, 0);
      $('#bake-heading').focus({ preventScroll: true });
    } else if (button.id === 'bake-stop') {
      if (!confirm('Avslutte bakingen? Planen og starttiden slettes.')) return;
      state.anchor = null;
      state.measuredTempC = null;
      state.baking = false;
      render();
      scrollTo(0, 0);
    } else if (button.id === 'flour-reset') {
      state.flourGrams = null;
      render();
    } else if (button.id === 'hydration-reset') {
      state.hydration = null;
      render();
    } else if (button.dataset.step && !held) {
      stepInput(button);
    }
  });

  render();
  setInterval(render, 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) render(); });
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js');
})();
