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
| media_buyer | toegewezen klanten | eigen klanten: kennisbank, notities, plannen |
| sales | alle klanten | niets |
