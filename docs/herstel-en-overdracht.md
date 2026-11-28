# FITLY OS – herstel en overdracht

Laatst bijgewerkt: 28-11-2026.

Dit document beschrijft waar alles van FITLY OS staat en hoe je het terugkrijgt of overdraagt. Ook staat erin wat je tegen Claude (of een ontwikkelaar) zegt om verder te gaan.

Er staan bewust geen wachtwoorden of API-sleutels in dit document.

---

## 1. Waar staat wat?

FITLY OS bestaat uit vijf losse onderdelen. Geen ervan staat alleen op je laptop of alleen in Claude.

| Onderdeel | Wat erin staat | Waar | Eigenaar / login |
|---|---|---|---|
| **Database (Supabase)** | Alle echte data: klanten, contracten, garanties, ads en dagcijfers, leads (zonder naam, e-mail of telefoon), belpogingen, intakes, pipelinehistorie, creatives en video-koppelingen, filmdagen, logboek, taken, plannen, benchmarks, historische rapporten. Ook de opgeslagen thumbnails (bucket `creatives`) en de exports (bucket `exports`). | supabase.com, project `vezhygmrvbvmysbqsayp` | Jouw Supabase-account |
| **Code van FITLY OS** | De hele app, de beslisregels, de KPI-definities, de export naar Softr, de databasemigraties en de documentatie. | GitHub: `Tiesoudeelberink/fitly-os`. Werkbranch: `claude/adoring-noether-dovma4`. Tags `fase-1` t/m `fase-5`. | Jouw GitHub-account |
| **Draaiende site FITLY OS** | De app zelf, plus de dagelijkse sync (05:00) en de rapporten (maandag 06:30). | Vercel: https://fitly-os.vercel.app | Jouw Vercel-account |
| **Softr-app "FITLY OS"** | De teamapp met het klantdashboard V3, Accounts, Weekupdate, Taken, Logboek, Klantupdates en de andere pagina's. | https://fitly-os.mysoftr.app. Studio: https://studio.softr.io/applications/4705f749-47d9-4c44-b388-315447d5adb0 | Jouw Softr-workspace |
| **Back-up van de Softr-code** | Kopie van alle broncode van de Softr-app. | Map `softr-app/` in de GitHub-repo hierboven | Jouw GitHub-account |
| **Video's en scripts** | Originele video's van de filmdagen en de scripts. | Google Drive van Fitly | Jouw Google-account |
| **Claude** | Alleen het gesprek. Niets wat je nodig hebt staat alleen hier. | – | – |

---

## 2. Wat staat alleen in Softr (het enige echte risico)

- **De pagina's van de Softr-app.** Daar is nu een back-up van in GitHub (`softr-app/`).
- **Records die je in Softr zelf aanmaakt.** Dat zijn taken, logboekregels, beslissingen uit het klantdashboard en concept-weekupdates. Die staan in Softr Tables (database `3f293b71-9d10-4568-9652-eee213d8d951`), niet in Supabase.
  - Tip: exporteer die tabellen af en toe in Softr Studio als CSV (Data → tabel → Export).
- **Kopieën van FITLY OS-data.** De tabellen Klantdashboards, Accounts, Resultaten, Creatives en Leadmaanden zijn kopieën. Die zijn altijd opnieuw te vullen vanuit FITLY OS via de import.

**Softr-trial:**

- De trial loopt af op 03-12-2026. Daarna valt de workspace terug naar Free.
- Op Free vallen onder andere eigen gebruikersgroepen en rechten per rol weg. Ook kan Claude de app dan niet meer aanpassen; daarvoor is minimaal het Professional-abonnement nodig.
- De app en de tabellen worden niet gewist.
- Upgraden: https://studio.softr.io/settings/billing?workspaceId=4ff96520-d711-46c5-ad31-b4d6d3445ead
- Alternatief: het klantdashboard V3 in FITLY OS zelf bouwen (Vercel), dan ben je niet afhankelijk van Softr.

---

## 3. Geheime sleutels (nooit in GitHub, nooit in de chat plakken)

De app gebruikt deze instellingen (namen, geen waarden):

| Naam | Waarvoor | Waar je hem terugvindt |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Adres van de database | Supabase → Project Settings → API |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Publieke sleutel (met rechtenregels) | Supabase → Project Settings → API |
| `SUPABASE_SERVICE_ROLE_KEY` | Serversleutel (volledige toegang) | Supabase → Project Settings → API |
| `META_ACCESS_TOKEN` | Meta Ads alleen lezen | Meta Business → systeemgebruiker "dashboard" |
| `GHL_AGENCY_TOKEN` / `GHL_TOKENS` | GoHighLevel alleen lezen | GHL → Agency/Location settings → API |
| `ANTHROPIC_API_KEY` | Fitly AI | console.anthropic.com |
| `CRON_SECRET` | Beveiliging van de dagelijkse sync | Zelf gekozen; staat in Vercel |

**Actie voor jou:**

- Controleer dat ze allemaal in Vercel staan: Project → Settings → Environment Variables.
- Bewaar ze ook in een wachtwoordmanager.

---

## 4. Laptop kapot of Claude-sessie weg

Er gaat niets verloren. Alles staat online. Op een nieuwe computer:

1. Log in bij GitHub, Supabase, Vercel, Softr en Google Drive.
2. Start een nieuwe Claude Code-sessie met de repo `Tiesoudeelberink/fitly-os`.
3. Geef Claude de tekst uit hoofdstuk 6.

Lokaal draaien (voor een ontwikkelaar):

```bash
git clone https://github.com/Tiesoudeelberink/fitly-os.git
```

```bash
cd fitly-os && npm install
```

Kopieer `.env.example` naar `.env.local` en vul de sleutels in (zie hoofdstuk 3). Start daarna:

```bash
npm run dev
```

De databasestructuur staat in `supabase/migrations/` (0001 t/m 0026). Een nieuwe, lege Supabase krijg je daarmee in dezelfde vorm. De data zelf zit alleen in je bestaande Supabase-project.

---

## 5. Overdragen aan iemand anders

1. **GitHub:** repo → Settings → Collaborators → persoon uitnodigen.
2. **Supabase:** Organization → Team → Invite (rol Developer of Owner).
3. **Vercel:** Team → Members → Invite.
4. **Softr:** Workspace settings → Members → Invite. Voeg de persoon in de app toe aan de groep Managers.
5. **Google Drive:** de map met video's delen. Niet openbaar maken.
6. **Meta en GHL:** de persoon in Business Manager en GHL toevoegen. Bestaande tokens niet intrekken; de koppeling via de systeemgebruiker "dashboard" blijft werken.
7. **Documentatie:** geef de persoon dit document en `docs/architecture.md`, `docs/data-definitions.md` en `docs/progress.md`.

---

## 6. Wat zeg je tegen Claude om verder te gaan

Kopieer dit bericht naar een nieuwe sessie:

> Ik werk aan FITLY OS, het interne systeem van Fitly Marketing. Lees eerst in de repo `Tiesoudeelberink/fitly-os` (branch `claude/adoring-noether-dovma4`) de bestanden `CLAUDE.md`, `docs/herstel-en-overdracht.md`, `docs/progress.md`, `docs/architecture.md` en `docs/data-definitions.md`.
> De data staat in Supabase-project `vezhygmrvbvmysbqsayp`, de site op Vercel (fitly-os.vercel.app).
> De teamapp is de Softr-app met id `4705f749-47d9-4c44-b388-315447d5adb0` (fitly-os.mysoftr.app); een kopie van de code staat in `softr-app/`.
> Het klantdashboard V3 wordt gevuld door `/api/export/klantdashboard` in FITLY OS. Die export upload je naar de bucket `exports/softr/` en lees je in met `importKlantdashboards` in Softr. Het JSON-document staat verdeeld over de velden "Dashboard" en "Dashboard deel 2".
> Pilot: Balans Studio Oisterwijk (historische modus, data t/m 27-11-2026). De andere klanten pas na mijn akkoord.
> Regels: echte data, onbekend = N/B en nooit 0, Meta en GHL alleen lezen, geen persoonsgegevens van leads, sleutels alleen server-side.

Sleutels die Claude nodig heeft (Supabase, Meta, GHL) geef je via de instellingen van de omgeving, niet in de chat.

---

## 7. Belangrijkste werkstromen

- **Dashboard opnieuw vullen (bijv. na 7 dagen, als thumbnails verlopen):**
  1. Export draaien: `/api/export/klantdashboard?klant=<slug>`, als manager ingelogd in FITLY OS.
  2. Uploaden naar `exports/softr/`.
  3. In de Softr-app op de pagina Import (of via `importKlantdashboards`) inlezen.
- **Video's koppelen aan advertenties:** in FITLY OS → klantdashboard → paneel Koppelingen (voorgesteld / bevestigd / afgewezen).
- **Dagelijkse sync:** de Vercel-cron roept `/api/cron/sync` aan. Live sync staat voor de pilot nog uit; Balans draait in historische modus.

---

## 8. Back-up checklist (maandelijks)

- [ ] **Supabase:** Database → Backups. Of laat een volledige export maken en bewaar die op je eigen computer of in je eigen Drive, niet in GitHub (er zit klantdata in).
- [ ] **Softr:** de tabellen Taken, Logboek en Klantupdates exporteren als CSV.
- [ ] **Softr-code:** de map `softr-app/` in GitHub bijwerken na wijzigingen in de Softr-app (vraag Claude).
- [ ] **Sleutels:** controleren dat ze nog in Vercel en in je wachtwoordmanager staan.
