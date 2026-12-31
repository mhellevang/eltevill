# Eltevill

Pizzadeig, med eller uten elting. Søsterapp til Eltefritt.

Åpne `index.html` i en nettleser. Ingen byggesteg.

- `src/logic.js`: beregningsmodellen
- `src/plantilstand.js`: gyldige områder og standardverdier, validering og gjenoppretting av lagret tilstand
- `src/app.js`: grensesnittet
- `src/i18n.js`: alle tekster, på norsk og engelsk
- `src/tema.js`: lyst, mørkt eller automatisk tema
- `src/tema.css`: samme uttrykk som Eltefritt, som har sin egen kopi
- `src/eltevill.css`: farger og layout

```
npm install
npm test
```

Testene dekker beregningene, tilstanden og DOM-en (jsdom laster `index.html`).

## Modellen

```
Mel             = deigvekt / (1 + hydrering + salt + olje + gjær)
Effektive timer = Σ timer × e^(0,142 × (deigtemperatur − 21 °C))
Tørrgjær i %    = 1,87 × effektive timer^−1,39
Ferskgjær       = tørrgjær × 3
```

Deigtemperaturen glir mot omgivelsene gjennom fasene (Newtons avkjøling).
Målt deigtemperatur justerer bulkhevingen; kan ikke budsjettet nås selv med
null eller maksimal bulkheving, sier appen fra i stedet for å skjule det.

## Kilder

| Tall | Grunnlag |
|---|---|
| Gjær | Tilpasset 95 punkter i tabellen til [Weekend Bakery](https://www.weekendbakery.com/posts/a-pizza-adventure-part-ii-new-24h-dough-recipe/). Alle treffes innenfor 25 % |
| Ferskgjær × 3 | [AVPN](https://www.pizzanapoletana.org/en/ricetta_pizza_napoletana) |
| Emne 250 g, salt 2,8 % | AVPN: 200–280 g og omtrent 2,2–3,8 %. [Ooni](https://ooni.com/blogs/recipes/ooni-neapolitan-style-pizza-dough) og [Wilfa](https://wilfa.com/blogs/recipes/48-hour-pizza-dough) bruker 3 % |
| Hydrering, napoletansk | AVPN omtrent 56–63 %, Ooni 65 %, Wilfa 67 %, [Baking Steel](https://bakingsteel.com/blogs/recipes/72-hour-pizza-dough) 70 % |
| Deigtemperatur 24 °C | Midt i Oonis 23–26 °C for kjølige måneder |
| Langpanne 0,5 g/cm² | [Alfa Forni](https://help.alfaforni.com/en/the-right-dough-quantity-for-even-pizza-cooking): 550–650 g på 30 × 40 cm |
| Salt og olje i langpanne | Samme andeler som Weekend Bakerys deig, som ikke er en langpannedeig |
| Steking i pizzaovn | AVPN og Ooni (napoletansk), Alfa Forni (langpanne) |
| Steking på stål | Baking Steel: 260–288 °C i 5–8 min |

## Usikkert

- **Kald heving.** Kildene spriker mye. Ved 48 timer sier Weekend Bakery rundt
  0,2 % tørrgjær og [Moon Dog](https://moondogapps.com/crust/how-much-yeast-cold-ferment-pizza-dough.html)
  0,03–0,05 %. Modellen gir 0,07 %. Wilfas oppskrift for Probaker bruker
  0,25 % ferskgjær, modellen gir 0,20 %.
- **Lang heving.** Oonis oppskrift har 0,058 % tørrgjær, modellen gir 0,034 %.
- **Avkjølingstakten** er overtatt fra Eltefritt, og er et anslag for brøddeig.
  Små emner kjøles raskere.
- **Uten kilde:** tiden til blanding og elting i bakeplanen, steking i vanlig stekeovn, hydrering i
  langpanne og standardtidene for kort heving.
