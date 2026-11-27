// Applies the migrations to an in-memory Postgres (PGlite) with a minimal stand-in for
// Supabase's auth schema, then checks unique keys and role-based visibility.
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";

const db = new PGlite();
await db.exec(`
  create schema auth;
  create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('test.uid', true), '')::uuid $$;
  create role authenticated;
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

console.log(failed === 0 ? "\nAlle schema-tests geslaagd." : `\n${failed} test(s) mislukt.`);
process.exit(failed === 0 ? 0 : 1);
