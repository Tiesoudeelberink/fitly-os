// Applies the migrations to an in-memory Postgres (PGlite) with a minimal stand-in for
// Supabase's auth schema, then checks unique keys and role-based visibility.
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";

const db = new PGlite();
await db.exec(`
  create schema auth;
  create table auth.users (id uuid primary key, email text);
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('test.uid', true), '')::uuid $$;
  create role authenticated;
  create role service_role;
  create schema storage;
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
`);
for (const f of readdirSync("supabase/migrations").sort())
  await db.exec(readFileSync(`supabase/migrations/${f}`, "utf8"));

let failed = 0;
const check = (name, ok) => { console.log(`${ok ? "OK  " : "FAIL"} ${name}`); if (!ok) failed++; };
const throws = async (sql) => { try { await db.exec(sql); return false; } catch { return true; } };

const M = "00000000-0000-0000-0000-000000000001";
const B = "00000000-0000-0000-0000-000000000002";
const S = "00000000-0000-0000-0000-000000000003";
await db.exec(`
  insert into auth.users values ('${M}'),('${B}'),('${S}');
  insert into profiles values ('${M}','Manager','m@x.nl','manager'),('${B}','Buyer','b@x.nl','media_buyer'),('${S}','Sales','s@x.nl','sales');
  insert into clients (id, slug, name, status, meta_ad_account_id) values
    ('10000000-0000-0000-0000-000000000001','balans','Balans Studio','actief','111'),
    ('10000000-0000-0000-0000-000000000002','samson','Samson PT','gestopt','222');
  insert into client_assignments values ('10000000-0000-0000-0000-000000000001','${B}');
`);

check("dubbele Meta-account-ID geweigerd", await throws(`insert into clients (slug,name,meta_ad_account_id) values ('x','X','111')`));
check("dubbele slug geweigerd", await throws(`insert into clients (slug,name) values ('balans','Y')`));
await db.exec(`insert into ads (client_id, meta_ad_id, name) values ('10000000-0000-0000-0000-000000000001','ad1','Ad 1')`);
check("dubbele Meta-ad-ID geweigerd", await throws(`insert into ads (client_id, meta_ad_id, name) values ('10000000-0000-0000-0000-000000000001','ad1','Ad 1b')`));
await db.exec(`insert into leads (client_id, ghl_opportunity_id) values ('10000000-0000-0000-0000-000000000001','opp1')`);
check("dubbele GHL-opportunity geweigerd", await throws(`insert into leads (client_id, ghl_opportunity_id) values ('10000000-0000-0000-0000-000000000001','opp1')`));
const ad = (await db.query(`select id from ads limit 1`)).rows[0].id;
await db.exec(`insert into ad_stats_daily (ad_id, date, source, spend) values ('${ad}','2026-11-01','live',10)`);
check("dubbele dagcijfers (zelfde bron) geweigerd", await throws(`insert into ad_stats_daily (ad_id, date, source, spend) values ('${ad}','2026-11-01','live',12)`));
const nullSpend = await db.query(`insert into ad_stats_daily (ad_id, date, source) values ('${ad}','2026-11-02','live') returning spend`);
check("ontbrekende spend blijft onbekend (null), niet 0", nullSpend.rows[0].spend === null);

// Row-level security as each role.
await db.exec(`grant usage on schema public to authenticated; grant select, insert, update, delete on all tables in schema public to authenticated;`);
const asUser = async (uid, sql) => {
  await db.exec(`set role authenticated; select set_config('test.uid','${uid}',false);`);
  try { return (await db.query(sql)).rows; } finally { await db.exec(`reset role;`); }
};
check("manager ziet alle klanten (2)", (await asUser(M, `select id from clients`)).length === 2);
check("sales ziet alle klanten (2)", (await asUser(S, `select id from clients`)).length === 2);
const buyerSees = await asUser(B, `select slug from clients`);
check("media buyer ziet alleen eigen klant (balans)", buyerSees.length === 1 && buyerSees[0].slug === "balans");
check("media buyer ziet leads van eigen klant", (await asUser(B, `select id from leads`)).length === 1);
let salesWrite = false;
try { await asUser(S, `update clients set name='Hack' where slug='balans' returning id`).then(r => { salesWrite = r.length > 0; }); } catch { salesWrite = false; }
check("sales kan klanten niet wijzigen", !salesWrite);
let buyerWrite = false;
try { await asUser(B, `insert into knowledge_items (kind, client_id, title) values ('learning','10000000-0000-0000-0000-000000000002','x') returning id`).then(r => { buyerWrite = r.length > 0; }); } catch { buyerWrite = false; }
check("media buyer kan geen kennis toevoegen bij andermans klant", !buyerWrite);
const ownWrite = await asUser(B, `insert into knowledge_items (kind, client_id, title) values ('learning','10000000-0000-0000-0000-000000000001','Hook werkt') returning id`);
check("media buyer kan kennis toevoegen bij eigen klant", ownWrite.length === 1);

// Phase 2: live beats import per ad and day; totals never count both.
await db.exec(`insert into ad_stats_daily (ad_id, date, source, spend, leads) values ('${ad}','2026-11-01','import',99,3)`);
const per = (await db.query(`select spend from ad_period_stats('2026-11-01','2026-11-01')`)).rows;
check("live wint van import op dezelfde dag (niet dubbel geteld)", per.length === 1 && Number(per[0].spend) === 10);

// Phase 3: operational tables follow the client's visibility and roles.
const BAL = "10000000-0000-0000-0000-000000000001", SAM = "10000000-0000-0000-0000-000000000002";
await db.exec(`insert into activity_log (client_id, kind, title) values ('${BAL}','campagnewijziging','Budget omhoog'),('${SAM}','activiteit','Nieuwe hooks')`);
await db.exec(`insert into tasks (client_id, title) values ('${BAL}','Taak Balans'),('${SAM}','Taak Samson'),(null,'Algemene taak')`);
check("media buyer ziet alleen logboek van eigen klant", (await asUser(B, `select id from activity_log`)).length === 1);
check("media buyer ziet eigen en algemene taken, niet die van andere klanten", (await asUser(B, `select title from tasks`)).length === 2);
let salesLog = false;
try { await asUser(S, `insert into activity_log (client_id, kind, title) values ('${BAL}','activiteit','x') returning id`).then(r => { salesLog = r.length > 0; }); } catch { salesLog = false; }
check("sales kan het logboek niet aanvullen", !salesLog);
check("media buyer kan logboek aanvullen bij eigen klant (eigen naam)", (await asUser(B, `insert into activity_log (client_id, kind, title, created_by) values ('${BAL}','activiteit','Hooks getest','${B}') returning id`)).length === 1);
let forged = false;
try { await asUser(B, `insert into activity_log (client_id, kind, title, created_by) values ('${BAL}','activiteit','x','${M}') returning id`).then(r => { forged = r.length > 0; }); } catch { forged = false; }
check("logregel op naam van een ander geweigerd", !forged);
const changed = await asUser(B, `update activity_log set title='weg' where client_id='${BAL}' returning id`).catch(() => []);
check("media buyer kan logboek niet achteraf wijzigen", changed.length === 0);
const removed = await asUser(B, `delete from activity_log where client_id='${BAL}' returning id`).catch(() => []);
check("media buyer kan logboek niet verwijderen", removed.length === 0);
await db.exec(`insert into ads (client_id, meta_ad_id, name) values ('${SAM}','adS','Ad Samson')`);
const adS = (await db.query(`select id from ads where meta_ad_id='adS'`)).rows[0].id;
check("logregel met advertentie van andere klant geweigerd", await throws(`insert into activity_log (client_id, ad_id, kind, title) values ('${BAL}','${adS}','beslissing','x')`));
const salesDel = await asUser(S, `delete from tasks where title='Algemene taak' returning id`).catch(() => []);
check("sales kan andermans taak niet verwijderen", salesDel.length === 0);
await db.exec(`insert into leads (client_id, ghl_opportunity_id, lead_date, stage, deal, deal_value, client_date) values ('${BAL}','oppK','2026-11-02','klant','gewonnen',null,'2026-11-10')`);
const fs = (await db.query(`select clients, deal_value, clients_without_value from client_lead_summary('2026-11-01','2026-11-30') where client_id='${BAL}'`)).rows[0];
check("klant zonder dealwaarde telt als onbekend, niet als €0", Number(fs.clients) === 1 && fs.deal_value === null && Number(fs.clients_without_value) === 1);
let buyerOther = false;
try { await asUser(B, `insert into client_updates (client_id, kind, period_start, period_end, body) values ('${SAM}','week','2026-11-16','2026-11-22','tekst') returning id`).then(r => { buyerOther = r.length > 0; }); } catch { buyerOther = false; }
check("media buyer kan geen update schrijven voor andermans klant", !buyerOther);
await db.exec(`insert into employee_evaluations (profile_id, period_start, period_end, score) values ('${B}','2026-09-01','2026-11-27',8),('${S}','2026-09-01','2026-11-27',7)`);
check("manager ziet alle evaluaties", (await asUser(M, `select id from employee_evaluations`)).length === 2);
check("teamlid ziet alleen eigen evaluatie", (await asUser(B, `select profile_id from employee_evaluations`)).length === 1);
check("dubbele weekupdate per klant en week geweigerd", await throws(`insert into client_updates (client_id, kind, period_start, period_end, body) values ('${BAL}','week','2026-11-16','2026-11-22','a'),('${BAL}','week','2026-11-16','2026-11-22','b')`));

// Phase 4: battles are only visible to someone who may see every ad in them; search works.
const adB = (await db.query(`select id from ads where meta_ad_id='ad1'`)).rows[0].id;
await db.exec(`insert into ads (client_id, meta_ad_id, name, headline, body) values ('${BAL}','ad2','Ad 2','Resultaatgarantie','Vrouwen 40+ in Oisterwijk: 12 weken traject')`);
const adB2 = (await db.query(`select id from ads where meta_ad_id='ad2'`)).rows[0].id;
await db.exec(`insert into creative_battles (title, ad_ids) values ('Eigen', array['${adB}','${adB2}']::uuid[]), ('Gemengd', array['${adB}','${adS}']::uuid[])`);
const seenBattles = (await asUser(B, `select title from creative_battles`)).map((r) => r.title);
check("media buyer ziet alleen battles met eigen advertenties", seenBattles.length === 1 && seenBattles[0] === "Eigen");
check("manager ziet alle battles", (await asUser(M, `select id from creative_battles`)).length === 2);
const hits = await asUser(B, `select kind, title from search_knowledge('resultaatgarantie')`);
check("zoeken vindt creative op tekst", hits.some((h) => h.kind === "creative"));
const hidden = await asUser(B, `select kind from search_knowledge('Samson')`);
check("zoeken toont niets van andermans klant", hidden.every((h) => h.kind !== "creative"));

// Invites: a new auth user gets the invited role; an uninvited one gets no profile (and so sees nothing).
await db.exec(`insert into invites (email, role, full_name) values ('nieuw@x.nl','media_buyer','Nieuw')`);
await db.exec(`insert into auth.users (id) values ('00000000-0000-0000-0000-000000000009')`).catch(() => {});
const inviteUser = "00000000-0000-0000-0000-000000000010";
await db.exec(`alter table auth.users add column if not exists email text`);
await db.exec(`insert into auth.users (id, email) values ('${inviteUser}', 'Nieuw@x.nl')`);
const prof = (await db.query(`select role from profiles where user_id = '${inviteUser}'`)).rows[0];
check("uitgenodigde gebruiker krijgt de rol uit de uitnodiging", prof?.role === "media_buyer");
await db.exec(`insert into auth.users (id, email) values ('00000000-0000-0000-0000-000000000011', 'vreemd@x.nl')`);
check("niet-uitgenodigde gebruiker krijgt geen profiel", (await db.query(`select 1 from profiles where user_id = '00000000-0000-0000-0000-000000000011'`)).rows.length === 0);
check("zonder profiel ziet een gebruiker geen klanten", (await asUser("00000000-0000-0000-0000-000000000011", `select id from clients`)).length === 0);
check("opslagmap voor rapporten bestaat en is privé", (await db.query(`select public from storage.buckets where id = 'reports'`)).rows[0]?.public === false);

// Sync coverage: overlapping runs form one chain; a gap starts a new one (newest chain counts).
const cid = (await db.query(`select id from clients order by slug limit 1`)).rows[0].id;
await db.exec(`insert into sync_runs (client_id, source, kind, status, range_start, range_end, finished_at) values
  ('${cid}', 'meta', 'handmatige_import', 'ok', '2026-08-01', '2026-11-27', now() - interval '2 day'),
  ('${cid}', 'meta', 'api', 'ok', '2026-11-21', '2026-11-28', now() - interval '1 day')`);
let cov = (await db.query(`select range_start::text s, range_end::text e from latest_sync_runs() where client_id = '${cid}' and source = 'meta'`)).rows[0];
check("dekking: dagelijkse sync sluit aan op de import (1-8 t/m 28-11)", cov?.s === "2026-08-01" && cov?.e === "2026-11-28");
await db.exec(`insert into sync_runs (client_id, source, kind, status, range_start, range_end, finished_at) values ('${cid}', 'meta', 'api', 'ok', '2026-12-10', '2026-12-17', now())`);
cov = (await db.query(`select range_start::text s, range_end::text e from latest_sync_runs() where client_id = '${cid}' and source = 'meta'`)).rows[0];
check("dekking: een gat breekt de keten (alleen 10-12 t/m 17-12 bekend)", cov?.s === "2026-12-10" && cov?.e === "2026-12-17");
await db.exec(`delete from sync_runs where client_id = '${cid}'`);

console.log(failed === 0 ? "\nAlle schema-tests geslaagd." : `\n${failed} test(s) mislukt.`);
process.exit(failed === 0 ? 0 : 1);
