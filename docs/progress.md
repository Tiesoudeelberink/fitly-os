# Voortgang

## Fase 1 – Foundation & Performance Archive (bezig)
Bouwplan: zie het document "FITLY OS – Fase 1 bouwplan".

| Onderdeel | Status |
|---|---|
| 1. Fundament (repo, docs, schema, rollen, inloggen) | Schema en rollen getest (`npm run test:schema`, 13 tests) en toegepast in Supabase (project vezhygmrvbvmysbqsayp, EU-west) |
| 2. Huisstijl en app-shell | Klaar: Poppins, #FED600, navigatie, componenten, app-icoon |
| 3. Klantprofielen | Klaar: lijst met statusfilter en zoeken, profiel met contracten, garantie, funnel (leads → klanten), koppelingen, team en datagaten. 15 klanten geladen |
| 4. Performance Archive | Klaar: overzicht per klant per periode met bron, CSV-import met kolomkoppeling en voorbeeld, PDF-rapport opslaan. Meta-maandcijfers (aug–nov 2026) en 11 Performance Reports geladen (zie onder) |
| 5. Kennisbank-structuur | Klaar: 111 creatives met tekst en GHL-resultaat (leads, intakes, klanten, dealwaarde), boodschap-analyse, learnings/scripts/funnels toevoegen met bewijsniveau en tags. Spend per ad volgt met de Meta-sync (fase 2). Toont standaard de top 24, met knop voor alle |
| 6. Integraties voorbereid | Code klaar (`src/lib/integrations/meta.ts`, `ghl.ts`, alleen lezen, geen persoonsgegevens). Wacht op sleutels in Vercel: `META_ACCESS_TOKEN`, `GHL_AGENCY_TOKEN` of `GHL_TOKENS` |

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
