# Voortgang

## Fase 1 – Foundation & Performance Archive (klaar, herstelpunt: tag `fase-1` = commit 5d34a13)
Bouwplan: zie het document "FITLY OS – Fase 1 bouwplan".

| Onderdeel | Status |
|---|---|
| 1. Fundament (repo, docs, schema, rollen, inloggen) | Schema en rollen getest (`npm run test:schema`, 13 tests) en toegepast in Supabase (project vezhygmrvbvmysbqsayp, EU-west) |
| 2. Huisstijl en app-shell | Klaar: Poppins, #FED600, navigatie, componenten, app-icoon |
| 3. Klantprofielen | Klaar: lijst met statusfilter en zoeken, profiel met contracten, garantie, funnel (leads → klanten), koppelingen, team en datagaten. 15 klanten geladen |
| 4. Performance Archive | Klaar: overzicht per klant per periode met bron, CSV-import met kolomkoppeling en voorbeeld, PDF-rapport opslaan. Meta-maandcijfers (aug–nov 2026) en 11 Performance Reports geladen (zie onder) |
| 5. Kennisbank-structuur | Klaar: 111 creatives met tekst en GHL-resultaat (leads, intakes, klanten, dealwaarde), boodschap-analyse, learnings/scripts/funnels toevoegen met bewijsniveau en tags. Spend per ad volgt met de Meta-sync (fase 2). Toont standaard de top 24, met knop voor alle |
| 6. Integraties voorbereid | Klaar: code (`src/lib/integrations/meta.ts`, `ghl.ts`) (`src/lib/integrations/meta.ts`, `ghl.ts`, alleen lezen, geen persoonsgegevens). Wacht op sleutels in Vercel: `META_ACCESS_TOKEN`, `GHL_AGENCY_TOKEN` of `GHL_TOKENS` |

## Open punten
- Momentum met Mike: GHL- en Meta-toegang.
- Logo als SVG / grote PNG; bevestiging #FED600 + Poppins.
- Pilotlijst met contracten en garanties.
- Bevestigen aannames in `docs/data-definitions.md`.

## Database-rechten (27-11-2026)
Migratie `0006_grants.sql`: tabellen open voor de Supabase-rollen `authenticated` en `service_role` (RLS bepaalt welke rijen). Zonder deze grants faalde de live app op `permission denied`.

## Tests
`npm test`: schema en rollen (PGlite) en de import-parsers.

## Live
https://fitly-os.vercel.app (Vercel, deploy bij elke push). Inloggen alleen met uitnodiging (tabel `invites`).

## GHL-leads (eenmalige import, 27-11-2026)
540 leads vanaf 1-8-2026 van 6 klanten, zonder persoonsgegevens (alleen opportunity-ID, lead-datum, fase, dealstatus, dealwaarde, Meta-ad-ID). Fases automatisch vertaald (tabel `stage_mappings`, nog te bevestigen). Klantdatum = laatste fasewissel naar Klant (benadering). Dagelijkse sync volgt in fase 2.

## Performance Reports (27-11-2026)
11 rapporten verwerkt: Balans, Momentum met Mike, Formclub, JVW Fitness, Bold Performance (Fysio en PT), Geniaal FIT, PTF by Joep, RiotReps, More Gym, Medisch Fitness De Keizer.
- Per rapport een totaal-scorecard (scope `total`): spend, Meta-leads, afspraken, shows, klanten, garantie-omzet.
- Maandcijfers (spend, klanten) alleen waar de maanden optellen tot het totaal: Balans, PTF by Joep, De Keizer. Voor Balans vervangen ze de maandcijfers uit het prototype (rapport begint eerder: 21-8).
- Contract traject 1 per klant (trajectprijs €5.500 + adbudget €1.500 = doel €7.000, zoals in de rapporten).
- 66 learnings in de kennisbank, met bewijsniveau uit het rapport (bewezen, mogelijke verklaring, hypothese, datagat).
- 9 nieuwe klanten toegevoegd met status "actief" (te bevestigen). Meta-account gekoppeld waar de naam eenduidig was; Bold Performance (Fysio en PT) delen een account en zijn nog niet gekoppeld.
- De PDF-bestanden zelf staan nog niet in de opslag (upload vanuit deze omgeving geblokkeerd); te uploaden via Archief → Importeren.

## Datakwaliteit (27-11-2026)
Pagina `/datakwaliteit`: per klant 8 controles (Meta, GHL, contract + garantie, media buyer, leads, ad-ID-dekking, fase-vertaling bevestigd, versheid) plus datagaten uit de rapporten. Managers kunnen de fase-vertaling per klant bevestigen en een PDF aan een bestaand rapport toevoegen.

## Fase 2 – Live Media Buyer Command Center (klaar, 27-11-2026)
- Meta-cijfers per advertentie per dag van 12 gekoppelde accounts geladen (1-8 t/m 27-11-2026, 2.502 dagregels; Balans controleert tegen het rapport: €1.538 vs €1.533). Geniaal FIT had geen vertoningen in deze periode.
- Command Center: alle actieve klanten met spend, CPL, CPM, CTR, frequentie, Meta- en GHL-leads, intakes, shows, klanten, kosten per klant, dealwaarde, open trajecten en signalen; periodes vandaag/7/14/30/lifetime/eigen.
- Per account: KPI's, signalen, grafiek per dag, actieve vs. uitgeschakelde advertenties met GHL-resultaat en advies (met redenen), logboek met beslissingen.
- Dagelijkse sync gebouwd (Vercel Cron 05:00 UTC). `CRON_SECRET` staat in Vercel. **Wacht op** `META_ACCESS_TOKEN` en `GHL_AGENCY_TOKEN`/`GHL_TOKENS`; tot dan blijven de cijfers die van 27-11-2026 (dat staat bij elk cijfer).

## Fase 3 – Daily Operations & Client Management (klaar, 27-11-2026)
Vandaag, Taken, Klantupdates (WhatsApp, kopiëren; niets wordt automatisch verstuurd), Logboek, Garanties & contracten (incl. verlenging, tevredenheid, klantstatus), Sales & funnel, Content & filmdagen (voorraad, creative-moeheid, planning), klantroadmaps 3/6/12 maanden, on-/offboarding, Team (uitnodigen, activiteit, evaluaties). Mobiel: tabbalk + menu.

Tests: `npm test` (33 schema/RLS-tests incl. fase 2/3, archief-parsers, advies- en periode-regels). End-to-end getest op de echte app: taak toevoegen/afronden/verwijderen, update kopiëren en opslaan, logregel vastleggen (testdata daarna verwijderd).

## Open punten (voor Ties)
- Klantstatussen: 7 klanten hebben al weken geen spend en een afgelopen contract (JVW, De Keizer, Momentum, More Gym, PTF, RiotReps, Geniaal FIT). Status aanpassen via Garanties & contracten.
- Contracten ontbreken voor Next Level Gym, Personal Growth Academy, Samson (verlengd, 6 maanden, €1.500 adbudget: startdatum nodig) en SocialFysio.
- Meta- en GHL-sleutels in Vercel zetten, dan in Systeemstatus "Koppelingen testen".
- Media buyers uitnodigen via Team en toewijzen op het klantprofiel.
- Bold Performance: welk Meta-account hoort bij Fysio en welk bij PT.
- Git-tags kunnen vanuit deze omgeving niet gepusht worden; herstelpunten: fase 1 = 5d34a13, fase 2 = ea4332f, fase 3 = zie laatste commit.

## Dubbele controle (27-11-2026, na akkoord fase 4)
1. Onafhankelijke code-review: 14 bevindingen, alle relevante opgelost (totalen in SQL zonder 1000-rijenlimiet, onbekend = N/B, dealwaarde zonder waarde apart, fase-vlaggen, logboek alleen toevoegen, cron per klant, Amsterdamse datums).
2. Meta-data: De Keizer, More Gym en PTF misten data (Meta gaf stil nullen bij veel advertenties). Opnieuw geladen en per maand gecontroleerd; 2e controle per account: leads exact, spend op de cent. Sync controleert nu zelf tegen accounttotalen.
3. GHL-data: fase "Show (nog geen klant)" werd als klant geteld. Gecorrigeerd: Samson 17→8, Next Level Gym 18→8, Momentum 5→2, PGA 9→7 klanten. 5 oude ruwe GHL-bestanden met persoonsgegevens uit de eerste import verwijderd.
Tests: 41 schema/RLS-checks, advies, periodes, sync-controle en alle 21 fasenamen.

## Fase 4 – Creative & Agency Intelligence (27-11-2026)
- Data: creative (tekst, headline, vorm, CTA, bestemming) van 254 advertenties; beelden privé opgeslagen (Supabase Storage, alleen via de app); doelgroep (leeftijd/geslacht) en plaatsing per advertentie 1-8 t/m 27-11, leads exact gelijk aan Meta-accounttotalen (1.118).
- Pagina's: Creatives (bibliotheek, Hall of Fame, ranking), creative-detail (advies, per dag, doelgroep, plaatsing, tags, Drive-link), Analyse (boodschap, hook, vorm, CTA, bestemming, tags, doelgroep, plaatsing), Creative Battles (toets op lead → klant en CTR), Script Testing Matrix, Benchmarks (per klanttype; eerste 3 maanden alleen voor klanten met start binnen de data), Knowledge Hub (zoeken over learnings, creatives, scripts, logboek).
- Sync: dagelijks ook creatives, nieuwe beelden en doelgroep/plaatsing (alleen opgeslagen als ze optellen tot het accounttotaal).
- Niet gebouwd (geen databron): formulierantwoorden (pas bij ≥ 10 leads per antwoord) en AI-setterflows.
