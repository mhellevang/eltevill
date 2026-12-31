'use strict';

(function () {
  const L = window.EltevillLogic;
  const I = window.EltevillI18n;
  const P = window.EltevillPlantilstand;
  const Tema = window.EltevillTema;
  const LANG_KEY = 'eltevill-lang';
  const STORAGE_KEY = 'eltevill-state';
  const AMOUNT_PATHS = new Set(['count', 'ballGrams', 'panLengthCm', 'panWidthCm', 'gramsPerCm2']);
  const $ = selector => document.querySelector(selector);
  const $$ = selector => [...document.querySelectorAll(selector)];

  const load = () => {
    let raw = null;
    try {
      raw = localStorage.getItem(STORAGE_KEY);
    } catch {}
    return P.load(raw, Date.now()).state;
  };
  const save = () => {
    try {
      localStorage.setItem(STORAGE_KEY, P.serialize(state));
    } catch {}
  };

  const state = load();

  let lang;
  try {
    lang = localStorage.getItem(LANG_KEY);
  } catch {}
  if (!I.LOCALES[lang]) lang = I.detectLang(navigator.languages);
  const t = (key, params) => I.translate(lang, key, params);

  function localize() {
    document.documentElement.lang = lang;
    document.title = t('doc.title');
    $('meta[name="description"]').content = t('doc.description');
    $$('[data-i18n]').forEach(element => { element.textContent = t(element.dataset.i18n); });
    $$('[data-i18n-label]').forEach(element => { element.setAttribute('aria-label', t(element.dataset.i18nLabel)); });
    $$('[data-step]').forEach(button => {
      const name = button.closest('.row').querySelector('label').textContent;
      button.setAttribute('aria-label', t(button.dataset.step === '1' ? 'more' : 'less', { name }));
    });
  }

  const getPath = path => path.split('.').reduce((value, key) => value[key], state);
  const setPath = (path, value) => {
    const keys = path.split('.');
    const last = keys.pop();
    keys.reduce((target, key) => target[key], state)[last] = value;
  };

  const number = (value, decimals = 0) =>
    value.toLocaleString(I.LOCALES[lang], { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  const plain = value => value.toLocaleString(I.LOCALES[lang], { maximumFractionDigits: 2 });
  const grams = value => `${number(value)} g`;
  const celsius = value => `${number(value)}\xa0°C`;
  const percent = value => t('percent', { value: plain(value) });
  const smallGrams = value => (value < 0.005 ? t('underGrams', { grams: number(0.01, 2) }) : `${number(value, value < 1 ? 2 : 1)} g`);
  const dayStart = ms => new Date(ms).setHours(0, 0, 0, 0);
  const dayName = ms => {
    const days = Math.round((dayStart(ms) - dayStart(Date.now())) / 864e5);
    return (Math.abs(days) <= 1 && t(`day.${['yesterday', 'today', 'tomorrow'][days + 1]}`)) ||
      new Date(ms).toLocaleDateString(I.LOCALES[lang], Math.abs(days) > 6 ? { weekday: 'short', day: 'numeric', month: 'short' } : { weekday: 'long' });
  };
  const time = ms => new Date(ms).toLocaleTimeString(I.LOCALES[lang], { hour: '2-digit', minute: '2-digit' });
  const clock = ms => `${dayName(ms)} ${time(ms)}`;
  const minutesText = minutes => {
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    return [h && `${h}\xa0${t('unit.hours')}`, m && `${m}\xa0min`].filter(Boolean).join(' ') || '0 min';
  };
  const duration = hours => minutesText(Math.round(hours * 12) * 5);

  function amountText(recipe) {
    const { count, style } = state;
    return t(`amount.${style === 'pan' ? 'pan' : 'pizza'}.${count === 1 ? 'one' : 'many'}`, {
      count, length: plain(state.panLengthCm), width: plain(state.panWidthCm), each: grams(recipe.doughEach)
    });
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
    const rows = [
      ['ingredient.flour', '', grams(recipe.flour)],
      ['ingredient.water', percent(recipe.hydration), grams(recipe.water)],
      ['ingredient.salt', percent(recipe.salt / recipe.flour * 100), grams(recipe.salt)],
      ...(recipe.oil ? [['ingredient.oil', percent(recipe.oil / recipe.flour * 100), grams(recipe.oil)]] : []),
      [`yeast.${state.leaven}`, percent(recipe.yeastPct), smallGrams(recipe.yeast)]
    ];
    $('#summary').textContent = t('amount.summary', { amount: amountText(recipe), dough: grams(recipe.dough) });
    $('#ingredients').innerHTML = rows
      .map(([key, pct, amount]) => `<tr><th scope="row">${t(key)}</th><td>${pct}</td><td>${amount}</td></tr>`).join('');
    // 1 g gjær i 99 g vann gir en blanding der 1 g inneholder 0,01 g gjær.
    const mixture = grams(Math.max(1, recipe.yeast * 100));
    $('#dilute').textContent = recipe.yeast < 1 ? t('dilute', { mixture }) : '';
    const short = { 'ingredient.oil': 'bar.oil', 'yeast.dry': 'yeast', 'yeast.fresh': 'yeast' };
    $('#bar').innerHTML = rows.map(([key, , amount]) => `<span>${t(short[key] || key)}<b>${amount}</b></span>`).join('') +
      `<p>${t('bar.ready', { when: clock(plan.bake) })}</p>`;
  }

  function steps(recipe, plan) {
    const { count, style, method, rise } = state;
    const pan = style === 'pan';
    const cold = rise === 'cold';
    const [bulk, second, temper] = L.actualPhases(state);
    const each = grams(recipe.doughEach);
    const room = celsius(state.roomTempC);
    const mix = { noKnead: 'step.mix', hand: 'step.hand', mixer: 'step.mixer' }[method];
    const intoPan = t('step.intoPan');
    return [
      [t(mix), t(`${mix}.body`, { temp: celsius(L.MAX_KNEADED_TEMP_C) }), plan.start],
      ...(bulk.hours ? [[t('step.bulk', { duration: duration(bulk.hours), temp: room })]] : []),
      [
        t('step.shape'),
        pan && !cold ? `${count === 1 ? '' : `${t('step.divide', { count, each })} `}${intoPan}`
          : t(count === 1 ? 'step.shape.one' : 'step.shape.many', { count, each }),
        plan.shape
      ],
      [t(cold ? 'step.coldProof' : 'step.proof', {
        duration: duration(second.hours), temp: cold ? celsius(state.fridgeTempC) : room
      })],
      ...(cold ? [
        [t('step.takeOut'), pan ? intoPan : t('step.takeOut.body'), plan.temper],
        [t('step.temper', { duration: duration(temper.hours), temp: room })]
      ] : []),
      [t('plan.bake'), pan ? '' : t('step.stretch'), plan.bake]
    ];
  }

  function renderMeasurement() {
    const measured = state.measuredTempC;
    const input = $('#measured');
    if (input !== document.activeElement) input.value = measured ?? '';
    $('#expected').textContent = t('measure.expected', { temp: celsius(L.expectedDoughTempC(state)) });
    let text = '';
    if (measured != null) {
      const planned = L.risePhases(state)[0].hours;
      const { hours: adjusted, clamped } = L.bulkAdjustment(state, measured);
      text = clamped === 'tooWarm' ? t('measure.clampedWarm')
        : clamped === 'tooCool' ? t('measure.clampedCool', { adjusted: duration(adjusted) })
        : Math.abs(adjusted - planned) < 1 / 12 ? t('measure.keep')
        : t('measure.adjust', { adjusted: duration(adjusted), planned: duration(planned) });
      if (state.method !== 'noKnead' && measured > L.MAX_KNEADED_TEMP_C) text = `${t('measure.tooWarm')} ${text}`;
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
    // Starttiden ligger fast mens bakingen pågår.
    $$('[data-edge], [data-day]').forEach(input => { input.disabled = state.baking; });
    const late = state.anchor?.edge === 'bake' && plan.start < Date.now();
    $('#late').hidden = !late;
    $('#late').textContent = late
      ? t('plan.late', { when: clock(plan.start) }) : '';
    $('#plan-reset').hidden = state.baking || !state.anchor;
    const list = steps(recipe, plan);
    const next = list.findIndex(([, , at]) => at > Date.now());
    const end = next < 0 ? list.length : next;
    const from = list.findLastIndex(([, , at], i) => i < end && at);
    $('#steps').innerHTML = list.slice(0, -1).map(([title, body, at], i) =>
      `<li${body ? '' : ' class="phase"'}${i && at ? ` data-time="${at}"` : ''}${state.baking && i >= from && i < end ? ' aria-current="step"' : ''}>` +
      `${i && at ? `<i class="dot" style="background:${railColor(at)}"></i>` : ''}<div><strong>${title}</strong>` +
      `${i && at ? `<time>${time(at)} <small>${dayName(at)}</small></time>` : ''}</div>${body ? `<p>${body}</p>` : ''}</li>`).join('');
    const ovens = Object.entries(L.STYLES[state.style].baking).map(([oven, { tempC, minMinutes, maxMinutes }]) =>
      `<li><strong>${t(`oven.${oven}`)}:</strong> ${t('bake.time', { temp: celsius(tempC), min: minMinutes, max: maxMinutes })}</li>`);
    $('#bake-body').innerHTML = `<p>${list.at(-1)[1]}</p><ul>${ovens.join('')}</ul>`;
    renderRail(plan);
    const atNight = list.slice(1).find(([, , at]) => at && (new Date(at).getHours() < 6 || new Date(at).getHours() >= 23));
    $('#night').hidden = state.baking || !atNight;
    $('#night').textContent = atNight ? t('plan.night', { step: atNight[0], when: clock(atNight[2]) }) : '';
    if (state.baking) renderBaking(list[next], plan);
  }

  function renderBaking(next, plan) {
    $('#bake-choices').textContent = ['style', 'method', 'rise']
      .map(name => $(`input[name="${name}"]:checked + span`).textContent).join(' · ');
    $('#next-title').textContent = next ? t('next', { step: next[0] }) : t('next.ready');
    $('#next-time').textContent = next
      ? t('next.in', { duration: minutesText(Math.ceil((next[2] - Date.now()) / 60000)), when: clock(next[2]) })
      : t('next.since', { when: clock(plan.bake) });
  }

  function render() {
    const recipe = L.computeRecipe(state);
    const active = new Set([state.style, state.method, state.rise, state.baking ? 'baking' : 'planning']);
    $$('[data-show]').forEach(element => { element.hidden = !active.has(element.dataset.show); });
    const chosen = { ...state, lang, theme: Tema.choice() };
    $$('input[type="radio"]').forEach(input => { input.checked = chosen[input.name] === input.value; });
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
        const range = L.STYLES[state.style].hydration;
        row.style.setProperty('--from', share(range.min));
        row.style.setProperty('--to', share(range.max));
      }
    });
    $$('[data-step]').forEach(button => {
      const input = button.closest('.row').querySelector('input');
      button.disabled = button.dataset.step === '1' ? input.valueAsNumber >= input.max : input.valueAsNumber <= input.min;
    });
    ['style', 'method', 'rise'].forEach(name => { $(`#${name}-help`).textContent = t(`help.${name}.${state[name]}`); });
    const { hydration, pizzaOvenHydration } = L.STYLES[state.style];
    $('#hydration-note').textContent = t('hydration.note', hydration) +
      (pizzaOvenHydration ? ` ${t('hydration.pizzaOven', pizzaOvenHydration)}` : '');
    $('#hydration-reset').hidden = state.hydration == null;
    $('#warning').hidden = !L.warnings(state).includes('noKneadShortRise');
    const plan = L.bakePlan(state, Date.now());
    renderPlan(recipe, plan);
    $('#flour-reset').hidden = state.flourGrams == null;
    $('#flour-reset').textContent = state.style === 'pan'
      ? t('flour.reset.pan', { value: plain(state.gramsPerCm2) })
      : t('flour.reset.pizza', { value: plain(state.ballGrams) });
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
    if (target.name === 'theme') {
      Tema.choose(target.value);
    } else if (target.name === 'lang') {
      lang = target.value;
      try {
        localStorage.setItem(LANG_KEY, lang);
      } catch {}
      localize();
    } else if (target.type === 'radio') {
      state[target.name] = target.value;
      if (target.name === 'style') {
        state.hydration = null;
        state.flourGrams = null;
      }
    } else if (target.dataset.edge) {
      if (state.baking || !target.checkValidity()) return;
      const edge = target.dataset.edge;
      // Har den andre enden bestemt dagen, skal bare klokkeslettet endres.
      const shown = Number($(`[data-day="${edge}"]`).value);
      const day = state.anchor && (state.baking || state.anchor.edge !== edge) ? shown : state.anchor?.day ?? null;
      state.anchor = { edge, day, time: L.anchorTime(state, edge, target.value, day, Date.now()) };
    } else if (target.dataset.day) {
      if (state.baking) return;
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
    const limits = t('range', { min: plain(Number(target.min)), max: plain(Number(target.max)) });
    if (target.dataset.path) {
      target.value = rangeUnderflow ? target.min : target.max;
      target.dispatchEvent(new Event('input', { bubbles: true }));
      rangeError.textContent = `${limits} ${t('range.set', { value: plain(target.valueAsNumber) })}`;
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
      if (!confirm(t('bake.confirmStop'))) return;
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

  const menu = $('.menu');
  document.addEventListener('click', ({ target }) => { if (!menu.contains(target)) menu.open = false; });
  document.addEventListener('keydown', ({ key }) => {
    if (key !== 'Escape' || !menu.open) return;
    menu.open = false;
    menu.querySelector('summary').focus();
  });

  localize();
  render();
  setInterval(render, 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) render(); });
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js');
})();
