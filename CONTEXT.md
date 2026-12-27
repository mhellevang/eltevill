# Eltevill

Kalkulator for pizzadeig, med eller uten elting. Brukeren velger stil, metode
og heving, og appen regner ut oppskriften. Ordlista under er appens språk.
Bruk disse ordene i kode, tekst og samtale. Søsterappen er Eltefritt, og felles
begreper betyr det samme begge steder.

## Valgene

**Stil** (`style`):
Hva deigen skal bli: Napoletansk (tynn bunn, formet for hånd) eller Langpanne
(tykkere bunn, stekt i panne).

**Metode** (`method`):
Hvordan glutenet utvikles: Eltefri, For hånd eller Kjøkkenmaskin.
_Unngå_: hevemetode, det er et begrep i Eltefritt

**Heving** (`rise`):
Kort eller Lang på romtemperatur, eller Kald i kjøleskap.

**Ovn**:
Stekeovn, Stål eller stein, eller Pizzaovn. Ikke et valg, for ovnen endrer nesten
ikke deigen. Appen viser steketid for alle, og egen hydrering for Pizzaovn.

## Mengde

**Emne**:
Deigen til én napoletansk pizza, oppgitt i gram.
_Unngå_: deigball, bolle

**Tykkelse**:
Gram deig per cm² panne. Bestemmer deigvekten for Langpanne.

**Deigvekt**:
Ferdig deig, alle ingredienser medregnet. Utgangspunktet for oppskriften, mel
regnes ut fra den.

## Fasene

Bland eller elt, bulkheving, forming, etterheving, steking.

**Bulkheving**:
Første heving, hele deigen samlet, på romtemperatur.

**Etterheving**:
Hevingen etter forming. På romtemperatur i Kort og Lang, i kjøleskap i Kald.

**Temperering**:
Tiden emnene står på romtemperatur mellom kjøleskap og steking.

## Tid og temperatur

**Vanntemperatur**:
Temperaturen fra springen. Et faktum brukeren oppgir, ikke noe appen ber om å
få endret. Påvirker bare Eltefri.

**Deigtemperatur**:
Temperaturen når deigen er ferdig blandet eller eltet. Utledet for Eltefri,
målt eller antatt 24 °C for eltet deig.

**Eltegrense**:
26 °C. Stopp eltingen her selv om deigen kunne vært eltet mer. Er deigen glatt
og elastisk før det, er den ferdig.

**Effektive timer**:
Klokketimer omregnet til timer ved 21 °C.

**Hevebudsjett**:
Effektive timer planen er verdt. Bestemmer gjærmengden. Etter at gjæren er i
deigen ligger budsjettet fast, og bulkhevingen justeres i stedet.

## Bakeplanen

**Bakeplan**:
Klokkeslettene fra du begynner å blande til deigen er klar til steking.
_Unngå_: tidsplan, timeplan

**Anker**:
Enden av bakeplanen brukeren har valgt: start eller klar til steking. Den andre
regnes ut. Uten anker starter planen nå. Velger brukeren bare klokkeslett,
brukes første dag planen rekker å starte.

**Bakingen er i gang** (`baking`):
Brukeren har trykket Start bakingen. Starttiden ligger fast, valgene er skjult,
og planen varer til brukeren avslutter. Bare her kan deigtemperaturen måles.

**Klar til steking**:
Når første pizza kan i ovnen. Heter Stek i bakeplanen. Steketiden er ikke med,
for pizzaer stekes gjerne etter tur.

**Målt deigtemperatur**:
Måles når deigen er ferdig blandet. Flytter alt som gjenstår av bakeplanen, men
aldri starten.
