with c as (select id from clients where slug='balans-studio-oisterwijk'),
m(folder, file, ad, reason) as (values
 ('Filmdag 1 / Body 1','V1 B1.mp4','V1 B1 - TOE','Meta: ad V1 B1 live sinds 21-08 (eerste testronde, oneven versies 1-9). Drive: Filmdag 1 / Body 1 bevat precies V1 + H3/H5/H7/H9 B1'),
 ('Filmdag 1 / Body 1','H3 B1.mov','V3 B1 - TOE','Meta: ad V3 B1 live sinds 21-08. Versie 3 = hook 3 met body 1 (Filmdag 1 / Body 1)'),
 ('Filmdag 1 / Body 1','H5 B1.mov','V5 B1 - TOE','Meta: ad V5 B1 live sinds 21-08. Versie 5 = hook 5 met body 1 (Filmdag 1 / Body 1)'),
 ('Filmdag 1 / Body 1','H7 B1.mov','V7 B1 - TOE','Meta: ad V7 B1 live sinds 21-08. Versie 7 = hook 7 met body 1 (Filmdag 1 / Body 1)'),
 ('Filmdag 1 / Body 1','H9 B1.mov','V9 B1 - TOE','Meta: ad V9 B1 live sinds 21-08. Versie 9 = hook 9 met body 1 (Filmdag 1 / Body 1)'),
 ('Filmdag 2 / Body 1','H1 B1.mov','V1 B1 - TOE - new (okt)','Meta: nieuwe video (32,6 s) live sinds 13-10, na Filmdag 2 (29-09). Filmdag 2 / Body 1 bevat H1-H4 B1, de ads V1-V4 B1 new'),
 ('Filmdag 2 / Body 1','H1 B1.mov','V1 B1 - TOE - new (nov)','Meta: dezelfde video als V1 B1 new (okt), opnieuw live 12-11'),
 ('Filmdag 2 / Body 1','H2 B1.mov','V2 B1 - TOE - new (okt)','Meta: nieuwe video (33,7 s) live sinds 13-10, na Filmdag 2. Versie 2 = hook 2 met body 1'),
 ('Filmdag 2 / Body 1','H2 B1.mov','V2 B1 - TOE - new (nov)','Meta: dezelfde video als V2 B1 new (okt), opnieuw live 12-11'),
 ('Filmdag 2 / Body 1','H3 B1.mov','V3 B1 - TOE - new (okt)','Meta: nieuwe video (30,4 s) live sinds 13-10, na Filmdag 2. Versie 3 = hook 3 met body 1'),
 ('Filmdag 2 / Body 1','H3 B1.mov','V3 B1 - TOE - new (nov)','Meta: zelfde lengte (30,4 s) als V3 B1 new (okt), opnieuw geüpload 12-11'),
 ('Filmdag 2 / Body 1','H4 B1.mov','V4 B1 - TOE - new (okt)','Meta: nieuwe video (31,7 s) live sinds 13-10, na Filmdag 2. Versie 4 = hook 4 met body 1'),
 ('Filmdag 2 / Body 1','H4 B1.mov','V4 B1 - TOE - new (nov)','Meta: dezelfde video als V4 B1 new (okt), opnieuw live 12-11'))
, del as (
  delete from creative_ad_links l using creative_assets a, ads d, c
  where l.asset_id=a.id and l.ad_id=d.id and l.client_id=c.id and l.match_status='voorgesteld'
    and a.file_name='V1 B1.mp4' and d.name in ('V1 B1 - TOE - new (nov)','V1 B1 - TOE - new (okt)') returning 1)
insert into creative_ad_links (asset_id, ad_id, client_id, match_status, match_reason)
select a.id, d.id, c.id, 'voorgesteld', m.reason from m, c
join creative_assets a on a.client_id=c.id
join ads d on d.client_id=c.id
where a.folder_path=m.folder and a.file_name=m.file and d.name=m.ad
on conflict (asset_id, ad_id) do update set match_reason=excluded.match_reason
returning (select count(*) from del) deleted;
