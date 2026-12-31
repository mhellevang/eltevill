'use strict';

// Plantilstand: én modul som eier formen på den lagrede tilstanden.
//
// Feltbordet FIELDS er den eneste kopien av hvert gyldige område. Lagret state
// kan være korrupt eller komme fra en eldre versjon av appen, og skal aldri
// kunne sette appen utenfor gyldige grenser eller krasje den.
//
// Grensesnitt:
//   FIELDS, HOUR_FIELDS   feltbord: standardverdi og gyldig område
//   defaults()            fersk state
//   load(raw, nowMs)      → { state, resumed }. raw = lagret JSON-streng (eller
//                           null). Validerer og avgjør om en pågående baking
//                           skal gjenopptas.
//   serialize(state)      → streng for lagring

(function (globalScope) {
  const isNode = typeof module !== 'undefined' && !!module.exports;
  const Logic = isNode ? require('./logic.js') : globalScope.EltevillLogic;

  const DAY_MS = 24 * 3600 * 1000;
  // Et anker lenger frem enn planleggingslista, eller lenger tilbake enn en
  // pågående plan varer, er rester av en gammel eller ødelagt state.
  const ANCHOR_LOOKAHEAD_MS = 14 * DAY_MS;
  const ANCHOR_MAX_AGE_MS = 30 * DAY_MS;
  // En pågående baking gjenopptas til et døgn etter at første pizza kan stekes.
  const RESUME_GRACE_MS = 24 * 3600 * 1000;

  // num: tallfelt med gyldig område. oneOf: fast verdisett. bool: flagg.
  // nullable: tallet kan være null (betyr «ikke satt» / følg forslaget).
  const FIELDS = {
    style:         { oneOf: ['neapolitan', 'pan'], default: 'neapolitan' },
    method:        { oneOf: ['noKnead', 'hand', 'mixer'], default: 'mixer' },
    rise:          { oneOf: ['short', 'long', 'cold'], default: 'long' },
    count:         { min: 1, max: 12, integer: true, default: 4 },
    ballGrams:     { min: 180, max: 320, default: 250 },
    panLengthCm:   { min: 15, max: 60, default: 40 },
    panWidthCm:    { min: 15, max: 60, default: 30 },
    gramsPerCm2:   { min: 0.3, max: 0.8, default: 0.5 },
    hydration:     { min: 50, max: 85, nullable: true, default: null },
    flourGrams:    { min: 50, max: 5000, nullable: true, default: null },
    leaven:        { oneOf: ['dry', 'fresh'], default: 'dry' },
    roomTempC:     { min: 15, max: 30, default: 21 },
    waterTempC:    { min: 2, max: 40, default: 14 },
    fridgeTempC:   { min: 2, max: 8, default: 6 },
    coldHours:     { min: 12, max: 72, default: 48 },
    temperHours:   { min: 1, max: 6, default: 4 },
    measuredTempC: { min: 5, max: 40, nullable: true, default: null },
    baking:        { bool: true, default: false }
  };

  const HOUR_FIELDS = {
    bulkHours: {
      short: { min: 2, max: 6, default: 4 },
      long:  { min: 8, max: 44, default: 20 },
      cold:  { min: 0, max: 4, default: 1 }
    },
    proofHours: {
      short: { min: 1, max: 4, default: 2 },
      long:  { min: 2, max: 8, default: 4 }
    }
  };

  const isNumber = value => typeof value === 'number' && Number.isFinite(value);

  function validField(field, value) {
    if (field.bool) return typeof value === 'boolean';
    if (field.oneOf) return field.oneOf.includes(value);
    if (value === null && field.nullable) return true;
    if (!isNumber(value) || value < field.min || value > field.max) return false;
    return !field.integer || Number.isInteger(value);
  }

  function defaults() {
    const state = {};
    Object.entries(FIELDS).forEach(([name, field]) => { state[name] = field.default; });
    Object.entries(HOUR_FIELDS).forEach(([name, fields]) => {
      state[name] = {};
      Object.entries(fields).forEach(([key, field]) => { state[name][key] = field.default; });
    });
    state.anchor = null;
    return state;
  }

  // Feltvis validering: ugyldig eller manglende verdi beholder standardverdien.
  function restore(state, parsed, nowMs) {
    Object.entries(FIELDS).forEach(([name, field]) => {
      if (validField(field, parsed[name])) state[name] = parsed[name];
    });
    Object.entries(HOUR_FIELDS).forEach(([name, fields]) => {
      const saved = parsed[name] && typeof parsed[name] === 'object' ? parsed[name] : {};
      Object.entries(fields).forEach(([key, field]) => {
        if (validField(field, saved[key])) state[name][key] = saved[key];
      });
    });

    const anchor = parsed.anchor;
    if (anchor && typeof anchor === 'object' &&
        (anchor.edge === 'start' || anchor.edge === 'bake') && isNumber(anchor.time) &&
        anchor.time >= nowMs - ANCHOR_MAX_AGE_MS && anchor.time <= nowMs + ANCHOR_LOOKAHEAD_MS &&
        (anchor.day == null || isNumber(anchor.day))) {
      state.anchor = { edge: anchor.edge, time: anchor.time, day: isNumber(anchor.day) ? anchor.day : null };
    }
  }

  // Hevingen kan gjenopptas så lenge den er i gang og starten ligger fast.
  function resumable(state, nowMs) {
    if (!state.baking || !state.anchor || state.anchor.edge !== 'start') return false;
    return nowMs < Logic.bakePlan(state, nowMs).bake + RESUME_GRACE_MS;
  }

  function load(raw, nowMs = Date.now()) {
    const state = defaults();
    let parsed = null;
    if (raw) {
      try { parsed = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch (e) {}
    }
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) restore(state, parsed, nowMs);

    if (resumable(state, nowMs)) return { state, resumed: true };
    // En avsluttet eller foreldet baking ryddes bort, og anker som er passert
    // nullstilles slik at planen starter nå.
    state.baking = false;
    state.measuredTempC = null;
    if (state.anchor && Logic.bakePlan(state, nowMs).bake < nowMs) state.anchor = null;
    return { state, resumed: false };
  }

  const serialize = state => JSON.stringify(state);

  const api = {
    FIELDS, HOUR_FIELDS, defaults, load, serialize,
    ANCHOR_LOOKAHEAD_MS, ANCHOR_MAX_AGE_MS, RESUME_GRACE_MS
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (globalScope) globalScope.EltevillPlantilstand = api;
})(typeof window !== 'undefined' ? window : null);
