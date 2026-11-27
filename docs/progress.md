# Voortgang

## Fase 1 – Foundation & Performance Archive (bezig)
Bouwplan: zie het document "FITLY OS – Fase 1 bouwplan".

| Onderdeel | Status |
|---|---|
| 1. Fundament (repo, docs, schema, rollen, inloggen) | Schema en rollen getest (`npm run test:schema`, 13 tests) en toegepast in Supabase (project vezhygmrvbvmysbqsayp, EU-west) |
| 2. Huisstijl en app-shell | Klaar: Poppins, #FED600, navigatie, componenten, app-icoon |
| 3. Klantprofielen | Klaar: lijst met statusfilter en zoeken, profiel met contracten, garantie, koppelingen, team en datagaten. 5 klanten geladen |
| 4. Performance Archive | Klaar: overzicht per klant per periode met bron, CSV-import met kolomkoppeling en voorbeeld, PDF-rapport opslaan. Meta-maandcijfers (aug–nov 2026) van 5 klanten geladen. Nog te doen: Performance Reports van Balans en Momentum importeren |
| 5. Kennisbank-structuur | Klaar: 111 creatives met tekst en GHL-resultaat (leads, intakes, klanten, dealwaarde), boodschap-analyse, learnings/scripts/funnels toevoegen met bewijsniveau en tags. Spend per ad volgt met de Meta-sync (fase 2) |
| 6. Integraties voorbereid | Nog niet gestart |

## Open punten
- Momentum met Mike: GHL- en Meta-toegang.
- Logo als SVG / grote PNG; bevestiging #FED600 + Poppins.
- Pilotlijst met contracten en garanties.
- Bevestigen aannames in `docs/data-definitions.md`.

## Tests
`npm test`: schema en rollen (PGlite) en de import-parsers.

## Live
https://fitly-os.vercel.app (Vercel, deploy bij elke push). Inloggen alleen met uitnodiging (tabel `invites`).

## GHL-leads (eenmalige import, 27-11-2026)
540 leads vanaf 1-8-2026 van 6 klanten, zonder persoonsgegevens (alleen opportunity-ID, lead-datum, fase, dealstatus, dealwaarde, Meta-ad-ID). Fases automatisch vertaald (tabel `stage_mappings`, nog te bevestigen). Klantdatum = laatste fasewissel naar Klant (benadering). Dagelijkse sync volgt in fase 2.
