# Architectuur

## Keuze
Eigen codebase in plaats van doorbouwen in Softr (de eerste prototype-app "Fitly" in Softr blijft draaien tot fase 2 hem vervangt).

Redenen: versiebeheer en herstelpunten, geplande syncs zonder credits, AI in fase 5, en de Softr-proefperiode stopt op 3 december 2026.

## Lagen
| Laag | Keuze | Waarom |
|---|---|---|
| UI + server | Next.js (App Router), TypeScript | Server components houden API-sleutels server-side; één codebase |
| Styling | Tailwind CSS v4, eigen componenten in `src/components/ui` | Snel, consistent, huisstijl via CSS-variabelen |
| Database | Supabase Postgres | Relationeel model met unieke sleutels tegen dubbelen; RLS per rol |
| Auth | Supabase Auth | Rollen via `profiles.role` + `client_assignments` |
| Opslag | Supabase Storage | PDF-rapporten, thumbnails (Meta-links verlopen) |
| Hosting | Vercel | Cron-jobs voor syncs (fase 2) |

## Integraties (read-only)
- **Meta Marketing API** – systeemgebruiker-token met `ads_read`, server-side env `META_ACCESS_TOKEN`.
- **GoHighLevel API v2** – per subaccount een private integration token of één agency-token, server-side.
- **Google Drive** – links naar creatives/rapporten; import van Sheets via CSV-export (fase 1), API later.

## Omgevingsvariabelen
Zie `.env.example`. Nooit echte sleutels committen.

## Toegangsrollen
| Rol | Ziet | Mag wijzigen |
|---|---|---|
| manager | alle klanten | alles |
| media_buyer | toegewezen klanten | eigen klanten: kennisbank, logboek, updates, content, roadmap, checklists; taken |
| sales | alle klanten | alleen taken |

## Sync (fase 2)
- `src/app/api/cron/sync/route.ts`, elke dag 05:00 UTC via Vercel Cron (`vercel.json`), beveiligd met `CRON_SECRET`.
- `src/lib/sync.ts`: Meta (laatste 7 dagen per advertentie per dag, plus status en campagne van elke advertentie) en GHL (leads van de laatste 120 dagen). Schrijft als bron `live`; per advertentie en dag telt live boven een eerdere import.
- Elke run staat in `sync_runs` (ook mislukte, met foutmelding). De Systeemstatus-pagina toont de runs, en managers kunnen daar koppelingen testen en handmatig synchroniseren zodra de sleutels er zijn.
- Sleutels in Vercel: `META_ACCESS_TOKEN`, `GHL_AGENCY_TOKEN` of `GHL_TOKENS` (JSON: locatie-ID → token), `CRON_SECRET` (staat er).

## Periodetotalen
Database-functies (`supabase/migrations/0008`, `0009`) rekenen periodes uit met de rechten van de gebruiker (RLS blijft gelden): `ad_period_stats`, `lead_period_funnel`, `client_daily_stats`, `contract_spend`, `lead_stage_counts`.

## Pagina's
Dagelijks: Vandaag, Command Center (+ per account), Taken, Klantupdates. Klanten: Klanten (tabs Overzicht, Roadmap, On-/offboarding), Garanties & contracten, Sales & funnel, Content & filmdagen, Logboek. Kennis: Performance Archive, Kennisbank. Beheer: Team (managers), Datakwaliteit, Systeemstatus.
