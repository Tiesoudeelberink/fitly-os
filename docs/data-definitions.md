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
| sync_runs | Logboek van syncs (soort: api of handmatige_import, datumbereik) | — |
| activity_log | Media Buyer Activity Log + Campaign Change Log (soort: activiteit, campagnewijziging, beslissing, klantcontact) | — |
| tasks | Taken met deadline, prioriteit en toewijzing | — |
| client_updates | Week-/maandupdate per klant (concept of verstuurd) | (client_id, kind, period_start) |
| client_checkins | Tevredenheid 1–10 per gesprek | — |
| shoot_days, content_items | Filmdagen en contentvoorraad (idee → live) | — |
| roadmap_items | Roadmap per klant, 3/6/12 maanden | — |
| checklist_items | On- en offboarding per klant | (client_id, kind, position) |
| employee_evaluations | Evaluaties (alleen managers; teamlid ziet eigen) | — |

## Fitly-stages
`nieuwe_lead`, `follow_up`, `intake_gepland`, `show`, `klant`, `no_show`, `niet_geinteresseerd`.

## KPI-definities (aannames, te bevestigen)
| KPI | Definitie |
|---|---|
| Lead (Meta) | Formulierlead volgens Meta (`leads` in ad_stats_daily) |
| Lead (GHL) | Opportunity in GHL, één per opportunity-ID |
| Klant | Fitly-stage `klant`. Een GHL-opportunity met status *won* is altijd klant. Klantdatum = eerste bekende datum van de wijziging naar klant (Amsterdamse tijd), daarna niet meer verschoven |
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

## Command Center (fase 2)
| Begrip | Definitie |
|---|---|
| Periode | Vandaag, 7/14/30 dagen (incl. vandaag, Amsterdamse tijd), lifetime (vanaf 1-8-2026, eerste data) of eigen periode |
| Spend, vertoningen, link-klikken, Meta-leads | Som per advertentie per dag; live boven import |
| CPM | spend / vertoningen × 1000 |
| CTR | link-klikken / vertoningen |
| Frequentie | gemiddelde frequentie per dag, gewogen naar vertoningen (frequentie is niet optelbaar over dagen) |
| GHL-cijfers in een periode | cohort: leads met leaddatum in de periode, met wat er tot nu toe van is geworden |
| Open salestraject | lead in nieuwe lead, follow-up, intake gepland of no-show met open deal |
| Conversietijd | mediaan dagen tussen leaddatum en klantdatum |
| Kosten per klant (totaal) | alleen spend van klanten met GHL-data, gedeeld door hun klanten |

### Advies per advertentie (suggestie, wijzigt niets)
Op alle data van de advertentie sinds 1-8-2026, nooit alleen op CPL:
1. Onder de testdrempel (< €100 en < 8 Meta-leads) → monitoren.
2. Zonder GHL: alleen CPL-vergelijking met het account; nooit opschalen of pauzeren.
3. ≥ 8 Meta-leads maar 0 in GHL met dit ad-ID → onderzoeken (tracking).
4. Klanten: kosten per klant ≤ 80% van het account, ≥ 2 klanten en frequentie ≤ 2,5 → opschalen; ≥ 2× het account → onderzoeken; anders behouden.
5. Geen klanten: ≥ 8 leads zonder intake → onderzoeken; spend ≥ 1,5× kosten per klant van het account → pauzeren overwegen, tenzij er nog open salestrajecten zijn (dan monitoren).
6. Frequentie > 3 per dag of link-CTR < 0,5% (≥ 2000 vertoningen) → extra reden, maakt behouden tot onderzoeken.

### Signalen
Geen spend > 2 dagen bij een actieve klant; contract afgelopen of < 21 dagen; onder- of overbesteding (< 80% / > 115% van het adbudget naar rato van de looptijd); Meta- vs GHL-leads > 30% verschil (30 dagen); > 10% GHL-leads zonder ad-ID; frequentie > 3 (7 dagen); data ouder dan een dag.

## Fase 3
| Begrip | Definitie |
|---|---|
| Garantie behaald | dealwaarde van leads met fase klant en klantdatum binnen de contractperiode (GHL); geen ontvangen omzet |
| Prognose | behaald ÷ verstreken dagen × looptijd, vanaf dag 15 |
| Show-rate | shows ÷ (shows + no-shows): alleen afspraken die al geweest zijn |
| Creative-moeheid | actieve advertentie, laatste 7 dagen: frequentie > 2,5 per dag of link-CTR ≥ ⅓ lager dan de 14 dagen ervoor (≥ 500 vertoningen) |
| Klantupdate | concept uit data, logboek en open taken; ontbrekende delen staan tussen [haken]. Versturen doet een mens |

## Fase-vertaling en deals (gecontroleerd 27-11-2026)
- GHL-fase → Fitly-stage via vaste regels (`src/lib/stages.ts`), getest op alle fasenamen die bij de klanten in gebruik zijn. "Show (nog geen klant)" = show; "Potentiële klanten" = follow-up; "Afgemeld (opnieuw plannen)" = no-show.
- Een manager kan per klant een vertaling bevestigen; bevestigde vertalingen worden door de sync nooit overschreven.
- Deal: GHL-status als het team die zette (won = gewonnen, lost/abandoned = verloren), anders afgeleid van de stage (klant = gewonnen, overig = open). Klant mét status lost/abandoned blijft klant en verschijnt als conflict in Datakwaliteit.
- Intake en show tellen als een lead die fase ooit bereikte (`reached_intake`, `reached_show`), ook als hij daarna afhaakte.
- Lead- en klantdatum zijn Amsterdamse kalenderdagen.

## Controles op de data (27-11-2026)
- Meta: alle 11 accounts × aug–nov per maand vergeleken met Meta-accounttotalen (spend, leads, vertoningen): gelijk, op centen na van de lopende dag. De sync controleert dit voortaan per dag zelf en slaat bij verschil niets op.
- GHL: 541 leads in 6 subaccounts vergeleken met GHL: allemaal aanwezig, geen dubbelen; fasen, status, dealwaarde, ad-ID en datums opnieuw afgeleid uit een verse, anonieme ophaalronde.

## Fase 4
| Begrip | Definitie |
|---|---|
| Hall of Fame | creatives boven de testdrempel met ≥ 2 klanten, op laagste kosten per klant |
| Hook | eerste zin van de primaire tekst (bij dynamische creatives de eerste tekstvariant) |
| Bestemming | Meta-advertentieset: ON_AD = Meta-formulier, WEBSITE = landingspagina, MESSENGER/WHATSAPP = gesprek |
| Groep "te weinig data" | samen < 2× testdrempel (€200 of 16 leads) |
| Battle-toets | tweezijdige toets op twee proporties (lead → klant, link-CTR); significant bij p < 0,05 |
| Benchmark | per klanttype gepoold (totaal/totaal) én mediaan per klant; < 3 klanten = indicatief |
| Eerste 3 maanden | maanden sinds eerste spend; alleen klanten van wie de start (eerste spend én contract) na het begin van de data ligt |

## Fase 5
- **Fitly AI**: ziet alleen geaggregeerde cijfers (lifetime, laatste 30 dagen, 30 dagen ervoor, per leadmaand), contract, creatives, logboek, taken, roadmap, tevredenheid, contentvoorraad en learnings, via de rechten van de gebruiker. Bewijsniveau: *bewezen* = direct zichtbaar in de cijfers én boven de testdrempel (€100 spend of 8 leads); *mogelijke verklaring* = redelijke uitleg van een bewezen patroon; *hypothese* = nog te testen. AI wijzigt niets en verstuurt niets.
- **Risicoscore** (punten): contract afgelopen of binnen 30 dagen zonder verlenging +3 (31–60 dagen, gesprek niet gestart +1), verlenging "stopt" +3; tevredenheid ≤ 6 +2, = 7 +1, check ouder dan 45 dagen +1; geen verstuurde update in 14 dagen +1; taken te laat +1 (≥ 3: +2); Meta-leads −40% (vorige periode ≥ 8) +2; CPL +30% (beide ≥ 8 leads) +1; ≥ €300 spend en 0 klanten terwijl de vorige periode wel klanten had +2; urgente signalen +2 (max. 2). Hoog ≥ 5, let op ≥ 3.
- **Beslissingsevaluatie**: 14 dagen vóór (d−14 t/m d−1) vs. 14 dagen na (d+1 t/m d+14). CPL −15% of beter = "lager", +15% of meer = "hoger". Te weinig data als beide vensters < 8 leads en < €100 spend. Klanten worden niet vergeleken (te kort venster).
- **Contractwaarde per maand** = contractwaarde / looptijd in maanden, alleen voor lopende contracten met einddatum. Geen ontvangen omzet; marge onbekend zolang kosten niet zijn vastgelegd.

## Master Client Dashboard (pilot, 28-11-2026)
Eén centrale klantpagina (`/dashboard/[slug]`), tijdens de pilot alleen voor managers. Alle KPI's komen uit `src/lib/kpi.ts`; `/sales`, de funnelpanelen en het Command Center gebruiken dezelfde functies.
- **CPL** = spend / Meta-leads. **Kosten per klant (CPA)** = spend / klanten (geen spend → onbekend, niet €0).
- **Booking rate** = leads met intake / GHL-leads. **Show-up rate** = shows / (shows + no-shows); zonder geregistreerde no-shows toont de pagina dat erbij. **Closing rate** = klanten / shows (zelfde leadcohort). **Belpercentage** = leads met ≥1 persoonlijke uitgaande belpoging / leads — onbekend tot `lead_activities` gevuld wordt door de GHL-sync.
- **Omzetgarantie** = meetellende omzet / garantiedoel. Definitie per contract (`contracts.revenue_definition`, standaard exacte dealwaarde). Dekt een historisch Performance Report de garantieperiode, dan geldt het rapportcijfer (dat scheidt exacte dealwaarde van standaardwaarde); anders de GHL-dealwaarde van klanten binnen de termijn. **Recovery Mode** = termijn voorbij en doel niet gehaald (berekend, niet ingevuld).
- **Omzetprognose** = nieuwe klanten in de laatste 30 dagen met data × gemiddelde dealwaarde; de aanname staat op de kaart.
- **Historische modus**: zonder live sync eindigen de periodes op de laatste dag met data; de header toont de datagrens. "Eerste 3 maanden" loopt vanaf de start van de garantie (of het contract).
- **Datakwaliteit**: telt het historische rapport duidelijk meer intakes dan de GHL-fasen (×1,2), dan zijn booking rate en opvolgingsconclusies "onvolledig". Zijn shows niet apart geregistreerd (shows = klanten, 0 no-shows), dan zijn shows en closing rate onbekend.
- **Video's**: één rij per uniek Drive-bestand (`creative_assets`, sleutel Drive-file-ID). Koppeling met advertenties via `creative_ad_links`: voorstellen op naam/nummer tellen pas mee na bevestiging door een persoon. Video's worden niet openbaar gedeeld; bekijken via Drive met eigen toegang.
- **Beslisadvies** (`src/lib/decision-engine.ts`): regels met minimumdata (spend ≥ €100, ≥ 20 leads, ≥ 8 shows), gescheiden in feit, hypothese en advies, met evaluatiedatum. "Niets veranderen" is een geldig advies. Er wordt niets in Meta of GHL gewijzigd.

### Belgegevens en afspraken uit GoHighLevel (28-11-2026)
- **Belpogingen** (`lead_activities`, uit GHL-gesprekken): gebeld = lead met ≥1 belpoging; bereikt = ≥1 opgenomen gesprek (status completed); opnamepercentage = opgenomen / belpogingen; eerste beltijd = mediaan tussen `leads.ghl_created_at` en de eerste belpoging. WhatsApp/sms telt (nog) niet mee.
- **Afspraken** (`lead_appointments`, uit de GHL-agenda's): intake = lead met een geboekte afspraak (ook als later geannuleerd); gehouden = niet geannuleerd. Shows/no-shows alleen als de klant afspraken als showed/noshow markeert; anders zijn shows en closing onbekend en toont het dashboard **intake → klant** (klanten onder leads met een intake).
- Geen namen, e-mail of telefoonnummers: alleen ID's, tijdstip, status en agenda/modus.
- **Fasegeschiedenis** (`lead_stage_events`, uit de opportunity-activiteiten in GHL-gesprekken): elke fasewijziging met tijdstip. Intake telefonisch = fase met "telefon…intake" of agenda kennismaking; intake op locatie = fase "intake/proef … ingepland" of proefsessie-agenda; show = fase Show of klant geworden; no-show = fase No Show; afgemeld = fase Afgemeld. Shows/closing gelden pas als betrouwbaar wanneer ≥ 80% van de gehouden intakes op locatie als Show/No Show (of klant) gemarkeerd is; anders zijn shows een minimum en wordt closing niet berekend.
