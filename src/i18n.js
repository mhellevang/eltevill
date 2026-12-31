'use strict';

(function (globalScope) {
  const LOCALES = { nb: 'nb-NO', en: 'en-GB' };

  // [norsk, engelsk]. Begrepene følger CONTEXT.md, og Eltefritt på engelsk.
  const TEXTS = {
    'doc.title': ['Eltevill: kalkulator for pizzadeig', 'Eltevill: pizza dough calculator'],
    'doc.description': ['Kalkulator for pizzadeig, med eller uten elting.', 'Pizza dough calculator, kneaded or not.'],
    'subtitle': ['Pizzadeig, med eller uten elting', 'Pizza dough, kneaded or not'],
    'settings': ['Innstillinger', 'Settings'],
    'settings.language': ['Språk', 'Language'],
    'settings.theme': ['Tema', 'Theme'],
    'theme.light': ['Lyst', 'Light'],
    'theme.dark': ['Mørkt', 'Dark'],
    'theme.auto': ['Auto', 'Auto'],
    'card.pizza': ['Pizzaen', 'The pizza'],
    'card.dough': ['Deigen', 'The dough'],
    'card.rise': ['Hevingen', 'The rise'],
    'card.baking': ['Bakingen er i gang', 'Bake in progress'],
    'card.plan': ['Bakeplanen', 'Schedule'],
    'card.recipe': ['Oppskriften', 'Recipe'],
    'style': ['Stil', 'Style'],
    'style.neapolitan': ['Napoletansk', 'Neapolitan'],
    'style.pan': ['Langpanne', 'Pan pizza'],
    'oven.oven': ['Stekeovn', 'Home oven'],
    'oven.steel': ['Stål eller stein', 'Steel or stone'],
    'oven.pizzaOven': ['Pizzaovn', 'Pizza oven'],
    'method': ['Metode', 'Method'],
    'method.noKnead': ['Eltefri', 'No-knead'],
    'method.hand': ['For hånd', 'By hand'],
    'method.mixer': ['Kjøkkenmaskin', 'Stand mixer'],
    'yeast': ['Gjær', 'Yeast'],
    'yeast.dry': ['Tørrgjær', 'Dry yeast'],
    'yeast.fresh': ['Ferskgjær', 'Fresh yeast'],
    'rise': ['Heving', 'Rise'],
    'rise.short': ['Kort', 'Short'],
    'rise.long': ['Lang', 'Long'],
    'rise.cold': ['Kald', 'Cold'],
    'field.count': ['Antall', 'Quantity'],
    'field.ball': ['Emne', 'Dough ball'],
    'field.panLength': ['Pannelengde', 'Pan length'],
    'field.panWidth': ['Pannebredde', 'Pan width'],
    'field.thickness': ['Tykkelse', 'Thickness'],
    'field.flour': ['Mel', 'Flour'],
    'field.hydration': ['Hydrering', 'Hydration'],
    'field.waterTemp': ['Vanntemperatur', 'Water temp'],
    'field.roomTemp': ['Romtemperatur', 'Room temp'],
    'field.bulk': ['Bulkheving', 'Bulk rise'],
    'field.proof': ['Etterheving', 'Final proof'],
    'field.temper': ['Temperering', 'Warm-up'],
    'field.fridge': ['Kjøleskap', 'Fridge'],
    'unit.count': ['stk.', 'pcs'],
    'unit.perPizza': ['g per pizza', 'g per pizza'],
    'unit.total': ['g til sammen', 'g in total'],
    'unit.water': ['% vann', '% water'],
    'unit.tap': ['°C i springen', '°C from tap'],
    'unit.hours': ['t', 'h'],
    'unit.hoursRoom': ['t i rommet', 'h at room temp'],
    'unit.hoursFridge': ['t i kjøleskap', 'h in the fridge'],
    'hydration.reset': ['Bruk forslaget', 'Use suggestion'],
    'warning.shortNoKnead': [
      'Eltefri deig trenger tid for å bli sterk nok. Velg lang eller kald heving.',
      'No-knead dough needs time to build strength. Choose a long or cold rise.'
    ],
    'bake.stop': ['Avslutt bakingen', 'End baking'],
    'bake.start': ['Start bakingen', 'Start baking'],
    'bake.help': [
      'Låser klokkeslettene og skjuler valgene til du avslutter.',
      'Locks the times and hides your choices until you end it.'
    ],
    'plan.start': ['Start', 'Start'],
    'plan.bake': ['Stek', 'Bake'],
    'plan.now': ['nå', 'now'],
    'plan.startNow': ['Start nå', 'Start now'],
    'plan.startDay': ['Dag for start', 'Start day'],
    'plan.bakeDay': ['Dag for steking', 'Baking day'],
    'measure.label': ['Målt deigtemperatur etter blanding', 'Measured dough temperature after mixing'],
    'footer.bread': ['Skal du bake brød?', 'Baking bread?'],
    'footer.link': ['Prøv Eltefritt', 'Try Eltefritt'],
    'help.style.neapolitan': ['Tynn bunn, formet for hånd.', 'Thin crust, shaped by hand.'],
    'help.style.pan': ['Tykkere bunn, stekt i panne.', 'Thicker crust, baked in a pan.'],
    'help.method.noKnead': [
      'Tiden gjør jobben. Trenger lang eller kald heving.',
      'Time does the work. Needs a long or cold rise.'
    ],
    'help.method.hand': ['Eltes til deigen er glatt og elastisk.', 'Knead until the dough is smooth and elastic.'],
    'help.method.mixer': ['Eltes i 12–14 minutter.', 'Knead for 12–14 minutes.'],
    'help.rise.short': [
      'På benken, klar samme dag. Trenger mest gjær.',
      'On the counter, ready the same day. Needs the most yeast.'
    ],
    'help.rise.long': [
      'På benken over natten eller lenger. Trenger lite gjær.',
      'On the counter overnight or longer. Needs little yeast.'
    ],
    'help.rise.cold': ['I kjøleskapet i et halvt til tre døgn.', 'In the fridge for half a day to three days.'],
    'less': ['Mindre: {name}', 'Less: {name}'],
    'more': ['Mer: {name}', 'More: {name}'],
    'underGrams': ['under {grams} g', 'under {grams} g'],
    'day.yesterday': ['i går', 'yesterday'],
    'day.today': ['i dag', 'today'],
    'day.tomorrow': ['i morgen', 'tomorrow'],
    'amount.pan.one': ['{count} panne på {length} × {width} cm', '{count} pan, {length} × {width} cm'],
    'amount.pan.many': ['{count} panner på {length} × {width} cm', '{count} pans, {length} × {width} cm each'],
    'amount.pizza.one': ['{count} pizza på {each}', '{count} pizza of {each}'],
    'amount.pizza.many': ['{count} pizzaer på {each}', '{count} pizzas of {each}'],
    'amount.summary': ['{amount}, {dough} deig', '{amount}, {dough} dough'],
    'ingredient.flour': ['Mel', 'Flour'],
    'ingredient.water': ['Vann', 'Water'],
    'ingredient.salt': ['Salt', 'Salt'],
    'ingredient.oil': ['Olivenolje', 'Olive oil'],
    'bar.oil': ['Olje', 'Oil'],
    'dilute': [
      'Vanskelig å veie så lite gjær? Rør 1 g ut i 99 g vann og bruk {mixture} av blandingen. Trekk {mixture} fra vannet.',
      'Too little yeast to weigh? Stir 1 g into 99 g water and use {mixture} of the mixture. Subtract {mixture} from the water.'
    ],
    'bar.ready': ['Klar til steking {when}', 'Ready to bake {when}'],
    'step.mix': ['Bland', 'Mix'],
    'step.mix.body': [
      'Rør alt sammen til det ikke er tørt mel igjen. Dekk til bollen.',
      'Stir everything together until no dry flour remains. Cover the bowl.'
    ],
    'step.hand': ['Elt for hånd', 'Knead by hand'],
    'step.hand.body': [
      'Bland alt og elt til deigen er glatt og elastisk. Stopp senest ved {temp}. Dekk til.',
      'Mix everything and knead until the dough is smooth and elastic. Stop at {temp} at the latest. Cover.'
    ],
    'step.mixer': ['Elt i kjøkkenmaskin', 'Knead in the mixer'],
    'step.mixer.body': [
      'Start med halve vannet og spe på resten. Elt i 12–14 minutter, til deigen er glatt og kan strekkes tynt. Stopp senest ved {temp}. Dekk til.',
      'Start with half the water and add the rest gradually. Knead for 12–14 minutes, until the dough is smooth and can be stretched thin. Stop at {temp} at the latest. Cover.'
    ],
    'step.bulk': ['Bulkheving · {duration} ved {temp}', 'Bulk rise · {duration} at {temp}'],
    'step.shape': ['Form', 'Shape'],
    'step.shape.one': ['Form deigen til en stram kule. Dekk til.', 'Shape the dough into a tight ball. Cover.'],
    'step.shape.many': [
      'Del i {count} emner på {each} og form dem til stramme kuler. Dekk til.',
      'Divide into {count} pieces of {each} and shape into tight balls. Cover.'
    ],
    'step.divide': ['Del i {count} på {each}.', 'Divide into {count} pieces of {each}.'],
    'step.intoPan': [
      'Legg deigen i oljet panne og trekk den utover. Trekker den seg sammen, la den hvile litt og prøv igjen.',
      'Place the dough in an oiled pan and stretch it out. If it springs back, let it rest a little and try again.'
    ],
    'step.proof': ['Etterheving · {duration} ved {temp}', 'Final proof · {duration} at {temp}'],
    'step.coldProof': ['Etterheving · {duration} i kjøleskap, {temp}', 'Final proof · {duration} in the fridge, {temp}'],
    'step.takeOut': ['Ta ut av kjøleskapet', 'Take out of the fridge'],
    'step.takeOut.body': ['La emnene stå tildekket på benken.', 'Leave the dough balls covered on the counter.'],
    'step.temper': ['Temperering · {duration} ved {temp}', 'Warm-up · {duration} at {temp}'],
    'bake.time': ['{temp} i {min}–{max} minutter', '{temp} for {min}–{max} minutes'],
    'step.stretch': [
      'Strekk emnene ut for hånd, uten kjevle.',
      'Stretch the dough balls by hand, without a rolling pin.'
    ],
    'measure.expected': ['Planen regner med {temp}', 'The schedule assumes {temp}'],
    'measure.keep': ['Hold deg til planen.', 'Stick to the schedule.'],
    'measure.adjust': [
      'Form deigen etter {adjusted} i stedet for {planned}.',
      'Shape the dough after {adjusted} instead of {planned}.'
    ],
    'measure.clampedWarm': [
      'Deigen er varmere enn planen tåler, selv uten bulkheving. Kort ned etterhevingen eller stek snarest.',
      'The dough is warmer than the schedule can absorb, even with no bulk rise. Shorten the final proof or bake as soon as you can.'
    ],
    'measure.clampedCool': [
      'Deigen er kaldere enn planen tåler, selv med {adjusted} bulkheving. Hold den varm eller velg lengre heving.',
      'The dough is colder than the schedule can absorb, even with {adjusted} of bulk rise. Keep it warm or choose a longer rise.'
    ],
    'measure.tooWarm': ['Deigen er for varm, ikke elt mer.', 'The dough is too warm, stop kneading.'],
    'plan.late': [
      'Planen startet {when}. Er du ikke i gang, velg senere steking eller kortere heving.',
      'The schedule started {when}. If you haven’t begun, choose a later baking time or a shorter rise.'
    ],
    'plan.night': [
      '«{step}» havner midt på natten, {when}. Endre start eller steketid om det ikke passer.',
      '“{step}” falls in the middle of the night, {when}. Change the start or baking time if that doesn’t suit you.'
    ],
    'next': ['Neste: {step}', 'Next: {step}'],
    'next.in': ['om {duration}, {when}', 'in {duration}, {when}'],
    'next.ready': ['Klar til steking', 'Ready to bake'],
    'next.since': ['siden {when}', 'since {when}'],
    'hydration.note': ['Forslag: {min}–{max} %.', 'Suggested: {min}–{max}%.'],
    'hydration.pizzaOven': ['I pizzaovn: {min}–{max} %.', 'In a pizza oven: {min}–{max}%.'],
    'percent': ['{value} %', '{value}%'],
    'flour.reset.pan': ['Tilbake til {value} g deig per cm²', 'Back to {value} g dough per cm²'],
    'flour.reset.pizza': ['Tilbake til {value} g per pizza', 'Back to {value} g per pizza'],
    'range': ['Må være mellom {min} og {max}.', 'Must be between {min} and {max}.'],
    'range.set': ['Satt til {value}.', 'Set to {value}.'],
    'bake.confirmStop': [
      'Avslutte bakingen? Planen og starttiden slettes.',
      'End baking? The schedule and start time will be deleted.'
    ]
  };

  // Første språk vi støtter vinner. Andre språk får engelsk, som i Eltefritt.
  function detectLang(languages) {
    for (const tag of languages) {
      const base = tag.toLowerCase().split('-')[0];
      if (['nb', 'nn', 'no'].includes(base)) return 'nb';
      if (base === 'en') return 'en';
    }
    return 'en';
  }

  function translate(lang, key, params = {}) {
    return TEXTS[key][lang === 'nb' ? 0 : 1].replace(/\{(\w+)\}/g, (_, name) => params[name]);
  }

  const api = { LOCALES, TEXTS, detectLang, translate };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (globalScope) globalScope.EltevillI18n = api;
})(typeof window !== 'undefined' ? window : null);
