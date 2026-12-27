'use strict';

// Rene beregninger uten DOM. Samme lasting som i Eltefritt: vanlig <script> i
// nettleseren (window.EltevillLogic), require i testene.
// Kilder og usikkerhet for tallene står i README.

(function (globalScope) {
  const REF_TEMP = 21;

  // Tilpasset tabellen til Weekend Bakery (95 punkter, 4–28 °C, 4–48 t).
  const YEAST_PCT_AT_ONE_HOUR = 1.87;
  const YEAST_TIME_EXPONENT = 1.39;
  const TEMP_SENSITIVITY = 0.142;
  const FRESH_PER_DRY = 3;

  // Tidskonstanter overtatt fra Eltefritt. Anslag, ikke målt på pizzaemner.
  const ROOM_TAU_HOURS = 2.5;
  const FRIDGE_TAU_HOURS = 3;

  const FLOUR_HEAT_CAPACITY = 1.7;
  const WATER_HEAT_CAPACITY = 4.18;

  const MAX_KNEADED_TEMP_C = 26;
  const EXPECTED_KNEADED_TEMP_C = 24;

  // Anslag, uten kilde. Tar med at ingrediensene skal veies opp.
  const MIX_MINUTES = { noKnead: 10, hand: 25, mixer: 25 };

  const HOUR_MS = 60 * 60 * 1000;

  const STYLES = {
    neapolitan: { saltPct: 2.8, oilPct: 0 },
    pan: { saltPct: 2.2, oilPct: 2.5 }
  };

  const HYDRATION = {
    neapolitan: {
      pizzaOven: { min: 58, max: 65 },
      steel: { min: 63, max: 70 },
      oven: { min: 63, max: 70 }
    },
    pan: {
      pizzaOven: { min: 65, max: 70 },
      steel: { min: 65, max: 70 },
      oven: { min: 65, max: 70 }
    }
  };

  const BAKING = {
    neapolitan: {
      pizzaOven: { tempC: 430, minMinutes: 1, maxMinutes: 2 },
      steel: { tempC: 275, minMinutes: 5, maxMinutes: 8 },
      oven: { tempC: 250, minMinutes: 8, maxMinutes: 12 }
    },
    pan: {
      pizzaOven: { tempC: 290, minMinutes: 7, maxMinutes: 10 },
      steel: { tempC: 250, minMinutes: 12, maxMinutes: 15 },
      oven: { tempC: 250, minMinutes: 12, maxMinutes: 15 }
    }
  };

  const DEFAULTS = {
    style: 'neapolitan',
    method: 'mixer',
    rise: 'long',
    oven: 'steel',
    count: 4,
    ballGrams: 250,
    panLengthCm: 40,
    panWidthCm: 30,
    gramsPerCm2: 0.5,
    hydration: null,
    flourGrams: null,
    leaven: 'dry',
    roomTempC: 21,
    waterTempC: 14,
    fridgeTempC: 6,
    bulkHours: { short: 4, long: 20, cold: 1 },
    proofHours: { short: 2, long: 4 },
    coldHours: 48,
    temperHours: 4,
    measuredTempC: null,
    anchor: null,
    baking: false
  };

  function fermentationFactor(tempC) {
    return Math.exp(TEMP_SENSITIVITY * (tempC - REF_TEMP));
  }

  function yeastPct(effectiveHours) {
    return YEAST_PCT_AT_ONE_HOUR * Math.pow(effectiveHours, -YEAST_TIME_EXPONENT);
  }

  function hydrationRange(state) {
    return HYDRATION[state.style][state.oven];
  }

  function hydrationPct(state) {
    if (state.hydration != null) return state.hydration;
    const { min, max } = hydrationRange(state);
    return Math.round((min + max) / 2);
  }

  function mixedDoughTempC(waterTempC, flourTempC, hydration) {
    const waterCapacity = (hydration / 100) * WATER_HEAT_CAPACITY;
    return (FLOUR_HEAT_CAPACITY * flourTempC + waterCapacity * waterTempC) /
      (FLOUR_HEAT_CAPACITY + waterCapacity);
  }

  function expectedDoughTempC(state) {
    if (state.method !== 'noKnead') return EXPECTED_KNEADED_TEMP_C;
    return mixedDoughTempC(state.waterTempC, state.roomTempC, hydrationPct(state));
  }

  function risePhases(state) {
    const room = { ambientC: state.roomTempC, tau: ROOM_TAU_HOURS };
    const bulk = { kind: 'bulk', hours: state.bulkHours[state.rise], ...room };
    if (state.rise === 'cold') {
      return [
        bulk,
        { kind: 'coldProof', hours: state.coldHours, ambientC: state.fridgeTempC, tau: FRIDGE_TAU_HOURS },
        { kind: 'temper', hours: state.temperHours, ...room }
      ];
    }
    return [bulk, { kind: 'proof', hours: state.proofHours[state.rise], ...room }];
  }

  // Newtons avkjøling, der hver fase starter på temperaturen forrige endte på.
  function effectiveHours(phases, startTempC) {
    const STEPS = 240;
    let doughC = startTempC;
    let total = 0;
    for (const { hours, ambientC, tau } of phases) {
      const diff = doughC - ambientC;
      const dt = hours / STEPS;
      for (let i = 0; i < STEPS; i++) {
        total += fermentationFactor(ambientC + diff * Math.exp(-(i + 0.5) * dt / tau)) * dt;
      }
      doughC = ambientC + diff * Math.exp(-hours / tau);
    }
    return total;
  }

  // Gjæren er allerede i deigen når temperaturen måles, så det er bulkhevingen
  // som må endres for å treffe det planlagte hevebudsjettet.
  function adjustedBulkHours(state, measuredTempC) {
    const phases = risePhases(state);
    const budget = effectiveHours(phases, expectedDoughTempC(state));
    const withBulk = hours => effectiveHours([{ ...phases[0], hours }, ...phases.slice(1)], measuredTempC);
    let low = 0;
    let high = phases[0].hours * 3 + 24;
    for (let i = 0; i < 50; i++) {
      const mid = (low + high) / 2;
      if (withBulk(mid) < budget) low = mid;
      else high = mid;
    }
    return high;
  }

  function actualPhases(state) {
    const [bulk, ...rest] = risePhases(state);
    if (state.measuredTempC == null) return [bulk, ...rest];
    return [{ ...bulk, hours: adjustedBulkHours(state, state.measuredTempC) }, ...rest];
  }

  const plannedMs = state => MIX_MINUTES[state.method] * 60000 +
    risePhases(state).reduce((sum, phase) => sum + phase.hours * HOUR_MS, 0);

  // Uten valgt dag brukes første dag planen rekker å starte.
  function anchorTime(state, edge, clock, day, now) {
    const [hours, minutes] = clock.split(':').map(Number);
    const date = new Date(day ?? now);
    date.setHours(hours, minutes, 0, 0);
    const lead = edge === 'bake' ? plannedMs(state) : 0;
    while (day == null && date.getTime() - lead <= now - 60000) date.setDate(date.getDate() + 1);
    return date.getTime();
  }

  // state.anchor er { edge: 'start' | 'bake', time: ms, day: ms | null }, eller null for start nå.
  // Starten regnes fra den planlagte hevingen. En målt deigtemperatur kommer
  // etter start, og kan derfor bare flytte det som gjenstår.
  function bakePlan(state, now) {
    const mix = MIX_MINUTES[state.method] / 60;
    const { edge, time } = state.anchor || { edge: 'start', time: now };
    const start = edge === 'bake' ? time - plannedMs(state) : time;
    const [bulk, second, temper] = actualPhases(state);
    const mixed = start + mix * HOUR_MS;
    const shape = mixed + bulk.hours * HOUR_MS;
    const afterSecond = shape + second.hours * HOUR_MS;
    return {
      start,
      mixed,
      shape,
      temper: temper ? afterSecond : null,
      bake: afterSecond + (temper ? temper.hours * HOUR_MS : 0)
    };
  }

  function doughGrams(state) {
    const each = state.style === 'pan'
      ? state.panLengthCm * state.panWidthCm * state.gramsPerCm2
      : state.ballGrams;
    return each * state.count;
  }

  function computeRecipe(state) {
    const { saltPct, oilPct } = STYLES[state.style];
    const hydration = hydrationPct(state);
    const dryYeastPct = yeastPct(effectiveHours(risePhases(state), expectedDoughTempC(state)));
    const leavenPct = state.leaven === 'fresh' ? dryYeastPct * FRESH_PER_DRY : dryYeastPct;
    const doughPerFlour = 1 + (hydration + saltPct + oilPct + leavenPct) / 100;
    const flour = state.flourGrams ?? doughGrams(state) / doughPerFlour;
    const dough = flour * doughPerFlour;
    return {
      dough,
      doughEach: dough / state.count,
      flour,
      hydration,
      water: flour * hydration / 100,
      salt: flour * saltPct / 100,
      oil: flour * oilPct / 100,
      yeast: flour * leavenPct / 100,
      yeastPct: leavenPct,
      baking: BAKING[state.style][state.oven]
    };
  }

  function warnings(state) {
    return state.method === 'noKnead' && state.rise === 'short' ? ['noKneadShortRise'] : [];
  }

  const api = {
    DEFAULTS, MAX_KNEADED_TEMP_C, EXPECTED_KNEADED_TEMP_C,
    fermentationFactor, yeastPct, hydrationRange, mixedDoughTempC, expectedDoughTempC,
    risePhases, actualPhases, effectiveHours, adjustedBulkHours, anchorTime, bakePlan, doughGrams, computeRecipe, warnings
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (globalScope) globalScope.EltevillLogic = api;
})(typeof window !== 'undefined' ? window : null);
