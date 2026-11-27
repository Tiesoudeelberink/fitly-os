# Datamodel en definities

Schema: `supabase/migrations/0001_init.sql`.

## Tabellen en unieke sleutels
| Tabel | Doel | Uniek |
|---|---|---|
| clients | Klant (studio). Status: onboarding, actief, gepauzeerd, gestopt | `meta_ad_account_id`, `ghl_location_id`, `slug` |
| contracts | Contractperiode met prijs, adbudget, standaard dealwaarde, garantie | (client_id, start_date) |
| profiles | Gebruiker en rol | user_id |
| client_assignments | Welke media buyer welke klant beheert | (client_id, profile_id) |
| campaigns | Meta-campagne | `meta_campaign_id` |
| ads | Meta-advertentie met creative-velden | `meta_ad_id` |
| ad_stats_daily | Cijfers per ad per dag | (ad_id, date, source) |
| leads | GHL-opportunity zonder persoonsgegevens | `ghl_opportunity_id` |
| stage_mappings | GHL-stage → Fitly-stage per klant | (client_id, ghl_stage_id) |
| report_snapshots | Historisch rapport (PDF/CSV) per periode | (client_id, period_start, period_end, source) |
| knowledge_items | Scripts, creatives, campagnes, funnels, learnings | — |
| imports | Logboek van imports | — |
| invites | Uitnodigingen: alleen uitgenodigde e-mails kunnen een account maken; rol komt uit de uitnodiging | email |
| sync_runs | Logboek van syncs | — |

## Fitly-stages
`nieuwe_lead`, `follow_up`, `intake_gepland`, `show`, `klant`, `no_show`, `niet_geinteresseerd`.

## KPI-definities (aannames, te bevestigen)
| KPI | Definitie |
|---|---|
| Lead (Meta) | Formulierlead volgens Meta (`leads` in ad_stats_daily) |
| Lead (GHL) | Opportunity in GHL, één per opportunity-ID |
| Klant | Stage `klant` of deal gewonnen. Klantdatum = datum van die wijziging |
| CPL | spend / Meta-leads |
| Kosten per klant | spend / klanten, alleen voor klanten met GHL-data |
| Omzet (garantie) | som dealwaarde van klanten binnen de contractperiode, tot er een bron voor ontvangen omzet is |
| Testdrempel rankings | ≥ €100 spend of ≥ 8 Meta-leads |
| Toeschrijving | via Meta-ad-ID (`utmAdId`) in GHL-attributie |

## Regels
- `null` = onbekend. Nooit vervangen door 0.
- `is_demo` op klanten; demo nooit in totalen.
- ad_stats_daily.source is `live` of `import`. Per ad + datum telt live boven import.
- report_snapshots staan los van live data; overzichten tonen bij elke periode de bron.
- Geen naam, e-mail of telefoon van leads.

## Archief-metrics (report_snapshots.metrics)
spend, impressions, clicks, meta_leads, leads, intakes, shows, clients, revenue. Ontbrekende sleutel = onbekend. Bronnen: `performance_report_pdf`, `csv`, `meta_api` (Meta API, eenmalig opgehaald 27-11-2026), `softr_prototype_meta` (Meta API-cijfers uit de eerste prototype-app, opgehaald 27-11-2026; augustus vanaf 29-8, november t/m 26-11).
