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

### Fase 4 – review-fixes (27-11-2026, commit dd9e8d1)
Benchmarks: gepoold inclusief klanten zonder lead/klant (geen survivorship bias), cohort vanaf DATA_START. Battles: toets alleen op lead → klant, pas bij beide boven de testdrempel en ≥ 5 klanten en ≥ 5 niet-klanten per creative; geen CTR-toets; waarschuwing bij open leads. Sync: creative-velden vallen terug op de vorige waarde; nieuw beeld bij een nieuwe creative; doelgroepdata eerst schrijven, dan oude periode opruimen. Dealwaarde N/B als een klant geen waarde heeft. Knowledge Hub zoekt per klant en zonder demo-data.

## Fase 5 – Fitly AI & Automation (27-11-2026)
- **Fitly AI** (`/ai`): accountanalyse, creative-briefing met scripts, filmdag-voorbereiding, verlengingsplan, salesverbeterplan en vrije vraag (per klant of over alle klanten). Model `claude-opus-5-5`, gestructureerd antwoord: samenvatting, inzichten met bewijsniveau (bewezen / mogelijke verklaring / hypothese) en onderbouwing, acties, het werkstuk, datagaten. Context = alleen geaggregeerde FITLY OS-data die de gebruiker mag zien (RLS), geen persoonsgegevens van leads. Elk resultaat wordt bewaard (`ai_outputs`) met model en datadatum. Acties → taak, inzichten → learning (altijd door het team, met eigen controle van het bewijsniveau). Zonder `ANTHROPIC_API_KEY` toont de pagina een duidelijke "niet ingesteld"-melding en geen formulier.
- **Risicosignalen** (`/risico`): regels voor behoud (contract/verlenging, tevredenheid), performance (Meta-leads en CPL 30 dagen t.o.v. de 30 dagen ervoor, boven de testdrempel; geen kosten-per-klant-vergelijking vanwege cohortvertraging) en operatie (klantupdates, taken te laat, urgente signalen). Onbekend = datagat, geen punten.
- **Beslissingsevaluatie** (`/beslissingen`): elke beslissing/campagnewijziging uit het logboek, 14 dagen voor vs. 14 dagen na (dag zelf niet), per advertentie of account. Alleen als de opgeslagen data beide vensters dekt. Samenhang, geen bewijs.
- **Management** (`/management`, alleen managers): teamcapaciteit per teamlid (klanten, risico's, spend, taken) en klanteconomie (contractwaarde per maand van lopende contracten; marge N/B want kosten zijn niet vastgelegd).
- **Automatische conceptupdates**: Vercel Cron elke maandag 06:30 UTC (`/api/cron/rapporten`) maakt een conceptweekupdate per actieve klant; bestaat er al een update voor die week, dan blijft die staan. Nooit automatisch verstuurd.
- Getest: `npm test` (+9 tests voor risico en beslissingen), lint, build, alle pagina's zonder consolefouten; AI-flow lokaal met testsleutel: validatie, context per klant en over alle klanten, nette foutmelding bij een ongeldige sleutel; cron lokaal: 15 concepten, 2e run overschrijft niets (testconcepten daarna verwijderd).

## Open punten na fase 5 (voor Ties)
- `ANTHROPIC_API_KEY` in Vercel zetten (Settings → Environment Variables) en opnieuw deployen; dan werkt Fitly AI. Zonder sleutel is AI niet live getest.
- `META_ACCESS_TOKEN` en `GHL_AGENCY_TOKEN`/`GHL_TOKENS` in Vercel zetten, zodat de dagelijkse sync en daarmee risico's en beslissingen actueel blijven.
- Media buyers toewijzen aan klanten (nu: alle 15 zonder media buyer), anders blijft teamcapaciteit leeg.
- Klantstatussen en contracten bijwerken (zie open punten hierboven): veel "hoog risico" komt door afgelopen contracten bij klanten die nog op actief staan.
- Beslissingen vastleggen in het logboek; na 14 dagen verschijnt de evaluatie.

### Fase 5 – onafhankelijke review (27-11-2026)
14 bevindingen, alle opgelost:
- Datadekking: `latest_sync_runs` geeft nu de aaneengesloten keten van geslaagde runs (een gat breekt de keten), niet alleen de laatste run. Zonder deze fix zou na de eerste dagelijkse sync (7 dagen terug) oudere data als onbekend gelden.
- AI over alle klanten: alleen leesbaar voor de maker en managers.
- Risico's en AI vergelijken alleen volle dagen en alleen vensters die volledig zijn opgeslagen. Geen dubbele punten voor een afgelopen contract.
- AI-context: onbekend blijft onbekend (spend per maand, totalen, verlenging, creatives zonder GHL).
- AI-aanroep: streaming, stopreden vóór het parsen gecontroleerd, time-out binnen de Vercel-limiet en een duidelijke foutmelding. Maximaal 25 aanvragen per persoon per dag.
- Management toont N/B bij gedeeltelijk bekende spend.
- Weekconcepten alleen met cijfers als de laatste dag compleet is.
Tests: +2 schema-tests voor de datadekking.

## Softr-app "FITLY OS" (28-11-2026)
- Nieuwe Softr-app naast de oude "Fitly"-app (die is ongemoeid). Database "FITLY OS – team" met Users, Klanten, Resultaten, Leadmaanden, Creatives, Taken, Logboek, Klantupdates, Content en Learnings.
- Cijfers komen uit FITLY OS via `/api/export/softr` (managers; dezelfde functies als het Command Center: cohorten, datadekking, risico, advies). Ingeladen: 15 klanten, 45 resultaten (3 periodes), 17 leadmaanden, 254 creatives, 68 learnings. Gecontroleerd: totalen in Softr = export (spend €18.020,29 over de drie periodes, creatives €13.532,02 / 1.118 Meta-leads / 518 GHL-leads / 46 klanten).
- Creatives worden geladen door een import in de Softr-app (`src/lib/fitly-import.ts`, alleen managers) uit een privé-bestand in Supabase Storage (bucket `exports`, migratie 0022) via een link die na 30 minuten verloopt. Upsert op Meta-ad-ID, dubbele/onbekende rijen worden verwijderd.
- Taken, Logboek, Klantupdates en Content worden voortaan in Softr bijgehouden (waren leeg in FITLY OS).
- Nog niet in Softr: Fitly AI, Benchmarks, Battles, Beslissingsevaluatie, Management, Archief, Datakwaliteit.
- Open: automatische verversing (koppeling), en het Softr-plan na de proefperiode (3-12-2026).
- Ook gefixt in FITLY OS: kosten per klant is onbekend (niet €0) bij €0 spend; Meta-bestemming "UNDEFINED" heet "Onbekend".

## Fitly AI aanzetten (handleiding)
1. console.anthropic.com → API Keys → Create Key (betaalmethode onder Billing nodig).
2. Vercel → project fitly-os → Settings → Environment Variables → `ANTHROPIC_API_KEY` (Production) → Save.
3. Nieuwe deploy nodig: Deployments → ⋯ → Redeploy, of een nieuwe push naar de branch.
4. Controle (na de deploy): /ai toont het aanvraagformulier in plaats van "niet ingesteld"; Systeemstatus vinkt "Fitly AI actief" aan.

## Master Client Dashboard – pilot Balans Studio (28-11-2026)
- **Fase 1** (plan + data-inventaris): Claude-document "Master Client Dashboard – fase 1 plan". Akkoord Ties: bouwen in FITLY OS, geel als merkkleur (groen = goed, paars = AI/grafieken), garantie = exacte dealwaarde, belgegevens "onbekend" tot GHL live.
- **Fase 2** (bouw): migratie 0023 (contractvoorwaarden, `creative_assets`, `creative_ad_links`, `funnel_versions`, `lead_activities`, `client_plans`, `benchmark_values`, urgentie/evaluatiedatum bij taken, importsleutel in het logboek). Centrale KPI-module `src/lib/kpi.ts` (+ `npm run test:kpi`). Pagina `/dashboard/[slug]` met header, 3 voortgangskaarten, briefing/knelpunt/volgende test/actiepunten, KPI's + trend, sales-funnel, creative-ranking met filters, contentvoorraad, komende 30 dagen en 12 zijpanelen. Alleen managers tijdens de pilot; link vanaf de accountpagina.
- **Fase 3** (Balans-data, server-side, idempotent getest): 81 video's (2 filmdagen), 8 voorgestelde video↔advertentie-koppelingen (te bevestigen), 3 funnelversies met formuliervragen, 13 optimalisatielog-gebeurtenissen, 60 benchmarkwaarden (mediaan per type), 3 scripts (filmdag 2), contract Traject 1 met garantietermijn.
- **Ontbreekt (Balans)**: belgegevens, ontvangen omzet en wingdatum, no-shows, betrouwbare intake-fasen in GHL (rapport 55 vs GHL 25), dagbudget, media buyer, 30-dagenstrategie en volgende test (in te vullen door het team), thumbnails van Drive-video's (advertentie-thumbnails worden wel getoond).
- **Uitgerold voor het hele team (28-11-2026, akkoord Ties)**: `/dashboard/[slug]` is niet langer alleen voor managers; rijbeveiliging bepaalt welke klanten een media buyer ziet, sales leest alleen. Knop "Klantdashboard" op elke accountpagina. Nieuw: zijpaneel "Strategie 30 dagen en volgende test" om de planning in te vullen (gepland → loopt → klaar, of laten vervallen; niets wordt verwijderd).
- **Klantdashboard in de Softr-app (28-11-2026)**: FITLY OS berekent per klant het volledige dashboard (5 periodes) via `/api/export/klantdashboard` (managers; zelfde KPI-module en beslisregels via `src/lib/dashboard-view.ts`). De export gaat via de privé-bucket `exports` (getekende link, 30 min) naar de Softr-functie `importKlantdashboards` (tabel "Klantdashboards", sleutel = slug, één JSON per klant). Softr-pagina's `/klantdashboard` en `/klantdashboard/$slug` tonen alleen; video's koppelen en planning invullen gebeurt in FITLY OS. Export van alle 15 klanten duurt ±7 minuten: lokaal of per klant (`?klant=slug`) draaien, niet in één Vercel-aanroep (limiet 300 s).

## Master Client Dashboard V3 – pilot Balans Studio (28-11-2026)
- **Export** (`/api/export/klantdashboard`) uitgebreid:
  - vorige-periodewaarden voor intakes, klanten, kosten per klant en omzet (zelfde leadcohort-regels);
  - reeksen per week en maand, plus de vorige periode;
  - gewonnen dealwaarde per week (prognosegrafiek);
  - budgetbenutting (adbudget traject naar rato; dagbudget N/B, staat niet in de data);
  - cohortfunnel;
  - datakwaliteitslijst;
  - Meta- en GHL-ID's voor links;
  - aanbevolen filmdag (6 weken ritme);
  - creative-details (hook, angle, script, tekst, ad-ID's, looptijdcijfers, signed thumbnails van 7 dagen uit de privé-bucket).
- **Creative ranking:** alleen boven de testdrempel (€100 spend of 8 leads) op kosten per klant en daarna CPL; creatives onder de drempel volgen erna.
- **Show-up rate:** alleen bij betrouwbare markering (≥80%), anders N/B.
- **AI Decision Center** (`decisionCenter` in `src/lib/decision-engine.ts`):
  - één diagnose, één primaire beslissing en maximaal 3 acties met eigenaar en evaluatiedatum;
  - feiten, hypotheses en advies apart;
  - een vastgelegde beslissing blijft staan tot de evaluatie, tenzij het bewijs (knelpunt) verandert.
- **Softr-pagina `/klantdashboard/$slug` herschreven naar V3:**
  - header met evaluatie, datakwaliteit, Meta/GHL-links en "Genereer weekupdate";
  - 7 KPI's met trend;
  - garantie, prognose en campagne;
  - beslissingscentrum, en sales met een funnel die alleen doorloopt als de stappen opeenvolgend zijn (contact apart);
  - trend, creatives en content;
  - alle verdieping in een zijpaneel.
- **Knoppen** (Softr-servercode):
  - advies → taak (Taken, geen dubbele open taak);
  - beslissing vastleggen (Logboek, soort Beslissing);
  - concept-weekupdate (Klantupdates, status Concept, per week één).
- **Softr-veld Klantdashboards:** het dashboard-JSON wordt over twee tekstvelden verdeeld ("Dashboard deel 2"), omdat een veld maximaal ~64 kB houdt.
- **Open punten:**
  - mediabuyer voor Balans niet toegewezen (eigenaar acties = N/B);
  - koppelingen video ↔ advertentie nog niet bevestigd;
  - thumbnail-links verlopen na 7 dagen (opnieuw exporteren);
  - 1920 px niet met de screenshottool te controleren (alleen 1440).
- **Uitrol:** naar de andere 14 klanten pas na akkoord.

## V4 fase 1 – KPI-kaarten en intake-zijpanelen (28-11-2026, pilot Balans)
- **Audit (hergebruikt):**
  - leads (cohort, stage, dealwaarde, Meta-ad-ID);
  - `lead_appointments` (GHL-agenda's): status alleen confirmed/cancelled, geen showed/no-show;
  - `lead_stage_events` (pipelinehistorie);
  - `lead_activities` (belpogingen);
  - creatives met Meta-ad-ID's;
  - beslisregels, taken en het Softr-zijpaneel.
- **Nieuw: `client_calendars` (migratie 0027):** agenda-indeling per klant, met intaketype, boekingsroute en `verified`.
  - Balans: kennismaking = telefonisch; opvolg-proefsessie = opvolglink (niet bevestigd); reguliere proefsessie = route onbekend.
  - De reguliere agenda telt dus niet automatisch als "direct vanuit campagne".
- **Nieuw: `src/lib/intake-journeys.ts`:** één rekenlaag per unieke lead in het cohort.
  - Telefonische intakes, locatie-intakes, boekingsroutes en gewonnen klanten.
  - Betsy-teksten per paneel (feit, hypothese, advies).
  - Getest in `test:kpi`.
- **Export:**
  - `kpi.telIntakes` en `kpi.locIntakes` met verandering;
  - `journeys` per periode;
  - klanten geanonimiseerd (KL-001);
  - CPA per bron = spend van die creative / klanten via het Meta-ad-ID.
- **Softr:**
  - 8 KPI-kaarten, met telefonisch vóór locatie.
  - Drie aanklikbare zijpanelen:
    - Telefonische intakes (620 px);
    - Intakes op locatie, met tabbladen Overzicht, Boekingsroutes en Automatiseringen (840 px);
    - Nieuwe klanten (840 px).
  - "Maak taak" vanuit Betsy.
  - Het dashboard-JSON staat over 3 tekstvelden.
- **Balans (eerste 3 maanden):**
  - 22 telefonische intakes: 11 naar locatie (50%), 6 klant (27%), 9 zonder vervolgstap.
  - 51 locatie-intakes: shows ≥ 20, 6 no-show, 8 geannuleerd, 1 toekomstig, 16 uitkomst onbekend (62% gemarkeerd, dus show-up N/B).
  - Routes: opvolg-agenda 20 (8 klant), reguliere agenda 28 (11 klant), alleen fase 3.
  - 21 klanten: 8 via opvolg-agenda, 11 via reguliere agenda, 2 zonder locatie-intake.
- **Ontbreekt nog:**
  - uitgevoerd/no-show van telefonische intakes (niet geregistreerd in GHL);
  - bevestiging- en reminderstatus (Workflow API 403);
  - herkomst van de reguliere agenda (te bevestigen);
  - GHL-contact-ID voor links;
  - toekomstige afspraken alleen tot de dataset-einddatum.
- **Volgende fasen (nog niet gebouwd):**
  - Opportunity Engine (fase 4);
  - zijpanelen Spend, Leads, CPL, Kosten per klant en Omzet (fase 5);
  - QA (fase 6);
  - live (fase 7).

## Weekly Intelligence – fase 1: fundament en interface (28-11-2026, pilot Balans)
- **Audit (hergebruikt):**
  - `client_updates` voor het archief, aangevuld met nummer, bron en gerapporteerde cijfers (migratie 0028);
  - het logboek (`activity_log` / Softr-Logboek) voor wijzigingen en notities;
  - Softr-Taken voor het weekplan;
  - Softr-Klantupdates voor concepten;
  - de beslisregels voor de huidige analyse.
  - Geen nieuwe tabellen voor wat al bestond.
- **Weeknummering (oorzaak verschil vastgesteld):**
  - Weekupdate #N gaat over rapportageweek N en plant week N+1.
  - Week 1 = 21-08 t/m 30-08; daarna ma–zo.
  - Het klantdashboard telt "week" in blokken van 7 dagen vanaf vr 21-08, dus de planweek 30-11 t/m 6-12 = update #14 = dashboardweek 15.
  - De bestaande telling is niet overschreven; beide worden getoond.
- **Import:** 13 historische weekupdates van Balans, letterlijk uit het Google Doc, met status verstuurd en verzenddatum onbekend.
  - Elke update is aan een rapportageweek gekoppeld via de spend/leads uit Meta.
  - #2, #3, #7–#11 en #13 komen exact overeen.
  - #4, #6 en #12 wijken enkele euro's af.
  - #5 meldt 4 leads, de huidige Meta-data heeft er 2.
- **Export:** `weekly.weeks` per rapportageweek met:
  - Meta-cijfers;
  - activiteit: nieuwe leads, geboekte tel./locatie-intakes, gemarkeerde shows, gewonnen klanten (en hoeveel daarvan uit eerdere weken), dealwaarde;
  - cohort: wat de leads van die week tot nu toe opleverden;
  - archief-update en logboekwijzigingen.
  - Logica in `src/lib/weekly.ts`, getest.
- **Softr:**
  - `/weekly` Weekly Command Center: tellers, filters, tabel per klant, sortering op urgentie uit de beslisregels.
  - `/weekly/$slug` werkplek met weekkiezer en tabbladen Overzicht, Weekplan, Weekupdate, Historie en Notities. Notities hebben het nieuwe veld Notitietype: feit, observatie of hypothese.
  - In het klantdashboard is de knop "Genereer weekupdate" vervangen door "Weekupdates & weekplan".
- **Bevinding week 13:** de 3 klanten die die week klant werden, kwamen allemaal uit leads van eerdere weken; de update meldde er 2.
- **Volgt:**
  - fase 2: AI-weekanalyse per rapportageweek, Creatives-tab;
  - fase 3: AI-weekplan met goedkeuren;
  - fase 4: generator in Fitly-stijl met statussen en versies;
  - fase 5: beslishistorie en evaluaties;
  - fase 6: maandagautomatisering.

## Content & Scripts – fase 1: fundament (29-11-2026, pilot Balans)
- **Bronnen hergebruikt:** export (Drive-bestanden van filmdagen, Meta-ads, GHL-klanten via Meta-ad-ID), Softr-tabellen Content (scripts) en Learnings. Geen nieuwe tabellen.
- **Logica:** `src/lib/content-intel.ts` (getest in `scripts/test-kpi.mts`).
  - Creatives gegroepeerd per code (V7 B1 enz.); ongecodeerde ads op naam.
  - Oordeel eerst op klanten, dan kosten per klant: Winnaar / Potentiële winnaar / Verliezer / Te weinig data / Te vroeg / Onbewezen. Drempels: €75 spend, 7 dagen live; verliezer pas na 4 weken zonder klanten.
  - Signaal "Lage CPL ≠ klanten".
  - Backlog = Drive-bestanden zonder bevestigde ad-koppeling; zolang koppelingen onbevestigd zijn is dit een bovengrens.
  - Contentadvies: backlog testen (≥8), nieuwe filmdag (<4), voldoende content of onvoldoende data, met kans, urgentie, waarom en wanneer het advies omslaat.
- **Export:** `contentIntel` in de klantdashboard-export.
- **Softr:**
  - Navigatie: hoofdmenu Klanten dashboard, Weekly Intelligence, Content & Scripts, Taken; de rest onder het inklapbare "Meer".
  - Klanttabs Overzicht / Weekly / Content & Scripts / Taken op alle klantpagina's.
  - `/content-scripts`: Content Intelligence-overzicht met filterende KPI-kaarten, filters, klanttabel en voorbeeldpaneel.
  - `/content-scripts/$slug`: advies met "Maak taak aan", 8 KPI's, filmdagen, backlog, winnaars/verliezers, scripts, learnings.
- **Balans:** 81 bestanden (Filmdag 1 05-08, Filmdag 2 29-09), 17 geteste creatives, winnaars V7 B1 (10 klanten), V1 B1, V3 B1. Advies: eerst backlog testen; V7 is alleen met B1 getest terwijl B2/B3 gefilmd zijn.
- **Ontbreekt:** balans_studio_content.json en afbeelding 1–2 niet ontvangen; video↔ad-koppelingen niet bevestigd.
- **Volgt:** fase 2 contentbeheer, 3 performance-integratie, 4 AI/Script-assistent, 5 operations.

## Content & Scripts – fase 2: contentbeheer (29-11-2026, pilot Balans)
- **Video ↔ advertentie:** 18 koppelingen voor Balans bevestigd (via naam, map en datum in Meta; Meta alleen gelezen). Elke bevestigde Drive-video is één creative per filmdag ("H3 B1" bestaat op beide filmdagen).
- **Export (`lib/content-intel.ts`):**
  - per bestand: soort (gemonteerd, losse hook/bodyclip, one take), getest of niet, kans met reden;
  - hooks × bodies per filmdag (status per combinatie), mogelijke nieuwe combinaties (winnende hook + gefilmde body zonder montage), cijfers per filmdag;
  - backlog = alleen gemonteerde, ongeteste video's (30); losse clips (37) en mogelijke combinaties (5) apart, geen dubbeltelling.
  - Content staat in een eigen Softr-veld (Klantdashboards.Content, ≤64 kB), los van het dashboard.
- **Softr-tabellen:** Filmdagen, Testplan, Backlogstatus, Scriptversies; Content (scripts) uitgebreid met filmdag, versie, CTA, aanbod, doelgroep, hypothese, auteur en de volledige levenscyclus; Learnings met bewijslabels Bevestigd/Aannemelijk/Voorlopig/Onbewezen/Weerlegd, historie en laatste evaluatie.
- **Softr-pagina `/content-scripts/$slug`** met tabbladen Overzicht, Filmdagen, Creatives, Backlog, Testplan, Scripts, Learnings; zijpanelen voor filmdag, creative, script, test en learning. Opslaan, versies, dupliceren, exporteren, archiveren, testplan, evalueren → learning, taken.
- **Balans ingevoerd:** Filmdag 1 en 2 (Filmdag 2 met locatie, sprekers, aanbod en doelgroep uit het scriptdocument), 3 scripts gekoppeld aan Filmdag 2.
- **Volgt:** fase 3 performance (grafieken per periode, Hall of Fame, matrix als eigen weergave), fase 4 AI Script-assistent.

## Content & Scripts – fase 3, 4 en 5 (29-11-2026, pilot Balans)
- **Fase 3 – performance:** export geeft per geteste creative een weekreeks (Meta spend en leads per ad per dag; GHL-intakes en -klanten per leadweek via het Meta-ad-ID; `lib/creative-series.ts`, getest) en de attributie (video bevestigd of op advertentienaam). Softr: Creative Hall of Fame (top 3), klikbare Testing Matrix (hooks × bodies per filmdag) en weekgrafiek met periodekeuze in het creative-paneel.
- **Fase 4 – AI:** Script-assistent op Softr AI (Claude Sonnet 5.5, AI-credits van de workspace; geen eigen sleutel). Context: alleen cijfers, filmdagen, scripts, backlog, testplan en learnings van de klant plus learnings van andere klanten als inspiratie; geen persoonsgegevens. Snelknoppen uit de brief, vrije vragen met vervolgvragen, scripts opslaan als "Oorspronkelijk AI-script" (concept), testplan-voorstel met "Zet in testplan", filmdagvoorstel dat na goedkeuring als conceptfilmdag met gekoppelde scripts wordt opgeslagen. Niets wordt opgeslagen of verstuurd zonder klik.
- **Fase 5 – operationeel:** kaart "Content & tests" in Weekly Intelligence (advies, open/live tests, te evalueren, afgerond met learning, scripts in uitvoering). Een goedgekeurde test maakt taken "klaarzetten" en "evalueren" (met deadline) aan in Taken. Schrijven alleen voor managers en team; viewers lezen.
- **Getest:** check schoon; Script-assistent beantwoordde "Is er nieuwe content nodig?" met de echte Balans-cijfers.

## Weekupdate Generator 2.0 (29-11-2026, pilot Balans)
- **Plek:** Weekly Intelligence › klant › tabblad Weekupdate (bestaande generator vervangen; verstuurde/geïmporteerde weekupdates blijven ongewijzigd zichtbaar).
- **Cijfers in code, niet door de AI:** per rapportageweek (ma–zo uit de export) bepaalt `src/server/weekupdate.ts` welke zinnen mogen: Basic alleen spend, leads, CPL; Plus daarnaast intakes + kosten per boeking, nieuwe klanten alleen vanaf 3, boekingspercentage alleen uit de leads van die week (complete week, ≥10 leads), omzetgarantie alleen bij mijlpaal. Na het schrijven controleert de code de tekst opnieuw (status "Te controleren" bij afwijking).
- **Betsy (Softr AI, Claude Sonnet 5.5):** schrijft alleen de vrije delen in de vaste Fitly-opbouw, op basis van eerdere weekupdates, logboek, notities, contentadvies en de persoonlijke input; meldt afwijkingen tussen input en data; stelt taken voor (Fitly of klant, met deadline). Format-advies (Basic/Plus) en focuspunten komen uit regels op de data.
- **Spraakmemo:** opnemen, pauzeren, stoppen, terugluisteren, opnieuw, verwijderen; live transcriptie via de spraakherkenning van de browser (Chrome/Edge, Nederlands), bewerkbaar. Geüploade audio kan worden afgespeeld; automatisch uitschrijven van bestanden vraagt een spraak-naar-tekstkoppeling (nog niet aangesloten). Audio wordt niet opgeslagen.
- **Archief:** Softr Klantupdates uitgebreid (statussen Concept/Te controleren/Goedgekeurd/Verstuurd, format, rapportageweek, versie, AI-concept, KPI's, databronnen, persoonlijke input, klantacties, gekoppelde taken, media buyer, goedkeurdatum). Elke generatie is een nieuwe versie; bewerken bewaart het AI-concept; verzenden kan pas na goedkeuring en daarna is de tekst niet meer te wijzigen.
- **Taken:** alleen goedgekeurde voorstellen naar Taken (met toewijzing en deadline), dubbele titels worden overgeslagen; klantacties krijgen "[Klant]".
- **Getest met Balans:** Basic week 14 met spraakmemo (cijfers €67,95 / 5 / €13,59, taken di 1-12 live en do 3-12 evalueren); Focus vanuit jullie (4 locatie-intakes zonder uitkomst); bewerken + "maak korter" (nieuwe versie, bewerkte blijft); Plus week 13 (3 intakes, €37,06 per boeking, 3 nieuwe klanten); goedkeuren → verstuurd → wijzigen geweigerd; taak toevoegen + dubbele taak geweigerd. Testrecords van week 13 en testtaken zijn verwijderd; week 14 v1–v3 zijn echte concepten.
- **Kalender:** "Proefsessie | Balans Studio" bevestigd als directe campagneroute (migratie 0029).

## Performance Overview – proefperiode Live Performance (30-11-2026, alleen Balans)
Op verzoek van Ties: eerst beveiliging en delen regelen, daarom alleen Balans Studio met echte data.
- Nieuwe pagina `/performance` (Softr): één tabel met alle accounts, zoals Meta Ads Manager. Filters op media buyer, periode (vorige week, 14 dagen, 30 dagen, sinds start) en zoeken. KPI-balk met verschil t.o.v. vorige periode, Daily Action Radar (Actie nodig, Klantactie nodig, Evalueren, Gezond, Onvoldoende data) als klikbaar filter, sorteerbare kolommen, vaste accountkolom, totaalrij, kolomweergaven (Performance, Marketing, Lead Follow-up, Intake, Sales) en een eigen weergave die per apparaat bewaard wordt. Een actie opent de onderbouwing (waarom, onderliggende data, verantwoordelijke, evaluatiedatum).
- Echte data: alleen `balans-studio-oisterwijk` (`TRIAL_SLUGS` in `src/server/performance.ts`), uit de bestaande Klantdashboards-export. Geen ClickUp, geen GHL of Meta van andere klanten gelezen. Media buyer Balans = Ties (vast in code tot ClickUp gekoppeld is).
- 4 voorbeeldaccounts (`src/lib/demo-accounts.ts`, "VOORBEELDDATA – NIET ECHT"): overal gelabeld "Voorbeeld", grijs, niet klikbaar, tellen nooit mee in KPI's of totaalrij. Weghalen = bestand en import verwijderen.
- Alle periodes rekenen nu op dezelfde manier (cohort: wat de leads van die periode opleverden). "Vorige week" = laatste volledige ma–zo-week, als extra `lastWeek` in de export (los van `periods`, zodat het klantdashboard niet verandert). Gebeld en eerste belpoging per periode, niet meer vast 14 dagen.
- Export uitgebreid met `meta` per periode: vertoningen, kliks, CPM, CTR, gemiddelde dagfrequentie (gewogen naar vertoningen) en ads met spend (`metaPeriod` in `src/lib/client-dashboard.ts`).
- Tab Historical Performance: per account de rapportageweken sinds de start. Matrix van één cijfer voor alle accounts (kleur = beter/slechter dan de eigen weken), per account een staafgrafiek en de volledige weektabel met totaal. Locatieboekingen en nieuwe klanten per week = cohort; "Getekend in week" en "Dealwaarde getekend" = wat er in die week tekende.
- Mobiel gecontroleerd (390 px): tabellen scrollen horizontaal, accountkolom blijft vast.
- `/weekupdates`: overzicht van de weekupdate-status, in de proefperiode alleen Balans. Navigatie: "Performance Overview", "Client Intelligence" (was Weekly), "Weekupdates".
- Trajecten en resultaatgarantie (03-12-2026): Softr-tabel "Trajecten" (klant-slug, soort eerste/verlenging, start, maanden, adbudget per maand, garantie omzet, notitie), in te vullen per klant in het actiepaneel (alleen het Fitly-team mag schrijven, gecontroleerd op de server). De looptijd telt op spend: maanden × adbudget = de hele looptijd, dus een pauze kost geen tijd. Per traject: week (Wk N van 13), nieuwe klanten en omzet sinds de start (GHL, gewonnen in die week, standaard dealwaarde), garantie-balk (groen = op schema, rood = achter; streepje = tijd), nog te gaan of erboven, verwachte einddatum op het spend-tempo van de laatste 4 weken. Kolommen in de standaardweergave en een weergave "Garantie & verlenging". Code: `src/server/trajecten.ts`, `src/components/TrajectPanel.tsx`.
- Performance Overview in FITLY OS (25-12-2026, weg van Softr, fase 1): `/performance` met Live Performance (periodes vorige week/14d/30d/sinds start, KPI-balk met vergelijking, Daily Action Radar, weergaven Performance, Garantie & verlenging, Marketing, Lead Follow-up, Intake, Sales; filter op buyer, zoeken, sorteren; zijpaneel met actie, waarom, feiten en trajecten) en Historical Performance (weekmatrix per metriek, grafiek en weektabel). Cijfers met dezelfde functies als het klantdashboard (`src/lib/dashboard-export.ts`, gedeeld met de Softr-export). Trajecten in Supabase (migratie `0030_trajecten.sql`, RLS: lezen wie de klant ziet, schrijven alleen managers), Balans Traject 1 en Verlenging 1 overgezet. Proefperiode: alleen Balans echt; vier voorbeeldaccounts (uit te zetten met "Voorbeelden uit") tellen nooit mee in totalen. Code: `src/lib/performance-overview.ts`, `src/lib/trajecten.ts`, `src/app/performance/`.
- Client Intelligence in FITLY OS (26-12-2026, weg van Softr, fase 2): `/klantdashboard` en `/klantdashboard/[slug]`, het klantdashboard in de Softr-opmaak (KPI-kaarten, omzetgarantie, prognose, campagne, beslissing van vandaag met "Taak" en "Beslissing vastleggen", sales en leadopvolging, prestaties en trend, creatives, content, zijpanelen voor telefonische/locatie-intakes, klanten en alle verdiepingen). Het document wordt live berekend met `buildClientDoc` (`src/lib/dashboard-export.ts`, ook gebruikt door de Softr-export): de gekozen periode plus het totaal per verzoek; panelen openen zonder nieuw verzoek. Knoppen schrijven alleen in FITLY OS (`tasks`, `activity_log` soort beslissing met marker). UI-kit in `src/components/ci/kit.tsx`; Softr-kleurtokens toegevoegd aan `globals.css`. Het oude dashboard `/dashboard/[slug]` blijft bestaan. Weekly (weekrapport + generator) volgt in fase 3.
- Weekly Intelligence in FITLY OS (26-12-2026, weg van Softr, fase 3a): `/weekly` (alle klanten voor de weekreview, meest urgent eerst, filters) en `/weekly/[slug]` (per rapportageweek: resultaten met delta, wijzigingen, creatives, content, voorgestelde acties, weekplan als taken, archief en historie, notities). Weekupdate Generator 2.0: Basic/Plus volgens de regels in `src/lib/weekupdate.ts` (getest in `scripts/test-weekupdate.mts`), Betsy schrijft alleen de vrije tekst via Claude (`src/lib/weekupdate-ai.ts`, `ANTHROPIC_API_KEY`), elke generatie is een nieuwe versie in `weekupdate_versions` (migratie 0031); goedkeuren en "verstuurd" markeren zet de tekst ook in het archief `client_updates`. Alleen verstuurde updates tellen als de update van een week; concepten van de cron staan bij de concepten. Notities gaan naar `activity_log` (soort = kind, type als `[Observatie]` in de tekst). De app stuurt nooit iets naar de klant.
- Content & Scripts in FITLY OS (26-12-2026, weg van Softr, fase 3b): `/content-scripts` (contentstatus per klant, urgentste eerst) en `/content-scripts/[slug]` (overzicht, filmdagen, creatives met testmatrix en Hall of Fame, backlog uit Drive, testplan, scripts met versiegeschiedenis, learnings, Script-assistent). Migratie 0032: `content_filmdays`, `content_scripts`, `content_script_versions`, `content_learnings`, `content_tests`, `content_backlog` (RLS via `can_see_client`, schrijven door het team). Gevuld met de 2 filmdagen uit `shoot_days` en de 3 Balans-scripts uit `content_items` (versie 1 'Geïmporteerd'). Records die alleen in Softr zijn aangemaakt (tests, learnings, backlogkeuzes) zijn niet overgezet: daarvoor moet de Softr-koppeling opnieuw worden aangemeld. Een tekst- of hookwijziging van een script wordt een nieuwe versie; een gewijzigde learning houdt de oude conclusie in de historie; een test evalueren maakt een learning. De Script-assistent (Betsy, `src/lib/content-ai.ts`) ziet alleen de contentanalyse en de eigen records van de klant en slaat niets op zonder akkoord. Klant-tab 'Content & Scripts' wijst nu naar deze pagina.
- Menu (26-12-2026, fase 4 van de Softr-ombouw): nieuwe groep 'Intelligence' bovenaan met Performance Overview, Client Intelligence, Weekly Intelligence en Content & Scripts; 'Content & filmdagen' heet nu 'Contentplanning'. Oudere pagina's (`/dashboard/[slug]`, `/content`, `/updates`) blijven bestaan omdat daar nog functies zitten (video's koppelen, planning, WhatsApp-concepten). FITLY OS draait hiermee zonder Softr.
  - Balans: Traject 1 vanaf 21-08-2026 (3 mnd, €500/mnd, garantie €7.000), Verlenging 1 vanaf 23-11-2026 (3 mnd, €500/mnd, garantie €3.750). Startdatum verlenging is aangenomen, aan te passen in de app.
- Nog niet gebouwd: Coaching & Improvements (masterprompt 4 stopte bij sectie 12). Data niet live: de Balans-export wordt handmatig ververst.
