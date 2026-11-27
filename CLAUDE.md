@AGENTS.md

# FITLY OS – projectinstructies

Intern Agency Operating System voor Fitly Marketing (fitness-marketing: PT, EMS, gyms, fysio, Pilates).
Taal van de interface: Nederlands. Code en commentaar: Engels.

## Werkwijze
- Bouw in fases (zie `docs/progress.md`). Nooit meerdere fases tegelijk; volgende fase pas na akkoord van Ties.
- Per fase: bestaande controleren → plan + acceptatiecriteria → bouwen + testen → regressie → testen met echte pilotdata → UX-check → documenteren → git-tag `fase-N`.
- Liever vijf onderdelen die volledig werken dan twintig halve.

## Harde regels
- Echte data, nooit verzonnen resultaten. Ontbrekend = onbekend (`null`, in de UI "N/B"), nooit 0.
- Demo-data alleen met `is_demo = true`, nooit in totalen.
- Geen dubbele klanten, leads, ads of datasets: unieke sleutels in de database (zie `docs/data-definitions.md`).
- Meta en GHL koppelen via het Meta-ad-ID.
- Lead-datum, afspraakdatum en klantdatum apart. Contractwaarde, standaard dealwaarde en ontvangen omzet apart.
- Historische imports (snapshots) en live data nooit dubbel tellen: per klant + periode één bron.
- Toon bij cijfers de bron en de synctijd; toon datagaten.
- Meta en GHL: alleen lezen. Geen campagnewijzigingen of klantcommunicatie zonder goedkeuring.
- Geen persoonsgegevens van leads opslaan (geen naam, e-mail, telefoon). Formulierantwoorden pas tonen vanaf 10 leads per antwoord.
- API-sleutels alleen server-side (env-variabelen), nooit in de frontend of repo.
- Geen knoppen zonder functie, geen lege dashboards die als werkend worden gepresenteerd.
- Bestaande functionaliteit blijft werken bij elke uitbreiding.

## Stack
- Next.js (App Router, TypeScript) – let op: nieuwere versie, lees `node_modules/next/dist/docs/` (zie AGENTS.md).
- Supabase (Postgres, Auth, Storage, RLS). Migraties in `supabase/migrations/`.
- Tailwind CSS v4. Huisstijl: geel `#FED600`, zwart/wit/grijs, lettertype Poppins (`@fontsource/poppins`).
- Hosting: Vercel (cron voor syncs vanaf fase 2).

## Documentatie
- `docs/architecture.md` – architectuur en technische keuzes.
- `docs/data-definitions.md` – datamodel, KPI-definities en bedrijfsregels.
- `docs/progress.md` – voortgang per fase, open punten.
