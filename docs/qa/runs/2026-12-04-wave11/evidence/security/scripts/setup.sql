\set A '''b61d6834-1e21-4954-b37a-815da7c43390'''
\set B '''b5247919-53ca-480c-8463-57b4d87dc371'''
insert into service_types(id,organization_id,name) values ('aaaaaaaa-0000-4000-8000-000000000001',:A,'Other a (W11 scope probe)') on conflict do nothing;
insert into plans(id,organization_id,service_type_id,title,service_date) values
 ('aaaaaaaa-0000-4000-8000-000000000002',:A,'aaaaaaaa-0000-4000-8000-000000000001','W11 plan st2',now()+interval '30 days') on conflict do nothing;
-- victims on plan1 (st1 = scopeda scope) and plan2 (st2)
insert into plan_items(id,plan_id,title) values
 ('aaaaaaaa-0000-4000-8000-000000000010','ac3a1282-9322-462f-a0cd-2cf32c4f2c7f','V item st1'),
 ('aaaaaaaa-0000-4000-8000-000000000011','aaaaaaaa-0000-4000-8000-000000000002','V item st2') on conflict do nothing;
insert into plan_times(id,plan_id,starts_at,ends_at,name) values
 ('aaaaaaaa-0000-4000-8000-000000000020','ac3a1282-9322-462f-a0cd-2cf32c4f2c7f',now()+interval '40 days',now()+interval '40 days 1 hour','V t1'),
 ('aaaaaaaa-0000-4000-8000-000000000021','aaaaaaaa-0000-4000-8000-000000000002',now()+interval '41 days',now()+interval '41 days 1 hour','V t2') on conflict do nothing;
insert into plan_position_needs(id,plan_id,position_id,needed) values
 ('aaaaaaaa-0000-4000-8000-000000000030','ac3a1282-9322-462f-a0cd-2cf32c4f2c7f','f5c92908-5396-4b33-bc28-419eeba5da9a',1),
 ('aaaaaaaa-0000-4000-8000-000000000031','aaaaaaaa-0000-4000-8000-000000000002','f5c92908-5396-4b33-bc28-419eeba5da9a',1) on conflict do nothing;
insert into people(id,organization_id,first_name) values ('aaaaaaaa-0000-4000-8000-000000000040',:A,'VictimPerson') on conflict do nothing;
insert into songs(id,organization_id,title) values ('aaaaaaaa-0000-4000-8000-000000000050',:A,'VictimSong') on conflict do nothing;
insert into arrangements(id,song_id,name) values ('aaaaaaaa-0000-4000-8000-000000000051','aaaaaaaa-0000-4000-8000-000000000050','VictimArr') on conflict do nothing;
insert into team_positions(id,team_id,name) values ('aaaaaaaa-0000-4000-8000-000000000060','5454c528-42ea-44dc-b97a-73dbd3bd8e64','VictimPos') on conflict do nothing;
insert into songbooks(id,organization_id,title) values ('aaaaaaaa-0000-4000-8000-000000000070',:A,'VictimBook') on conflict do nothing;
insert into songbook_items(id,songbook_id,song_id) values ('aaaaaaaa-0000-4000-8000-000000000071','aaaaaaaa-0000-4000-8000-000000000070','aaaaaaaa-0000-4000-8000-000000000050') on conflict do nothing;
insert into person_tag_groups(id,organization_id,name) values ('aaaaaaaa-0000-4000-8000-000000000080',:A,'VictimGroup') on conflict do nothing;
insert into person_tag_catalog(organization_id,tag) values (:A,'victimtag') on conflict do nothing;
insert into person_tags(organization_id,person_id,tag) values (:A,'aaaaaaaa-0000-4000-8000-000000000040','victimtag') on conflict do nothing;
insert into scheduling_preferences(id,organization_id,person_id) values ('aaaaaaaa-0000-4000-8000-000000000090',:A,'aaaaaaaa-0000-4000-8000-000000000040') on conflict do nothing;
insert into service_type_teams(service_type_id,team_id,organization_id) values ('0cf7cdb4-3770-4c6b-91b8-55ac7a10faa3','5454c528-42ea-44dc-b97a-73dbd3bd8e64',:A),('aaaaaaaa-0000-4000-8000-000000000001','5454c528-42ea-44dc-b97a-73dbd3bd8e64',:A) on conflict do nothing;
insert into team_related_visibility(team_id,related_team_id,organization_id) values ('39d2f6db-e6c9-4111-acb9-1609a3f4795f','5454c528-42ea-44dc-b97a-73dbd3bd8e64',:A) on conflict do nothing;
insert into team_tag_rules(team_id,organization_id,tag) values ('5454c528-42ea-44dc-b97a-73dbd3bd8e64',:A,'victimtag') on conflict do nothing;
insert into plan_notes(id,organization_id,plan_id,body) values ('aaaaaaaa-0000-4000-8000-0000000000a0',:A,'ac3a1282-9322-462f-a0cd-2cf32c4f2c7f','W11 note') on conflict do nothing;
insert into plan_note_teams(note_id,organization_id,team_id) values ('aaaaaaaa-0000-4000-8000-0000000000a0',:A,'5454c528-42ea-44dc-b97a-73dbd3bd8e64') on conflict do nothing;
insert into songs(id,organization_id,title) values ('aaaaaaaa-0000-4000-8000-000000000052',:A,'VictimSong2') on conflict do nothing;
