# Egen app, med egen gjærmodell

Eltevill er et eget repo og ikke en del av Eltefritt. Pizza regnes bakover fra
deigvekt, har andre faser og kan eltes. Vi gjenbruker prinsippet om effektive
timer, men ikke tallene.

Brødmodellen antar at gjærmengde og tid er omvendt proporsjonale, og at
aktiviteten dobles per 10 °C. Pizzatabellen vi har kilde på følger ikke det:
gjærmengden faller med tiden opphøyd i 1,39, og aktiviteten firedobles per
10 °C. Med brødmodellen ville en deig på 24 timer fått omtrent seks ganger så
mye gjær som tabellen sier.

## Konsekvenser

- De to appene gir ulike svar for samme tid og temperatur. Det er tilsiktet.
- Felles kode kopieres. En delt pakke vurderes først når samme feil må rettes
  begge steder.
