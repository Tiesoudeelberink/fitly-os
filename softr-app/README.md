# FITLY OS – back-up van de Softr-app

Deze map is een **back-up** van de broncode van de Softr-app **"FITLY OS"**, bestand voor bestand
gekopieerd uit de Softr-werkruimte op **28-11-2026**.

- Softr application id: `4705f749-47d9-4c44-b388-315447d5adb0`
- Live: https://fitly-os.mysoftr.app
- Aantal bestanden: 202 (exact zoals Softr ze opslaat; per bestand gecontroleerd met de SHA-256-hash van Softr)

## Wat dit wel en niet is

- De app draait op **Softr** (TanStack Start + `@softr/sdk`). Deze map wordt **niet** vanuit deze repo
  gedraaid of gebouwd; hij staat hier alleen als back-up en om wijzigingen te kunnen terugzien in Git.
- De Next.js-app in de rest van deze repo staat los van deze map.

## Terugzetten

De bestanden kunnen terug worden geschreven naar een Softr-app-werkruimte met
`application_write_files` (Softr MCP), met per bestand hetzelfde pad als in deze map
(bijvoorbeeld `src/routes/_app/klantdashboard/$slug.tsx`).

## Data

- De gegevens staan niet in deze map maar in **Softr Tables** (database id
  `3f293b71-9d10-4568-9652-eee213d8d951`).
- De datasource-id's per tabel staan in de serverbestanden (`src/server/*.ts`, `src/lib/*-import.ts`,
  `src/routes/_app/vandaag.tsx`) en in `src/softr-fields.ts`.

## Gegenereerde bestanden

- `src/routeTree.gen.ts` en `softr-env.d.ts` worden door Softr gegenereerd; niet met de hand aanpassen.
