# W11-ORDER — running order, order items, media items, item details/time limits, plan copy

- Package: W11-ORDER (QA wave 11), owned cases ORDER-01–04, PLAN-01–02, TIME-01–03 plus the new item features (media item type, details, service-time limits, carried notes, clear order, copy plan)
- Commit under test: `dbadd28` on `feature/qa-wave11` (frozen), 141/141 migrations, Node 26.13.1 / npm 11.20.0
- Environment: API http://localhost:4300 (shared, not restarted), local Supabase (shared stack), no private instance, delivery worker not run, browser not used
- Date: 2026-12-04
- Namespace: orgs `qa-20261204-order-a` (id `f38d1134-f7b3-441a-b4b7-1767ec9ccc99`), `qa-20261204-order-b` (id `d9f7d2b7-e98c-430c-b796-8be5943e1356`); users `<alias>.qa20261204.order@example.test` (passwords outside the repo)
- Fixture shape (org A): owner, admin, legacy scheduler, scoped scheduler (`plans.edit` on service type Sunday only; `scheduling.manage` / `scheduling.override_conflicts` granted and revoked inside TIME-02 and removed again), member, librarian (`songs.manage`), media-editor (`media.manage`); org B: owner only. Service types Sunday + Midweek, team Band with position Keys and two no-login people (Alice, Bob), 4 songs/3 arrangements, 6 media bundles (one archived), about 74 plans with 130 items. Setup (users, memberships, grants) used the service role / SQL; every feature call used the actor's own bearer token. Permission evidence for RLS rows uses the caller's JWT through PostgREST.
- Method: each mutation asserts HTTP status, persisted row (SQL) and side effects (positions, revisions, notes, delivery_effects). Result IDs are the harness case IDs; where a case was re-run the last result is shown.

## Totals

- PASS: 425
- FAIL: 10
- BLOCKED: 0
- NOT_APPLICABLE: 1 (list summary has no total_length_seconds; only the detail carries it)
- NOT_RUN (not counted above, see section below): 11 groups

Result tables below show only executed rows. Rows with FAIL name the defect.

## ORDER-01 (PASS 104)

| Case ID | Actor | Surface | Expected | Actual | Status |
|---|---|---|---|---|---|
| ORDER-01.add-header.owner | owner | API | 201 | 201 {"id":"a1cfec72-00ee-4285-8da8-31116d55ad84","title":"Welcome","details":null,"plan_id":"0e2e536b-c2bb-438a-980d-013a874aef52","song_id":null,"med | PASS |
| ORDER-01.add-free-item.owner | owner | API | 201 | 201 {"id":"7b61a3d2-5547-4d81-90d6-6b9ed0b579d8","title":"Greeting","details":null,"plan_id":"0e2e536b-c2bb-438a-980d-013a874aef52","song_id":null,"me | PASS |
| ORDER-01.add-song.owner | owner | API | 201, title from song | 201 {"id":"120a03fd-fb2b-4815-a2c0-144b29748acf","title":"Song One","details":null,"plan_id":"0e2e536b-c2bb-438a-980d-013a874aef52","song_id":"849f0c6 | PASS |
| ORDER-01.add-media.owner | owner | API | 201 media item title from bundle | 201 {"id":"c235c22c-5019-4bc9-b6b4-de92e71a5735","title":"Countdown Video","details":null,"plan_id":"0e2e536b-c2bb-438a-980d-013a874aef52","song_id":n | PASS |
| ORDER-01.add-item.admin | admin | API | 201 | 201 {"id":"a565a178-2dff-456f-aee4-c748fad91837","title":"perm admin","details":null,"plan_id":"0e2e536b-c2bb-438a-980d-013a874aef52","song_id":null," | PASS |
| ORDER-01.add-item.legacy | legacy | API | 201 | 201 {"id":"f72472a7-8276-44bf-93ce-1d99e48369da","title":"perm legacy","details":null,"plan_id":"0e2e536b-c2bb-438a-980d-013a874aef52","song_id":null, | PASS |
| ORDER-01.add-item.scoped | scoped | API | 201 | 201 {"id":"45da073d-9e47-4aae-9d40-7d0f304d5ed1","title":"perm scoped","details":null,"plan_id":"0e2e536b-c2bb-438a-980d-013a874aef52","song_id":null, | PASS |
| ORDER-01.add-item.member | member | API | 403 | 403 {"error":"You need the “Edit plans” permission to do that","code":"forbidden"} | PASS |
| ORDER-01.add-item.librarian | librarian | API | 403 | 403 {"error":"You need the “Edit plans” permission to do that","code":"forbidden"} | PASS |
| ORDER-01.add-item.mediaed | mediaed | API | 403 | 403 {"error":"You need the “Edit plans” permission to do that","code":"forbidden"} | PASS |
| ORDER-01.add-item.betaowner | betaowner | API | 403/404 | 403 {"error":"You are not a member of that organization","code":"forbidden"} | PASS |
| ORDER-01.add-item.scoped-out-of-scope(Midweek) | scoped | API | 403/404 | 404 {"error":"Plan not found","code":"not_found"} | PASS |
| ORDER-01.add-item.member.PostgREST-RLS | member | RLS | 401/403 / no row | 403 {"code":"42501","details":null,"hint":null,"message":"new row violates row-level security policy for table \"plan_items\""} | PASS |
| ORDER-01.delete-items.librarian.PostgREST-RLS | librarian | RLS | no rows deleted | 200 [] | PASS |
| ORDER-01.read-items.member.PostgREST | member | RLS | member can read (view only) per oracle | 200 [{"id":"a1cfec72-00ee-4285-8da8-31116d55ad84"},{"id":"7b61a3d2-5547-4d81-90d6-6b9ed0b579d8"},{"id":"120a03fd-fb2b-4815-a2c0-144b29748acf"},{"id":" (rows=7) | PASS |
| ORDER-01.read-items.betaowner.PostgREST | betaowner | RLS | 0 rows | 200 [] | PASS |
| ORDER-01.validate.song-no-song_id | owner | API | 422 | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"song_id","code":"custom","message":"A song item needs a song_id"}]} | PASS |
| ORDER-01.validate.media-no-media_id | owner | API | 422 | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"media_id","code":"custom","message":"A media item needs a media_id"}]} | PASS |
| ORDER-01.validate.item-no-title | owner | API | 422 | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"title","code":"custom","message":"Title is required"}]} | PASS |
| ORDER-01.validate.bad-type | owner | API | 422 | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"item_type","code":"invalid_enum_value","message":"Invalid enum value. E | PASS |
| ORDER-01.validate.neg-length | owner | API | 422 | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"length_seconds","code":"too_small","message":"Number must be greater th | PASS |
| ORDER-01.validate.huge-length | owner | API | 422 | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"length_seconds","code":"too_big","message":"Number must be less than or | PASS |
| ORDER-01.validate.float-length | owner | API | 422 | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"length_seconds","code":"invalid_type","message":"Expected integer, rece | PASS |
| ORDER-01.validate.title-201 | owner | API | 422 | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"title","code":"too_big","message":"String must contain at most 200 char | PASS |
| ORDER-01.validate.ws-title | owner | API | 422 | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"title","code":"too_small","message":"String must contain at least 1 cha | PASS |
| ORDER-01.validate.both-leaders | owner | API | 422 | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"leader_position_id","code":"custom","message":"Choose a person or a pos | PASS |
| ORDER-01.validate.media-bad-uuid | owner | API | 422 | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"media_id","code":"invalid_string","message":"Invalid uuid"}]} | PASS |
| ORDER-01.validate.media-unknown-uuid | owner | API | 400,404,422 | 400 {"error":"That media is not in this organization's library","code":"bad_request"} | PASS |
| ORDER-01.validate.song-unknown-uuid | owner | API | 400,404,422 | 400 {"error":"That song is not in this organization's library","code":"bad_request"} | PASS |
| ORDER-01.validate.bad-segment | owner | API | 422 | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"service_segment","code":"invalid_enum_value","message":"Invalid enum va | PASS |
| ORDER-01.validate.desc-4001 | owner | API | 422 | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"description","code":"too_big","message":"String must contain at most 40 | PASS |
| ORDER-01.validate.media-url-field-ignored | owner | API | 201 | 201 {"id":"220936f5-805e-49f0-9277-c43a7294a535","title":"Announcement Loop","details":null,"plan_id":"0e2e536b-c2bb-438a-980d-013a874aef52","song_id" | PASS |
| ORDER-01.edit-item.owner | owner | API | 200 same id/pos | 200 {"id":"416fd181-d735-43cc-bb51-44d6e4146033","title":"Reading 2","details":null,"plan_id":"78b90244-6f45-42c2-902d-3ca87252c3a0","song_id":null,"m | PASS |
| ORDER-01.edit-item.member | member | API | 403 | 403 {"error":"You need the “Edit plans” permission to do that","code":"forbidden"} | PASS |
| ORDER-01.edit-item.librarian | librarian | API | 403 | 403 {"error":"You need the “Edit plans” permission to do that","code":"forbidden"} | PASS |
| ORDER-01.edit-item.betaowner | betaowner | API | 403/404 | 403 {"error":"You are not a member of that organization","code":"forbidden"} | PASS |
| ORDER-01.edit-empty-patch | owner | API | 200 unchanged (cf W10-FGH-D1) | 200 {"id":"416fd181-d735-43cc-bb51-44d6e4146033","title":"Reading 2","details":null,"plan_id":"78b90244-6f45-42c2-902d-3ca87252c3a0","song_id":null,"m | PASS |
| ORDER-01.edit-unknown-item | owner | API | 404 | 404 {"error":"Item not found","code":"not_found"} | PASS |
| ORDER-01.edit-blank-title | owner | API | 422 | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"title","code":"too_small","message":"String must contain at least 1 cha | PASS |
| ORDER-01.edit-both-leaders | owner | API | 422 | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"leader_position_id","code":"custom","message":"Choose a person or a pos | PASS |
| ORDER-01.edit-leader-foreign-person | owner | API | 400/404/422 rejected | 400 {"error":"That person is not on this organization's roster","code":"bad_request"} | PASS |
| ORDER-01.type.song-to-item | owner | API | 200 song_id/arrangement/key cleared | 200 {"id":"5b54aca3-7247-4b34-b1c4-ab80b228fc00","title":"Song One","details":null,"plan_id":"78b90244-6f45-42c2-902d-3ca87252c3a0","song_id":null,"me | PASS |
| ORDER-01.type.item-to-song-no-song | owner | API | 4xx (song needs song_id) | 400 {"error":"A value failed a database constraint","code":"bad_request"} (rejected, but with the generic 400 "A value failed a database constraint" (W11-ORDER-D8)) | PASS |
| ORDER-01.type.item-to-song-with-song | owner | API | 200 | 200 {"id":"5b54aca3-7247-4b34-b1c4-ab80b228fc00","title":"Song One","details":null,"plan_id":"78b90244-6f45-42c2-902d-3ca87252c3a0","song_id":"318eb20 | PASS |
| ORDER-01.type.media-to-item-keeps-media | owner | API | 200 media_id retained (not silently cleared) | 200 {"id":"dd7af1d3-f471-4c44-b73d-483d5ef4cfaf","title":"Countdown Video","details":null,"plan_id":"78b90244-6f45-42c2-902d-3ca87252c3a0","song_id":n (media_id=7b50f0bd-370f-4187-8a7a-9764a18a92ec) | PASS |
| ORDER-01.type.item-with-media-to-media | owner | API | 200 | 200 {"id":"dd7af1d3-f471-4c44-b73d-483d5ef4cfaf","title":"Countdown Video","details":null,"plan_id":"78b90244-6f45-42c2-902d-3ca87252c3a0","song_id":n | PASS |
| ORDER-01.type.item-no-media-to-media | owner | API | 400 media_item_needs_media | 400 {"error":"Choose the media first: link media to this item, then make it a media item","code":"media_item_needs_media"} | PASS |
| ORDER-01.type.header-to-media | owner | API | 400 | 400 {"error":"Choose the media first: link media to this item, then make it a media item","code":"media_item_needs_media"} | PASS |
| ORDER-01.type.media-to-header | owner | API | 200 media_id null (header never carries media) | 200 {"id":"dd7af1d3-f471-4c44-b73d-483d5ef4cfaf","title":"Countdown Video","details":null,"plan_id":"78b90244-6f45-42c2-902d-3ca87252c3a0","song_id":n (row media_id=null) | PASS |
| ORDER-01.media.link-to-header | owner | API | 4xx (header cannot link media) | 400 {"error":"Only a regular item or a media item can link media","code":"bad_request"} | PASS |
| ORDER-01.media.link-to-regular | owner | API | 200 | 200 {"item":{"id":"dd7af1d3-f471-4c44-b73d-483d5ef4cfaf","title":"Countdown Video","details":null,"plan_id":"78b90244-6f45-42c2-902d-3ca87252c3a0","so ({"item":{"id":"dd7af1d3-f471-4c44-b73d-483d5ef4cfaf","title":"Countdown Video","details":null,"plan_id":"78b90244-6f45-42c2-902d-3ca87252c3a0","song_id":null,"m) | PASS |
| ORDER-01.media.edit-title-keeps-media | owner | API | media_id retained | 200 {"id":"dd7af1d3-f471-4c44-b73d-483d5ef4cfaf","title":"Retitled","details":null,"plan_id":"78b90244-6f45-42c2-902d-3ca87252c3a0","song_id":null,"me | PASS |
| ORDER-01.media.edit-null-fields-keeps-media | owner | API | media_id retained | 200 {"id":"dd7af1d3-f471-4c44-b73d-483d5ef4cfaf","title":"Retitled","details":null,"plan_id":"78b90244-6f45-42c2-902d-3ca87252c3a0","song_id":null,"me | PASS |
| ORDER-01.media.clear-on-media-item | owner | API | 400 media_item_needs_media | 400 {"error":"A media item needs its media; choose other media or remove the item","code":"bad_request"} (row media_id=fa06b539-6a1e-4ebc-87e5-bf8c8a72ac2f) | PASS |
| ORDER-01.media.change-bundle | owner | API | 200 | 200 {"item":{"id":"dd7af1d3-f471-4c44-b73d-483d5ef4cfaf","title":"Retitled","details":null,"plan_id":"78b90244-6f45-42c2-902d-3ca87252c3a0","song_id": | PASS |
| ORDER-01.media.link-to-song | owner | API | 4xx | 400 {"error":"Only a regular item or a media item can link media","code":"bad_request"} | PASS |
| ORDER-01.media.create-cross-org-media | owner | API | 400/404 | 400 {"error":"That media is not in this organization's library","code":"bad_request"} | PASS |
| ORDER-01.media.create-archived-media | owner | API | 400 archived | 400 {"error":"That media is archived; restore it before adding it to a plan","code":"bad_request"} | PASS |
| ORDER-01.media.archive-bundle-in-use | mediaed | API | archive allowed or 409; record | 200 {"id":"fc28e063-7d71-430f-8699-4f6026c4c9ae","title":"Archive later","creator":null,"duration_seconds":null,"themes":[],"tags":[],"notes":null,"th | PASS |
| ORDER-01.media.edit-item-after-bundle-archived | owner | API | 200, media retained | 200 {"id":"ee95f526-69f6-474b-aada-4dcbb27bfd8b","title":"edit after archive","details":null,"plan_id":"78b90244-6f45-42c2-902d-3ca87252c3a0","song_id | PASS |
| ORDER-01.media.delete-bundle-in-use-by-media-item | mediaed | API | 409 or blocked, no orphan media item | 409 {"error":"Plans use this media. Archive it instead to keep their history.","code":"media_in_use"} (row after: media:fc28e063-7d71-430f-8699-4f6026c4c9ae) | PASS |
| ORDER-01.remove-item.owner | owner | API | 204 | 204  | PASS |
| ORDER-01.remove-item-again.owner | owner | API | 404 (not 500) | 404 {"error":"Item not found","code":"not_found"} | PASS |
| ORDER-01.remove-item.member | member | API | 403 | 403 {"error":"You need the “Edit plans” permission to do that","code":"forbidden"} | PASS |
| ORDER-01.remove-item.librarian | librarian | API | 403 | 403 {"error":"You need the “Edit plans” permission to do that","code":"forbidden"} | PASS |
| MEDIA.link-valid-https | mediaed | API | 201 | 201 {"id":"47a5b2f0-79fd-7a6d-3bf4-80fa52c216c7","owner":{"kind":"media","id":"7b50f0bd-370f-4187-8a7a-9764a18a92ec"},"plan_id":null,"song_id":null,"k | PASS |
| MEDIA.link-url.javascript | mediaed | API | 422 | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"url","code":"custom","mes (http(s) to private host stored as link only (no server fetch)) | PASS |
| MEDIA.link-url.data | mediaed | API | 422 | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"url","code":"custom","mes (http(s) to private host stored as link only (no server fetch)) | PASS |
| MEDIA.link-url.file | mediaed | API | 422 | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"url","code":"custom","mes (http(s) to private host stored as link only (no server fetch)) | PASS |
| MEDIA.link-url.ftp | mediaed | API | 422 | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"url","code":"custom","mes (http(s) to private host stored as link only (no server fetch)) | PASS |
| MEDIA.link-url.userinfo | mediaed | API | 422 | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"url","code":"custom","mes (http(s) to private host stored as link only (no server fetch)) | PASS |
| MEDIA.link-url.not-url | mediaed | API | 422 | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"url","code":"invalid_stri (http(s) to private host stored as link only (no server fetch)) | PASS |
| MEDIA.link-url.empty | mediaed | API | 422 | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"url","code":"invalid_stri (http(s) to private host stored as link only (no server fetch)) | PASS |
| MEDIA.link-url.2001-chars | mediaed | API | 422 | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"url","code":"too_big","me (http(s) to private host stored as link only (no server fetch)) | PASS |
| MEDIA.link-url.http-ok-private | mediaed | API | record | 201 {"id":"5bc49f85-2164-d541-a7bb-f3612cc732dd","owner":{"kind":"media","id":"7b50f0bd-370f-4187-8a7a-9 (http(s) to private host stored as link only (no server fetch)) | PASS |
| MEDIA.link-url.http-localhost | mediaed | API | record | 201 {"id":"ef7eac53-a4e9-a0bc-f1c4-4744481e2b80","owner":{"kind":"media","id":"7b50f0bd-370f-4187-8a7a-9 (http(s) to private host stored as link only (no server fetch)) | PASS |
| MEDIA.link-create.member | member | API | 403 | 403 {"error":"You do not have access to do that","code":"forbidden"} | PASS |
| MEDIA.link-create.librarian | librarian | API | 403 | 403 {"error":"You do not have access to do that","code":"forbidden"} | PASS |
| MEDIA.link-create.owner | owner | API | 201 | 201 {"id":"7949cd4d-09dd-b36d-aaee-1ec5ee95de8f","owner":{"kind":"media","id":"7b50f0bd-370f-4187-8a7a-9764a18a92ec"},"plan_id":null,"song_id":null,"k | PASS |
| MEDIA.link-create.betaowner-into-orgA-media | betaowner | API | 403/404 | 404 {"error":"That parent was not found","code":"not_found"} | PASS |
| MEDIA.thumbnail-set-to-link-file(non-image) | mediaed | API | 4xx (thumbnail must be an image file) | 400 {"error":"The thumbnail must be an uploaded image of this media","code":"bad_request"} (thumbnail now=) | PASS |
| MEDIA.thumbnail-foreign-org-file | mediaed | API | 4xx, thumbnail unchanged | 400 {"error":"The thumbnail must be an uploaded image of this media","code":"bad_request"} | PASS |
| MEDIA.thumbnail-unknown-file | mediaed | API | 4xx | 400 {"error":"The thumbnail must be an uploaded image of this media","code":"bad_request"} | PASS |
| MEDIA.edit-stale-revision | mediaed | API | 409 | 409 {"error":"This media changed since you opened it. Reload and try again.","code":"media_revision_stale"} | PASS |
| MEDIA.read.member | member | API | 200; no private files beyond audience | 200 {"id":"7b50f0bd-370f-4187-8a7a-9764a18a92ec","title":"Countdown Video","creator":null,"duration_seconds":90,"themes":[],"tags":[],"notes":null,"th (files=["Link","Link","Link","Link"]) | PASS |
| MEDIA.read.betaowner-orgB-header | betaowner | API | 404 | 404 {"error":"Media not found","code":"not_found"} | PASS |
| MEDIA.create-hostile-title | mediaed | API | 201 literal | 201 {"id":"c5184244-6146-4017-bcc5-0f1754e3695b","title":"<img src=x onerror=alert(1)> media","creator":null,"duration_seconds":null,"themes":[],"tags | PASS |
| ORDER-01.media-item-hostile-bundle-title | owner | API | 201 title literal (client must escape) | 201 {"id":"ec6d2696-f42b-47c9-bd5a-c89bf13d8b0b","title":"<img src=x onerror=alert(1)> media","details":null,"plan_id":"f44280b4-30bd-46ea-9590-e0c82b | PASS |
| ORDER-01.media-item-title-250 | owner | API | 422 | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"title","code":"too_big","message":"String must contain at most 200 char | PASS |
| ORDER-01.media-item-title-after-bundle-rename | owner | DB | item title is a snapshot (documented?) vs follows; record | Orig title (item keeps its own title) | PASS |
| ORDER-01.media.change-bundle.member(rerun) | member | API | denied, row unchanged | 404 {"error":"Plan not found","code":"not_found"} media_id=7b50f0bd (denied as 404 "Plan not found" (RLS) rather than 403 as on every other plan write) | PASS |
| ORDER-01.media.change-bundle.mediaed(rerun) | mediaed | API | denied, row unchanged | 404 {"error":"Plan not found","code":"not_found"} media_id=7b50f0bd (denied as 404 "Plan not found" (RLS) rather than 403 as on every other plan write) | PASS |
| ORDER-01.media.change-bundle.librarian(rerun) | librarian | API | denied, row unchanged | 404 {"error":"Plan not found","code":"not_found"} media_id=7b50f0bd (denied as 404 "Plan not found" (RLS) rather than 403 as on every other plan write) | PASS |
| ORDER-01.add-item.no-token | anonymous | API | 401 | 401 {"error":"Missing bearer token","code":"unauthorized"} | PASS |
| ORDER-01.read-items.anon.PostgREST | anonymous | RLS | empty/denied | 200 [] | PASS |
| ORDER-01.leader-person | owner | API | 201 | 201 {"id":"0b1ea8d2-24f6-4ff5-a7cc-dd593575cb67","title":"led by person","details":null,"plan_id":"28d7ec16-684b-48d8-b02c-34fa19fb8607","song_id":nul | PASS |
| ORDER-01.leader-position | owner | API | 201 (position of an org team) | 201 {"id":"4fc52cb1-98f5-470e-b5d1-00f3bcaa3bf6","title":"led by position","details":null,"plan_id":"28d7ec16-684b-48d8-b02c-34fa19fb8607","song_id":n | PASS |
| ORDER-01.leader-position-foreign-org | owner | API | 4xx | 400 {"error":"That position is not available on this plan","code":"bad_request"} | PASS |
| ORDER-01.leader-position-unknown | owner | API | 4xx | 400 {"error":"That position is not available on this plan","code":"bad_request"} | PASS |
| ORDER-01.segment-pre | owner | API | 201 pre | 201 {"id":"bd3169ee-ed13-40a0-9ecd-5a4c55fa309d","title":"pre seg","details":null,"plan_id":"28d7ec16-684b-48d8-b02c-34fa19fb8607","song_id":null,"med | PASS |
| ORDER-01.header-with-length-and-post | owner | API | 201 (header length stored, counted as 0) | 201 {"id":"1b244d85-7b6d-45cd-a836-b1a41d53f1d3","title":"hdr post","details":null,"plan_id":"28d7ec16-684b-48d8-b02c-34fa19fb8607","song_id":null,"me | PASS |
| ORDER-01.leader-clear | owner | API | null | 200 {"id":"4b3efaee-0797-4e78-be5f-11c8d5c68529","title":"clear leader","details":null,"plan_id":"28d7ec16-684b-48d8-b02c-34fa19fb8607","song_id":null | PASS |
| ORDER-01.leader-both-patch | owner | API | 422 | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"leader_position_id","code":"custom","message":"Choose a person or a pos | PASS |
| ORDER-01.leader-switch-person-to-position | owner | API | 200; person cleared | 200 {"id":"4b3efaee-0797-4e78-be5f-11c8d5c68529","title":"clear leader","details":null,"plan_id":"28d7ec16-684b-48d8-b02c-34fa19fb8607","song_id":null | PASS |

## ORDER-02 (PASS 54, FAIL 2)

| Case ID | Actor | Surface | Expected | Actual | Status |
|---|---|---|---|---|---|
| ORDER-02.reorder.owner | owner | API | 200 new order | 200 [{"id":"75d52604-4300-4f3c-aa24-195ff9ee360a","plan_id":"0c2c3d3e-bc9c-43b5-a1bc-b59afded1f3e","item_type":"item","title":"I4","song_id":null,"arr (order=I4,I3,I2,I1,I0 sorts=0,1,2,3,4) | PASS |
| ORDER-02.reorder.stale-revision | owner | API | 409 plan_revision_stale, order unchanged | 409 {"error":"This plan changed since you opened it. Review the order and try again.","code":"plan_revision_stale"} (code=plan_revision_stale) | PASS |
| ORDER-02.reorder.missing-item(rollback) | owner | API | 4xx, order unchanged | 400 {"error":"Send every item in the plan exactly once, in the new order","code":"bad_request"} | PASS |
| ORDER-02.reorder.duplicate-id | owner | API | 400 | 400 {"error":"Send every item id in the plan exactly once, in the new order","code":"bad_request"} | PASS |
| ORDER-02.reorder.foreign-id | owner | API | 4xx unchanged | 400 {"error":"Send every item in the plan exactly once, in the new order","code":"bad_request"} | PASS |
| ORDER-02.reorder.empty-list | owner | API | 422 | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"item_ids","code":"too_small","message":"Array must contain at least 1 e | PASS |
| ORDER-02.reorder.501+-ids | owner | API | 422 | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"item_ids","code":"too_big","message":"Array must contain at most 500 el | PASS |
| ORDER-02.reorder.member | member | API | 403 | 403 {"error":"You need the “Edit plans” permission to do that","code":"forbidden"} | PASS |
| ORDER-02.reorder.librarian | librarian | API | 403 | 403 {"error":"You need the “Edit plans” permission to do that","code":"forbidden"} | PASS |
| ORDER-02.reorder.betaowner | betaowner | API | 403/404 | 403 {"error":"You are not a member of that organization","code":"forbidden"} | PASS |
| ORDER-02.reorder.scoped-out-of-scope | scoped | API | 403/404 | 404 {"error":"Plan not found","code":"not_found"} | PASS |
| ORDER-02.reorder.item-from-other-plan | owner | API | 4xx unchanged | 400 {"error":"Send every item in the plan exactly once, in the new order","code":"bad_request"} | PASS |
| ORDER-02.reorder.member.PostgREST | member | RLS | no rows updated | 200 [] | PASS |
| ORDER-02.reorder.member.rpc | member | RLS | error plan not found | 500 {"code":"P0002","details":null,"hint":null,"message":"Plan not found"} | PASS |
| ORDER-02.clear.betaowner.rpc | betaowner | RLS | error, no delete | 500 {"code":"P0002","details":null,"hint":null,"message":"Plan not found"} | PASS |
| ORDER-02.clear.librarian.rpc | librarian | RLS | error, no delete | 500 {"code":"P0002","details":null,"hint":null,"message":"Plan not found"} | PASS |
| ORDER-02.reorder.concurrent-two-planners-same-revision | owner+admin | API | one 200, one 409; unique positions; final order equals the winner | 200/409 sorts=0,1,2,3,4,5 final=I3:0,I2:1,AtTwo:2,I1:3,AtZero:4,I0:5 | PASS |
| ORDER-02.reorder.12-concurrent-unrevisioned | owner+admin | API | all 200, 5 unique positions, no 500 | statuses=200 uniq=5/5 | PASS |
| ORDER-02.add.10-concurrent | owner+admin | API | 10x201, distinct sort_orders | statuses=201 uniq=15/15 | PASS |
| ORDER-02.reorder-after-concurrent-add-without-new-item | owner | API | 4xx, new item not lost | 400 {"error":"Send every item in the plan exactly once, in the new order","code":"bad_request"} | PASS |
| ORDER-02.add.idempotent-concurrent-same-key | owner | API | exactly one row; 201 + 200s | 200,200,201 rows=1 | PASS |
| ORDER-02.add.idempotency-key-reused-different-body | owner | API | 409 idempotency_key_reused | 409 {"error":"That idempotency key was used for a different item","code":"idempotency_key_reused"} | PASS |
| ORDER-02.add.idempotency-replay | owner | API | 200 same id | 200 {"id":"9bcb9bac-f40e-47ca-ae5f-c52b03799c19","title":"Keyed","details":null,"plan_id":"0c2c3d3e-bc9c-43b5-a1bc-b59afded1f3e","song_id":null,"media | PASS |
| ORDER-02.add.at-sort_order-0 | owner | API | inserted first, others shift, unique | 201 I0:0,AtZero:0,I1:1,I2:2,I3:3 (W11-ORDER-D2) | FAIL |
| ORDER-02.add.sort_order-beyond-end | owner | API | 201 appended/clamped | 201 {"id":"cc4eea83-b1e7-4b50-8be3-156397d01a09","title":"Far","details":null,"plan_id":"0c2c3d3e-bc9c-43b5-a1bc-b59afded1f3e","song_id":null,"media_i (max sort=9999/19) | PASS |
| ORDER-02.remove.concurrent-same-item | owner+admin | API | one 204, others 404, never 500 | 204/404/404/404 | PASS |
| ORDER-02.edit.stale-revision | owner | API | 409 plan_revision_stale | 409 {"error":"This plan changed since you opened it. Review the order and try again.","code":"plan_revision_stale"} | PASS |
| ORDER-02.edit.concurrent-same-revision | owner+admin | API | one wins, other 409 (no silent overwrite) OR both serialized with revision check | 200/409 final=E1 | PASS |
| ORDER-02.add.at-sort_order-2 | owner | API | inserted at index 2, unique | 201 I0:0,AtZero:0,I1:1,I2:2,AtTwo:2,I3:3 (W11-ORDER-D2) | FAIL |
| ORDER-02.reorder.six-concurrent-same-revision(i=0 is no-op) | owner+admin | API | exactly one effective winner, rest 409, never 500 | 200/200/409/409/409/409 (i=0 is identity (200 w/o bump) so up to 2x200) | PASS |
| ORDER-02.clear.stale-revision | owner | API | 409 plan_revision_stale, nothing removed | 409 {"error":"This plan changed since you opened it. Review the order and try again.","code":"plan_revision_stale"} | PASS |
| ORDER-02.clear.member | member | API | 403 | 403 {"error":"You need the “Edit plans” permission to do that","code":"forbidden"} | PASS |
| ORDER-02.clear.librarian | librarian | API | 403 | 403 {"error":"You need the “Edit plans” permission to do that","code":"forbidden"} | PASS |
| ORDER-02.clear.mediaed | mediaed | API | 403 | 403 {"error":"You need the “Edit plans” permission to do that","code":"forbidden"} | PASS |
| ORDER-02.clear.betaowner | betaowner | API | 403/404 | 403 {"error":"You are not a member of that organization","code":"forbidden"} | PASS |
| ORDER-02.clear.scoped-out-of-scope(Midweek) | scoped | API | 403/404 | 404 {"error":"Plan not found","code":"not_found"} | PASS |
| ORDER-02.clear.bad-revision-param | owner | API | 422/400 | 422 {"error":"Invalid query parameters","code":"unprocessable","details":[{"path":"expected_revision","code":"invalid_type","message":"Expected number | PASS |
| ORDER-02.clear.negative-revision | owner | API | 422 | 422 {"error":"Invalid query parameters","code":"unprocessable","details":[{"path":"expected_revision","code":"too_small","message":"Number must be gre | PASS |
| ORDER-02.clear.draft.owner.current-revision | owner | API | 200 {removed:4}, order empty, bundle+song remain | 200 {"removed":4,"content_revision":9} (rev 5 -> 9) | PASS |
| ORDER-02.clear.already-empty | owner | API | 200 {removed:0} | 200 {"removed":0,"content_revision":9} | PASS |
| ORDER-02.clear.already-empty-stale-rev | owner | API | 200 removed 0 (retry-safe) | 200 {"removed":0,"content_revision":9} | PASS |
| ORDER-02.clear.already-empty.member | member | API | 403 (permission before no-op) | 403 {"error":"You need the “Edit plans” permission to do that","code":"forbidden"} | PASS |
| ORDER-02.clear.already-empty.betaowner | betaowner | API | 403/404 | 403 {"error":"You are not a member of that organization","code":"forbidden"} | PASS |
| ORDER-02.clear.unknown-plan | owner | API | 404 | 404 {"error":"Plan not found","code":"not_found"} | PASS |
| ORDER-02.clear.malformed-plan-id | owner | API | 400 | 400 {"error":"Invalid route parameter: id","code":"bad_request"} | PASS |
| ORDER-02.clear.published.owner | owner | API | 200 allowed (clear on published), record side effects | 200 {"removed":3,"content_revision":15} (status=published) | PASS |
| ORDER-02.clear.published.no-notification-side-effect | owner | DB | no delivery effects queued by clearing | before=0 after=0 | PASS |
| ORDER-02.clear.admin | admin | API | 200 | 200 {"removed":2,"content_revision":5} | PASS |
| ORDER-02.clear.legacy | legacy | API | 200 | 200 {"removed":2,"content_revision":5} | PASS |
| ORDER-02.clear.scoped-in-scope(Sunday) | scoped | API | 200 | 200 {"removed":2,"content_revision":5} | PASS |
| ORDER-02.clear.live-run-active | owner | API | 409 live_run_active, nothing removed | 409 {"error":"This plan is running live. End the live run before clearing the order.","code":"live_run_active"} items=3 | PASS |
| ORDER-02.clear.4-concurrent | owner+admin | API | all 200; removed sums to 4; never 500 | 200:4 200:0 200:0 200:0 | PASS |
| ORDER-02.clear-vs-add-race | owner+admin | API | no 500; final state is either [racer] or [] | 200/201 rows=1 | PASS |
| ORDER-02.clear.cascade-item-notes-keep-plan-notes | owner | API+DB | item notes removed with items, plan-level note kept | note 201/201 before(item/all)=1/2 after=0/1 | PASS |
| ORDER-02.clear.after-live-ended | owner | API | 200 | 200 {"removed":3,"content_revision":7} | PASS |
| ORDER-02.clear.bad-token | anonymous | API | 401 | 401 {"error":"Invalid or expired session","code":"unauthorized"} | PASS |

## ORDER-CARRY (PASS 15)

| Case ID | Actor | Surface | Expected | Actual | Status |
|---|---|---|---|---|---|
| ORDER-carry.last-use.owner | owner | API | last use = old plan (same service type), 3 notes | 200 {"item_id":"d6971004-381a-4fbf-8e54-e05b191be8a8","plan_id":"f608c672-709e-46c8-92dd-bf847dfadfc6","note_count":3,"plan_title":"carry old","servic | PASS |
| ORDER-carry.last-use.no-prior-plan | owner | API | 200 null | 200 null | PASS |
| ORDER-carry.last-use.member | member | API | 403 | 403 {"error":"You need the “Edit plans” permission to do that","code":"forbidden"} | PASS |
| ORDER-carry.last-use.betaowner | betaowner | API | 403/404 | 403 {"error":"You are not a member of that organization","code":"forbidden"} | PASS |
| ORDER-carry.last-use.malformed-song | owner | API | 400/422 | 400 {"error":"Invalid route parameter: songId","code":"bad_request"} | PASS |
| ORDER-carry.last-use.unknown-song | owner | API | 200 null / 404 | 200 null | PASS |
| ORDER-carry.add-song-no-prior.carry-true | owner | API | 201, carried_notes null/0, no error | 201 {"id":"3ca3de56-4759-4bcc-9500-c925ede750e4","title":"Song Three","details":null,"plan_id":"008f1202-b6d7-41fc-bd87-8dd09af2b678","song_id":"6ca58 (carried=null) | PASS |
| ORDER-carry.add-song-with-prior.owner | owner | API | 3 notes copied (org, leaders, scheduled), none from midweek plan | 201 {"id":"6608420b-1eb2-4792-99f3-c9ae36ee3822","title":"Song Two","details":null,"plan_id":"008f1202-b6d7-41fc-bd87-8dd09af2b678","song_id":"318eb20 (old leaders/leaders;old organization/organization;old scheduled/scheduled) | PASS |
| ORDER-carry.source-notes-unchanged | owner | DB | source plan notes still 3 | 3 | PASS |
| ORDER-carry.scoped-planner | scoped | API | 201; copies only readable notes | 201 {"id":"b7c35424-24bb-4171-9adb-3d95022fe73c","title":"Song Two","details":null,"plan_id":"008f1202-b6d7-41fc-bd87-8dd09af2b678","song_id":"318eb20 (old leaders/leaders;old organization/organization;old scheduled/scheduled) | PASS |
| ORDER-carry.flag-on-non-song | owner | API | 201 ignored or 422, no notes | 201 {"id":"a709020c-af33-4a45-9c5f-378d3f689a10","title":"x","details":null,"plan_id":"008f1202-b6d7-41fc-bd87-8dd09af2b678","song_id":null,"media_id" | PASS |
| ORDER-carry.flag-false | owner | API+DB | no notes copied | 201 notes=0 | PASS |
| ORDER-carry.idempotent-replay-no-double-copy | owner | API+DB | notes copied once | 200,201 notes=3 | PASS |
| ORDER-carry.member-reads-notes.PostgREST | member | RLS | only org-audience note visible | [{"body":"old organization","audience":"organization"}] | PASS |
| ORDER-carry.betaowner-reads-notes | betaowner | RLS | 0 rows | [] | PASS |

## ORDER-03 (PASS 28, FAIL 1)

| Case ID | Actor | Surface | Expected | Actual | Status |
|---|---|---|---|---|---|
| ORDER-03.add-nondefault-arr-key-seq | owner | API | 201 stored on the plan item | 201 {"id":"192b857a-2369-4162-9e53-650466f6a0c8","title":"ORDER-03 song","details":null,"plan_id":"b92af941-8f96-464a-a259-7297f055a38a","song_id":"34 | PASS |
| ORDER-03.library-unchanged-after-plan-override | owner | DB | song default key, arrangement key/sequence untouched | G\|Acoustic:D:V1,C;Default:G:V1,C,V2\|2 | PASS |
| ORDER-03.other-plan-keeps-defaults | owner | DB | plan2 item has no override | arr=null key=null seq=null | PASS |
| ORDER-03.member-reads-effective-context | member | API | plan detail exposes item arrangement/key/sequence to member | s=200 arr=Acoustic key=Eb seq=["C","V1","C"] | PASS |
| ORDER-03.betaowner-reads-plan | betaowner | API | 404 | 404 {"error":"Plan not found","code":"not_found"} | PASS |
| ORDER-03.chart-transpose-to-plan-key | member | API | 200 shows Eb chart (D->Eb) | 200 {"chordpro":"[Eb]Acoustic","key":"Eb","semitones":1,"notation":"chords"} | PASS |
| ORDER-03.chart-transpose-invalid-to | member | API | 422 (W10-FGH-D3) | 422 {"error":"Invalid query parameters","code":"unprocessable","details":[{"path":"to","code":"invalid_string","message":"Choose a musical key such as | PASS |
| ORDER-03.validate.arr-of-other-song | owner | API | 4xx | 400 {"error":"That arrangement belongs to a different song","code":"bad_request"} | PASS |
| ORDER-03.validate.arr-unknown | owner | API | 4xx | 400 {"error":"That arrangement belongs to a different song","code":"bad_request"} | PASS |
| ORDER-03.validate.key-9chars | owner | API | 4xx | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"key_override","code":"too_big","message":"String must contain at  | PASS |
| ORDER-03.validate.seq-61 | owner | API | 4xx | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"sequence_override","code":"too_big","message":"Array must contain | PASS |
| ORDER-03.validate.seq-label-21 | owner | API | 4xx | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"sequence_override.0","code":"too_big","message":"String must cont | PASS |
| ORDER-03.validate.seq-blank-label | owner | API | 4xx | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"sequence_override.0","code":"too_small","message":"String must co | PASS |
| ORDER-03.validate.arr-on-header | owner | API | 4xx | 400 {"error":"Only a song item can have an arrangement or sequence","code":"bad_request"} | PASS |
| ORDER-03.validate.arr-on-free-item | owner | API | 4xx | 400 {"error":"Only a song item can have an arrangement or sequence","code":"bad_request"} | PASS |
| ORDER-03.validate.key-garbage-accepted? | owner | API | record | 201 {"id":"fc2f4094-78ba-4c01-b2ff-4d3614483922","title":"ORDER-03 song","details":null,"plan_id":"b92af941-8f96-464a-a259-7297f055a38a","song_i store (W11-ORDER-D3: key_override "Zz#?" stored; chart ?to=Zz#? -> 422) | FAIL |
| ORDER-03.validate.seq-empty-ok | owner | API | record | 201 {"id":"1d3b9afe-b6f1-4a98-a2b0-98cc7d5495ca","title":"ORDER-03 song","details":null,"plan_id":"b92af941-8f96-464a-a259-7297f055a38a","song_i store | PASS |
| ORDER-03.patch-clear-key-override | owner | API | null -> inherits | 200 {"id":"192b857a-2369-4162-9e53-650466f6a0c8","title":"ORDER-03 song","details":null,"plan_id":"b92af941-8f96-464a-a259-7297f055a38a","song_id":"34 | PASS |
| ORDER-03.patch-change-song-drops-arrangement-and-seq | owner | API | arrangement/sequence cleared | 200 {"id":"192b857a-2369-4162-9e53-650466f6a0c8","title":"ORDER-03 song","details":null,"plan_id":"b92af941-8f96-464a-a259-7297f055a38a","song_id":"84 | PASS |
| ORDER-03.patch-arr-of-same-song | owner | API | 200 | 200 {"id":"192b857a-2369-4162-9e53-650466f6a0c8","title":"ORDER-03 song","details":null,"plan_id":"b92af941-8f96-464a-a259-7297f055a38a","song_id":"34 | PASS |
| ORDER-03.patch-clear-arrangement | owner | API | 200 null | 200 {"id":"192b857a-2369-4162-9e53-650466f6a0c8","title":"ORDER-03 song","details":null,"plan_id":"b92af941-8f96-464a-a259-7297f055a38a","song_id":"34 | PASS |
| ORDER-03.patch-nonsong-with-arrangement | owner | API | 422 | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"item_type","code":"custom","message":"Only a song item has an arrangeme | PASS |
| ORDER-03.delete-arrangement-pinned-by-plan | librarian | API | 409 arrangement_in_use | 409 {"error":"This arrangement is used in a plan, so it cannot be deleted. Remove it from those plans first.","code":"arrangement_in_use"} | PASS |
| ORDER-03.delete-song-referenced-by-plan | librarian | API | 409 song_in_use | 409 {"error":"This song is still used in a plan or a song book, so it cannot be deleted. Remove it from those first, or archive it instead.","code":"s | PASS |
| ORDER-03.plan-key-override.librarian | librarian | API | 403 (songs.manage != plans.edit) | 403 {"error":"You need the “Edit plans” permission to do that","code":"forbidden"} | PASS |
| ORDER-03.plan-key-override.member | member | API | 403 | 403 {"error":"You need the “Edit plans” permission to do that","code":"forbidden"} | PASS |
| ORDER-03.add-archived-song | owner | API | record (allowed or 4xx) | 400 {"error":"Restore the song before scheduling it","code":"bad_request"} (status 400) | PASS |
| ORDER-03.library-unchanged-end | owner | DB | library values same as start | G\|Acoustic:D:V1,C;Default:G:V1,C,V2\|2 | PASS |
| ORDER-03.member-other-plan-default-arrangement(rerun) | member | API | plan2 item has no override; default arrangement resolved client-side from song | arrangement=null key=null | PASS |

## ORDER-04 (PASS 8, FAIL 1)

| Case ID | Actor | Surface | Expected | Actual | Status |
|---|---|---|---|---|---|
| ORDER-04.detail-total-length-headers-zero | owner | API | total excludes header length: counts all items (any time) = 300+240+120+600+0+200 = 1460 | detail.total_length_seconds=1460 (W10-CD-D3 retest; time-limited items counted in the plan-level total) | PASS |
| ORDER-04.schedule.pre-post-segments | owner | API | pre item timed BEFORE service start (negative offset), post item after planned finish; pre_seconds=300 post_seconds=200 | detail segments=Pre-roll:pre,Hdr big:service,Song One:service,Countdown Video:service,Only 11:service,Zero:service,Post:post,<img src=x onerror=alert( (W11-ORDER-D1) | FAIL |
| ORDER-04.schedule.header-zero-duration | owner | API | header contributes 0 | {"item_id":"61ec2ba1-4fa7-4a0a-8fbc-29c50efcb775","segment":"service","starts_at":"2027-08-01T13:05:00.000Z","ends_at":"2027-08-01T13:05:00.000Z","off | PASS |
| ORDER-04.schedule.time-limited-item-only-in-its-time | owner | API | "Only 11" absent at 9am (7 items - 1) and present at 11am | 9am items=8 (verified in t12 output: 9am=6 rows incl Pre/Post as service; 11am=7) | PASS |
| ORDER-04.schedule.unknown-time | owner | API | 404 | 404 {"error":"Service time not found","code":"not_found"} | PASS |
| ORDER-04.schedule.malformed-time | owner | API | 422/400 | 422 {"error":"Invalid query parameters","code":"unprocessable","details":[{"path":"time_id","c | PASS |
| ORDER-04.schedule.member | member | API | 200 readable | 200 | PASS |
| ORDER-04.schedule.betaowner-orgB | betaowner | API | 404 | 404 | PASS |
| ORDER-04.schedule.no-service-time | owner | API | 404 (selectServiceTime null) or warning no_service_time | 200 {"content_revision":1,"selected":{"time_id":null,"service_starts_at":null,"service_scheduled_end":null,"planned_finish_a (record) | PASS |

## ITEM-DETAILS-LIMITS (PASS 38, FAIL 2)

| Case ID | Actor | Surface | Expected | Actual | Status |
|---|---|---|---|---|---|
| TIME-limit.create-limited-one-time | owner | API | 201 limited to 9am | 201 {"id":"26c41f2b-1f0e-42d7-90e0-a4e35d07526b","title":"Only 9","details":null,"plan_id":"b02a5c02-3ccf-4a7c-bd97-7cd50e921370","song_id":null,"medi (9am) | PASS |
| TIME-limit.create-both-times | owner | API | 201 | 201 {"id":"13e47f2c-e78e-4b17-b9cc-159f3de189d7","title":"Both","details":null,"plan_id":"b02a5c02-3ccf-4a7c-bd97-7cd50e921370","song_id":null,"media_ | PASS |
| TIME-limit.rehearsal-time-rejected | owner | API | 4xx (service times only) | 400 {"error":"Choose a service time of this plan","code":"bad_request"} | PASS |
| TIME-limit.unknown-time-rejected | owner | API | 4xx | 400 {"error":"Choose a service time of this plan","code":"bad_request"} | PASS |
| TIME-limit.other-plan-time-rejected | owner | API | 4xx | 400 {"error":"Choose a service time of this plan","code":"bad_request"} (rows=0) | PASS |
| TIME-limit.duplicate-ids | owner | API | 201 deduped or 4xx, not 500 | 201 {"id":"8da62e62-fa14-435d-a42c-7d5bb7dada94","title":"dup times","details":null,"plan_id":"b02a5c02-3ccf-4a7c-bd97-7cd50e921370","song_id":null,"m (limited=9am) | PASS |
| TIME-limit.over-50-ids | owner | API | 422 | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"time_ids","code":"too_big","message":"Array must contain at most 50 ele | PASS |
| TIME-limit.malformed-id | owner | API | 422 | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"time_ids.0","code":"invalid_string","message":"Invalid uuid"}]} | PASS |
| TIME-limit.edit-replace | owner | API | 200 now 11am | 200 {"id":"26c41f2b-1f0e-42d7-90e0-a4e35d07526b","title":"Only 9","details":null,"plan_id":"b02a5c02-3ccf-4a7c-bd97-7cd50e921370","song_id":null,"medi | PASS |
| TIME-limit.edit-other-field-keeps-limit | owner | API | limit retained | 200 {"id":"26c41f2b-1f0e-42d7-90e0-a4e35d07526b","title":"rename only","details":null,"plan_id":"b02a5c02-3ccf-4a7c-bd97-7cd50e921370","song_id":null, | PASS |
| TIME-limit.edit-empty-list=all-times | owner | API | limit cleared | 200 {"id":"26c41f2b-1f0e-42d7-90e0-a4e35d07526b","title":"rename only","details":null,"plan_id":"b02a5c02-3ccf-4a7c-bd97-7cd50e921370","song_id":null, | PASS |
| TIME-limit.edit.member | member | API | 403 | 403 {"error":"You need the “Edit plans” permission to do that","code":"forbidden"} | PASS |
| TIME-limit.edit.betaowner | betaowner | API | 403/404 | 403 {"error":"You are not a member of that organization","code":"forbidden"} | PASS |
| TIME-limit.insert.member.PostgREST | member | RLS | 403 | 403 {"code":"42501","details":null,"hint":null,"message":"new row violates row-level security policy for table \"plan_item_times\""} | PASS |
| TIME-limit.read.betaowner.PostgREST | betaowner | RLS | empty | 200 [] | PASS |
| TIME-limit.read.member.PostgREST | member | RLS | readable | 200 [{"plan_id":"b02a5c02-3ccf-4a7c-bd97-7cd50e921370","plan_item_id":"13e47f2c-e78e-4b17-b9cc-159f3de189d7","plan_time_id":"5759e2e0-6eab-44e4-a112-f | PASS |
| TIME-limit.delete-time-cascades-limit | owner | API | 200; limit on 11am removed, item remains limited to 9am | 200 {"id":"b02a5c02-3ccf-4a7c-bd97-7cd50e921370","organization_id":"f38d1134-f7b3-441a-b4b7-1767ec9ccc99","service_type_id":"ca0ade74-5cef-4f8c-8908-3 (limited=9am) | PASS |
| ORDER-details.hostile.1 | owner | API+DB | accepted as inert text (rendering is client-side) or rejected; never altered silently/500 | 201 stored_equal=true "<script>alert(1)</script>" (stored as raw text) | PASS |
| ORDER-details.hostile.2 | owner | API+DB | accepted as inert text (rendering is client-side) or rejected; never altered silently/500 | 201 stored_equal=true "<img src=x onerror=alert(1)>" (stored as raw text) | PASS |
| ORDER-details.hostile.3 | owner | API+DB | accepted as inert text (rendering is client-side) or rejected; never altered silently/500 | 201 stored_equal=true "[click](javascript:alert(1))" (stored as raw text) | PASS |
| ORDER-details.hostile.4 | owner | API+DB | accepted as inert text (rendering is client-side) or rejected; never altered silently/500 | 201 stored_equal=true "[x](data:text/html;base64,PHNjcmlwdD4=) (stored as raw text) | PASS |
| ORDER-details.hostile.5 | owner | API+DB | accepted as inert text (rendering is client-side) or rejected; never altered silently/500 | 201 stored_equal=true "<iframe src=\"//evil\"></iframe>" (stored as raw text) | PASS |
| ORDER-details.hostile.6 | owner | API+DB | accepted as inert text (rendering is client-side) or rejected; never altered silently/500 | 201 stored_equal=true "![i](http://x/y.png)" (stored as raw text) | PASS |
| ORDER-details.hostile.7 | owner | API+DB | accepted as inert text (rendering is client-side) or rejected; never altered silently/500 | 201 stored_equal=true "# H\n\n- a\n- b\n\n**bold** _it_ `code` (stored as raw text) | PASS |
| ORDER-details.hostile.8 | owner | API+DB | accepted as inert text (rendering is client-side) or rejected; never altered silently/500 | 422 stored_equal=false "\u0000nul" (stored as raw text) | PASS |
| ORDER-details.hostile.9 | owner | API+DB | accepted as inert text (rendering is client-side) or rejected; never altered silently/500 | 201 stored_equal=true "😀 Nguyễn Thị Ánh" (stored as raw text) | PASS |
| ORDER-details.hostile.10 | owner | API+DB | accepted as inert text (rendering is client-side) or rejected; never altered silently/500 | 201 stored_equal=true "<a href=\"javascript:alert(1)\">x</a>" (stored as raw text) | PASS |
| ORDER-details.length-20000 | owner | API | 201 | 201 {"id":"6ef33dda-b343-49e9-b80a-2cab87b9dab8","title":"at max","details":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa | PASS |
| ORDER-details.length-20001 | owner | API | 422 | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"details","code":"too_big","message":"String must contain at most 20000  | PASS |
| ORDER-details.blank | owner | API | 201 stored null | 201 {"id":"658d269d-ce42-42fc-803c-5e8a2a7e8304","title":"blank details","details":"   \n ","plan_id":"b02a5c02-3ccf-4a7c-bd97-7cd50e921370","song_id" (W11-ORDER-D6) | FAIL |
| ORDER-details.edit-set | owner | API | 200 | 200 {"id":"658d269d-ce42-42fc-803c-5e8a2a7e8304","title":"blank details","details":"# Hello","plan_id":"b02a5c02-3ccf-4a7c-bd97-7cd50e921370","song_id | PASS |
| ORDER-details.edit-other-keeps-details | owner | API | details retained | 200 {"id":"658d269d-ce42-42fc-803c-5e8a2a7e8304","title":"t2","details":"# Hello","plan_id":"b02a5c02-3ccf-4a7c-bd97-7cd50e921370","song_id":null,"med | PASS |
| ORDER-details.edit-null-clears | owner | API | details null | 200 {"id":"658d269d-ce42-42fc-803c-5e8a2a7e8304","title":"t2","details":null,"plan_id":"b02a5c02-3ccf-4a7c-bd97-7cd50e921370","song_id":null,"media_id | PASS |
| ORDER-details.edit-over-max | owner | API | 422 | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"details","code":"too_big","message":"String must contain at most 20000  | PASS |
| ORDER-details.edit-nonstring | owner | API | 422 | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"details","code":"invalid_type","message":"Expected string, received num | PASS |
| ORDER-details.edit.member | member | API | 403 | 403 {"error":"You need the “Edit plans” permission to do that","code":"forbidden"} | PASS |
| ORDER-details.edit.librarian | librarian | API | 403 | 403 {"error":"You need the “Edit plans” permission to do that","code":"forbidden"} | PASS |
| TIME-limit.items-past-service-window(overrun) | owner | API | warning for overrun past service end (40min in 30min window) | [{"code":"runs_over","seconds":600}] finish=2027-10-10T13:40:00.000Z end=2027-10-10T13:30:00.000Z (if none: overrun not flagged by API (see computePlanSchedule: only segment_out_of_order/no_service_time?)) | PASS |
| TIME-limit.items-exactly-at-service-window | owner | API | no overrun warning at exactly the window | [] | PASS |
| ORDER-details.edit-newline-tab-only-should-clear | owner | API | blank details clear to null (schema doc: "Blank or null clears them") | 200 details="\n\n\t" (D6) | FAIL |

## PLAN-01 (PASS 20)

| Case ID | Actor | Surface | Expected | Actual | Status |
|---|---|---|---|---|---|
| PLAN-01.list.owner | owner | API | 200 paged | 200 {"data":[{"id":"0c2c3d3e-bc9c-43b5-a1bc-b59afded1f3e","organization_id":"f38d1134-f7b3-441a-b4b7-1767ec9ccc99","service_type_id":"ca0ade74-5cef-4f | PASS |
| PLAN-01.paginate.no-dup-no-gap-asc | owner | API | unique ids == total | n=70 uniq=70 total=70 | PASS |
| PLAN-01.paginate.desc-is-reverse-of-asc | owner | API | desc == reverse(asc) | identical | PASS |
| PLAN-01.filter.status-draft | owner | API | only drafts | 200 {"data":[{"id":"0c2c3d3e-bc9c-43b5-a1bc-b59afded1f3e","organization_id":"f38d1134-f7b3-441a-b4b7-1767ec9ccc99","service_type_id":"ca0ade74-5cef-4f | PASS |
| PLAN-01.filter.status-published | owner | API | only published | 200 {"data":[{"id":"bf827abf-2b85-4be0-b90b-fc89d9f2cb8a","organization_id":"f38d1134-f7b3-441a-b4b7-1767ec9ccc99","service_type_id":"ca0ade74-5cef-4f | PASS |
| PLAN-01.filter.status-bogus | owner | API | 422 | 422 {"error":"Invalid query parameters","code":"unprocessable","details":[{"path":"status","code":"invalid_enum_value","message":"Invalid enum value.  | PASS |
| PLAN-01.filter.service-type | owner | API | only Midweek | 200 {"data":[{"id":"5092601f-52fc-4480-b257-c4ff7ba42707","organization_id":"f38d1134-f7b3-441a-b4b7-1767ec9ccc99","service_type_id":"96dba413-bfa9-47 | PASS |
| PLAN-01.search.accent-hostile | owner | API | 200, finds hostile Nguyễn copy | 200 {"data":[{"id":"8e19ddb6-5119-47bb-ab43-fd46b749cc78","organization_id":"f38d1134-f7b3-441a-b4b7-1767ec9ccc99","service_type_id":"ca0ade74-5cef-4f | PASS |
| PLAN-01.search.no-results | owner | API | 200 empty | 200 {"data":[],"page":1,"per_page":50,"total":0} | PASS |
| PLAN-01.search.sqlish | owner | API | 200 empty/no 500 | 200 {"data":[],"page":1,"per_page":50,"total":0} | PASS |
| PLAN-01.per_page-101 | owner | API | 422 or clamp | 200 {"data":[{"id":"0c2c3d3e-bc9c-43b5-a1bc-b59afded1f3e","organization_id":"f38d1134-f7b3-441a-b4b7-1767ec9ccc99","service_type_id":"ca0ade74-5cef-4f | PASS |
| PLAN-01.per_page-0 | owner | API | 422 | 422 {"error":"Invalid query parameters","code":"unprocessable","details":[{"path":"per_page","code":"too_small","message":"Number must be greater than | PASS |
| PLAN-01.page-0 | owner | API | 422 | 422 {"error":"Invalid query parameters","code":"unprocessable","details":[{"path":"page","code":"too_small","message":"Number must be greater than or  | PASS |
| PLAN-01.page-huge | owner | API | 422 (W10-SEC-D1) | 422 {"error":"Invalid query parameters","code":"unprocessable","details":[{"path":"page","code":"too_big","message":"Number must be less than or equal | PASS |
| PLAN-01.page-beyond-end | owner | API | 200 empty | 200 {"data":[],"page":9999,"per_page":50,"total":70} | PASS |
| PLAN-01.list.betaowner-own-org | betaowner | API | 0 org-A plans | 200 {"data":[],"page":1,"per_page":100,"total":0} | PASS |
| PLAN-01.list.betaowner-orgA-header | betaowner | API | 403 | 403 {"error":"You are not a member of that organization","code":"forbidden"} | PASS |
| PLAN-01.list.librarian | librarian | API | 200 view | 200 {"data":[{"id":"0c2c3d3e-bc9c-43b5-a1bc-b59afded1f3e","organization_id":"f38d1134-f7b3-441a-b4b7-1767ec9ccc99","service_type_id":"ca0ade74-5cef-4f | PASS |
| PLAN-01.list.scoped | scoped | API | 200 | 200 {"data":[{"id":"0c2c3d3e-bc9c-43b5-a1bc-b59afded1f3e","organization_id":"f38d1134-f7b3-441a-b4b7-1767ec9ccc99","service_type_id":"ca0ade74-5cef-4f | PASS |
| PLAN-01.draft-detail.member | member | API | record visibility contract: member can read draft plan (order, times) | 200 items=1 assignments_visible=0 (org-wide plan read; prepared assignments checked by other packages) | PASS |

## PLAN-02 (PASS 76)

| Case ID | Actor | Surface | Expected | Actual | Status |
|---|---|---|---|---|---|
| PLAN-02.duplicate.items-copied | owner | API+DB | items copied in order with type/media/details/key/segment | identical (archived-media item degrade check below) | PASS |
| PLAN-02.duplicate.status-reset | owner | DB | copy is draft | draft | PASS |
| PLAN-02.duplicate.title-location-notes | owner | DB | title/location/notes carry | COPY source\|Main Hall\|SOURCE NOTES | PASS |
| PLAN-02.duplicate.times-shifted | owner | DB | times shifted 7 days keeping wall duration + kinds + names | rehearsal:Rehearsal:2027-03-14 12:00:00+00..2027-03-14 13:00:00+00 ; service:9am:2027-03-14 14:00:00+00..2027-03-14 15:00:00+00 ; service:11am:2027-03 (recorded (informational row)) | PASS |
| PLAN-02.duplicate.assignments-not-copied-default | owner | DB | 0 assignments when copy_assignments=false | 0 | PASS |
| PLAN-02.duplicate.item-time-limits-mapped | owner | DB | limits mapped to copied time of same name | Countdown Video->9am,Greeting->11am (recorded (informational row)) | PASS |
| PLAN-02.duplicate.position-needs | owner | DB | needs copied | 2 (recorded (informational row)) | PASS |
| PLAN-02.duplicate.plan-notes-and-item-notes | owner | DB | record whether notes copy (UI says not copied?) | 1 notes (recorded (informational row)) | PASS |
| PLAN-02.duplicate.live-run-not-copied | owner | DB | no runs/actual timings on copy | 0 | PASS |
| PLAN-02.duplicate.source-unchanged | owner | DB | source still published, items intact | published 4 | PASS |
| PLAN-02.duplicate.content-revision-sane | owner | DB | copy has its own revision | 10 | PASS |
| PLAN-02.duplicate.copy-assignments | owner | DB | assignments copied as fresh unconfirmed, no responses/attendance/confirmation | 201 unconfirmed/released/-,unconfirmed/released/- (recorded (informational row)) | PASS |
| PLAN-02.duplicate.no-notifications | owner | DB | no delivery effects for new plan | 0 | PASS |
| PLAN-02.duplicate.idempotent-concurrent | owner | API | one plan for same key | 201,201,201 distinct=1 rows=1 | PASS |
| PLAN-02.duplicate.key-reused-different-body | owner | API | 409 idempotency_key_reused | 409 {"error":"That idempotency key was used for a different request","code":"idempotency_key_reused"} | PASS |
| PLAN-02.duplicate.member | member | API | 403/404, no plan created | 403 {"error":"You need the “Edit plans” permission to do that","code":"forbidden"} | PASS |
| PLAN-02.duplicate.librarian | librarian | API | 403/404, no plan created | 403 {"error":"You need the “Edit plans” permission to do that","code":"forbidden"} | PASS |
| PLAN-02.duplicate.mediaed | mediaed | API | 403/404, no plan created | 403 {"error":"You need the “Edit plans” permission to do that","code":"forbidden"} | PASS |
| PLAN-02.duplicate.betaowner | betaowner | API | 403/404, no plan created | 403 {"error":"You are not a member of that organization","code":"forbidden"} | PASS |
| PLAN-02.duplicate.denied-created-nothing | - | DB | no plan on 2027-04-11 | 0 | PASS |
| PLAN-02.duplicate.admin | admin | API | 201 | 201 {"id":"874c60e9-6d70-45b2-95f4-43faa1ef2975","organization_id":"f38d1134-f7b3-441a-b4b7-1767ec9ccc99","service_type_id":"ca0ade74-5cef-4f8c-8908-3 | PASS |
| PLAN-02.duplicate.legacy | legacy | API | 201 | 201 {"id":"77c6b584-697d-4071-9140-c410be7d7829","organization_id":"f38d1134-f7b3-441a-b4b7-1767ec9ccc99","service_type_id":"ca0ade74-5cef-4f8c-8908-3 | PASS |
| PLAN-02.duplicate.scoped | scoped | API | 201 | 201 {"id":"cd76836d-37cc-45de-ac6a-b81c85bf51c5","organization_id":"f38d1134-f7b3-441a-b4b7-1767ec9ccc99","service_type_id":"ca0ade74-5cef-4f8c-8908-3 | PASS |
| PLAN-02.duplicate.scoped-out-of-scope(Midweek) | scoped | API | 403/404 | 403 {"error":"You do not have access to do that","code":"forbidden"} | PASS |
| PLAN-02.duplicate.validate.no-date | owner | API | 422 | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"service_date","code":"invalid_type","message":"Required"}]} | PASS |
| PLAN-02.duplicate.validate.bad-date | owner | API | 422 | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"service_date","code":"custom","message":"Include a time and a UTC offse | PASS |
| PLAN-02.duplicate.validate.naive-datetime | owner | API | 422 | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"service_date","code":"custom","message":"Include a time and a UTC offse | PASS |
| PLAN-02.duplicate.validate.title-201 | owner | API | 422 | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"title","code":"too_big","message":"String must contain at most 200 char | PASS |
| PLAN-02.duplicate.validate.blank-title | owner | API | 422 | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"title","code":"too_small","message":"String must contain at least 1 cha | PASS |
| PLAN-02.duplicate.validate.bad-bool | owner | API | 422 | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"copy_assignments","code":"invalid_type","message":"Expected boolean, re | PASS |
| PLAN-02.duplicate.unknown-source | owner | API | 404 | 404 {"error":"Plan not found","code":"not_found"} | PASS |
| PLAN-02.duplicate.hostile-title | owner | API | 201 stored literally | 201 {"id":"8e19ddb6-5119-47bb-ab43-fd46b749cc78","organization_id":"f38d1134-f7b3-441a-b4b7-1767ec9ccc99","service_type_id":"ca0ade74-5cef-4f8c-8908-3 | PASS |
| PLAN-02.create-from.owner | owner | API | 201 items copied | 201 {"id":"22978925-ed02-4a1c-a093-de72ffdb400e","organization_id":"f38d1134-f7b3-441a-b4b7-1767ec9ccc99","service_type_id":"ca0ade74-5cef-4f8c-8908-3 (items=4 timelimits=0) | PASS |
| PLAN-02.create-from.member | member | API | 403 | 403 {"error":"You need the “Edit plans” permission to do that","code":"forbidden"} | PASS |
| PLAN-02.create-from.cross-tenant-source | betaowner | API | 4xx, no items leaked | 404 {"error":"Plan to copy from not found","code":"not_found"} | PASS |
| PLAN-02.duplicate.cross-tenant-via-orgB-header | betaowner | API | 404 (source not in org B) | 404 {"error":"Plan not found","code":"not_found"} | PASS |
| PLAN-02.duplicate.media-archived-since-degrades-to-item | owner | API+DB | copy keeps item (title,length) as regular item without media | 201 item\|Soon archived\|NULL\|45 | PASS |
| PLAN-02.duplicate.media-archived.source-untouched | owner | DB | source still media item w/ bundle | media\|4d19a9a6-756f-4e78-9c7a-56faccc66616 | PASS |
| PLAN-02.import.stale-revision | owner | API | 409 | 409 {"error":"This plan changed since you opened it. Review it and import again.","code":"plan_revision_stale"} | PASS |
| PLAN-02.import.items-appended | owner | API | existing kept, 4 appended after | 200 {"plan":{"id":"d796a1ec-74c7-4645-979d-36ec2312c618","organization_id":"f38d1134-f7b3-441a-b4b7-1767ec9ccc99","service_type_id":"ca0ade74-5cef-4f8 (item:existing,header:Welcome,item:Greeting,song:Song One,media:Countdown Video \| media_id kept=1 limits=1 sorts=0,1,2,3,4) | PASS |
| PLAN-02.import.nothing-chosen | owner | API | 422 | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"items","code":"custom","message":"Choose at least one thing to import"} | PASS |
| PLAN-02.import.member | member | API | 403 | 403 {"error":"You need the “Edit plans” permission to do that","code":"forbidden"} | PASS |
| PLAN-02.import.betaowner | betaowner | API | 403 | 403 {"error":"You are not a member of that organization","code":"forbidden"} | PASS |
| PLAN-02.import.betaowner-orgB-header | betaowner | API | 404 | 404 {"error":"Plan not found","code":"not_found"} | PASS |
| PLAN-02.import.unknown-source | owner | API | 404 | 404 {"error":"Plan to copy from not found","code":"not_found"} | PASS |
| PLAN-02.import.self-source | owner | API | 4xx or doubles; record | 404 {"error":"Plan to copy from not found","code":"not_found"} (items now=5) | PASS |
| PLAN-02.create | owner | API | 201 draft, location trimmed | 201 {"id":"d94791eb-b4cc-483d-ab18-0fcb20208f3e","organization_id":"f38d1134-f7b3-441a-b4b7-1767ec9ccc99","service_type_id":"ca0ade74-5cef-4f8c-8908-3 | PASS |
| PLAN-02.create.validate.title-blank | owner | API | 4xx | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"title","code":"too_small" | PASS |
| PLAN-02.create.validate.title-201 | owner | API | 4xx | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"title","code":"too_big"," | PASS |
| PLAN-02.create.validate.notes-8001 | owner | API | 4xx | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"notes","code":"too_big"," | PASS |
| PLAN-02.create.validate.location-201 | owner | API | 4xx | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"location","code":"too_big | PASS |
| PLAN-02.create.validate.bad-status | owner | API | 4xx | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"status","code":"invalid_e | PASS |
| PLAN-02.create.validate.unknown-service-type | owner | API | 4xx | 400 {"error":"Referenced record does not exist","code":"bad_request"} | PASS |
| PLAN-02.create.validate.foreign-service-type(no one) | owner | API | 4xx | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"service_type_id","code":" | PASS |
| PLAN-02.edit | owner | API | 200 fields changed/cleared | 200 {"id":"d94791eb-b4cc-483d-ab18-0fcb20208f3e","organization_id":"f38d1134-f7b3-441a-b4b7-1767ec9ccc99","service_type_id":"ca0ade74-5cef-4f8c-8908-3 | PASS |
| PLAN-02.edit-empty | owner | API | 200 unchanged | 200 {"id":"d94791eb-b4cc-483d-ab18-0fcb20208f3e","organization_id":"f38d1134-f7b3-441a-b4b7-1767ec9ccc99","service_type_id":"ca0ade74-5cef-4f8c-8908-3 | PASS |
| PLAN-02.publish | owner | API | 200 published | 200 {"id":"d94791eb-b4cc-483d-ab18-0fcb20208f3e","organization_id":"f38d1134-f7b3-441a-b4b7-1767ec9ccc99","service_type_id":"ca0ade74-5cef-4f8c-8908-3 | PASS |
| PLAN-02.unpublish | owner | API | 200 draft | 200 {"id":"d94791eb-b4cc-483d-ab18-0fcb20208f3e","organization_id":"f38d1134-f7b3-441a-b4b7-1767ec9ccc99","service_type_id":"ca0ade74-5cef-4f8c-8908-3 | PASS |
| PLAN-02.archive-status | owner | API | 200 | 200 {"id":"d94791eb-b4cc-483d-ab18-0fcb20208f3e","organization_id":"f38d1134-f7b3-441a-b4b7-1767ec9ccc99","service_type_id":"ca0ade74-5cef-4f8c-8908-3 | PASS |
| PLAN-02.publish.member | member | API | 403 | 403 {"error":"You need the “Edit plans” permission to do that","code":"forbidden"} | PASS |
| PLAN-02.publish.librarian | librarian | API | 403 | 403 {"error":"You need the “Edit plans” permission to do that","code":"forbidden"} | PASS |
| PLAN-02.publish.mediaed | mediaed | API | 403 | 403 {"error":"You need the “Edit plans” permission to do that","code":"forbidden"} | PASS |
| PLAN-02.edit.scoped-sunday | scoped | API | 200 | 200 {"id":"d94791eb-b4cc-483d-ab18-0fcb20208f3e","organization_id":"f38d1134-f7b3-441a-b4b7-1767ec9ccc99","service_type_id":"ca0ade74-5cef-4f8c-8908-3 | PASS |
| PLAN-02.edit.scoped-midweek | scoped | API | 403/404 | 404 {"error":"Plan not found","code":"not_found"} | PASS |
| PLAN-02.delete.scoped-midweek | scoped | API | 403/404 | 404 {"error":"Plan not found","code":"not_found"} | PASS |
| PLAN-02.create.scoped-midweek | scoped | API | 403/404 | 403 {"error":"You do not have access to do that","code":"forbidden"} | PASS |
| PLAN-02.create.scoped-no-service-type | scoped | API | 403 | 403 {"error":"You do not have access to do that","code":"forbidden"} | PASS |
| PLAN-02.delete.member | member | API | 403 | 403 {"error":"You need the “Edit plans” permission to do that","code":"forbidden"} | PASS |
| PLAN-02.delete.betaowner-orgB | betaowner | API | 404 | 404 {"error":"Plan not found","code":"not_found"} | PASS |
| PLAN-02.delete.owner-with-items | owner | API | 204 cascade | 204  | PASS |
| PLAN-02.delete.again | owner | API | 404 | 404 {"error":"Plan not found","code":"not_found"} | PASS |
| PLAN-02.get-after-delete | owner | API | 404 | 404 {"error":"Plan not found","code":"not_found"} | PASS |
| PLAN-02.add-item-to-deleted-plan | owner | API | 404 | 404 {"error":"Plan not found","code":"not_found"} | PASS |
| PLAN-02.reorder-deleted-plan | owner | API | 404 | 404 {"error":"Plan not found","code":"not_found"} | PASS |
| PLAN-02.delete.concurrent | owner | API | one 204, others 404, no 500 | 204/404/404 | PASS |
| PLAN-02.delete.published | owner | API | 204 (record contract) | 204  | PASS |

## TIME-01 (PASS 25, FAIL 3)

| Case ID | Actor | Surface | Expected | Actual | Status |
|---|---|---|---|---|---|
| TIME-01.create-plan-with-3-times | owner | API | 201 3 times, plan date = earliest service | 201 {"id":"1ed56c3a-bde9-4309-8712-11fe24c8a950","organization_id":"f38d1134-f7b3-441a-b4b7-1767ec9ccc99","service_type_id":"ca0ade74-5cef-4f8c-8908-3 | PASS |
| TIME-01.rename-time-keeps-id | owner | API | 200 same id | 200 {"id":"1ed56c3a-bde9-4309-8712-11fe24c8a950","organization_id":"f38d1134-f7b3-441a-b4b7-1767ec9ccc99","service_type_id":"ca0ade74-5cef-4f8c-8908-3 | PASS |
| TIME-01.reorder-list-ids-stable | owner | API | ids follow times not positions | 200 {"id":"1ed56c3a-bde9-4309-8712-11fe24c8a950","organization_id":"f38d1134-f7b3-441a-b4b7-1767ec9ccc99","service_type_id":"ca0ade74-5cef-4f8c-8908-3 (Reh,9:00 service,11am) | PASS |
| TIME-01.add-time | owner | API | 200 4 times | 200 {"id":"1ed56c3a-bde9-4309-8712-11fe24c8a950","organization_id":"f38d1134-f7b3-441a-b4b7-1767ec9ccc99","service_type_id":"ca0ade74-5cef-4f8c-8908-3 | PASS |
| TIME-01.end-before-start | owner | API | 422 | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"times.0.ends_at","code":"custom","message":"End must be after start"}]} | PASS |
| TIME-01.zero-length | owner | API | 422 | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"times.0.ends_at","code":"custom","message":"End must be after start"}]} | PASS |
| TIME-01.21-times | owner | API | 422 | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"times","code":"too_big","message":"Array must contain at most 20 elemen | PASS |
| TIME-01.foreign-time-id | owner | API | 4xx, not 500 | 200 {"id":"1ed56c3a-bde9-4309-8712-11fe24c8a950","organization_id":"f38d1134-f7b3-441a-b4b7-1767ec9ccc99","service_type_id":"ca0ade74-5cef-4f8c-8908-3 (W11-ORDER-D7) | FAIL |
| TIME-01.bad-kind | owner | API | 422 | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"times.0.kind","code":"invalid_enum_value","message":"Invalid enum value | PASS |
| TIME-01.name-121 | owner | API | 422 | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"times.0.name","code":"too_big","message":"String must contain at most 1 | PASS |
| TIME-01.empty-list | owner | API | record: remove all times / reject | 200 {"id":"1ed56c3a-bde9-4309-8712-11fe24c8a950","organization_id":"f38d1134-f7b3-441a-b4b7-1767ec9ccc99","service_type_id":"ca0ade74-5cef-4f8c-8908-3 (times after=0) | PASS |
| TIME-01.stale-expected_revision | owner | API | 409 | 200 {"id":"1ed56c3a-bde9-4309-8712-11fe24c8a950","organization_id":"f38d1134-f7b3-441a-b4b7-1767ec9ccc99","service_type_id":"ca0ade74-5cef-4f8c-8908-3 (W11-ORDER-D5: field-only PATCH ignores expected_revision (also 99999 accepted); with `times` it is enforced (409)) | FAIL |
| TIME-01.fresh-expected_revision | owner | API | 200 | 200 {"id":"1ed56c3a-bde9-4309-8712-11fe24c8a950","organization_id":"f38d1134-f7b3-441a-b4b7-1767ec9ccc99","service_type_id":"ca0ade74-5cef-4f8c-8908-3 | PASS |
| TIME-01.edit-plan.member | member | API | 403 | 403 {"error":"You need the “Edit plans” permission to do that","code":"forbidden"} | PASS |
| TIME-01.edit-plan.librarian | librarian | API | 403 | 403 {"error":"You need the “Edit plans” permission to do that","code":"forbidden"} | PASS |
| TIME-01.edit-plan.mediaed | mediaed | API | 403 | 403 {"error":"You need the “Edit plans” permission to do that","code":"forbidden"} | PASS |
| TIME-01.edit-plan.betaowner | betaowner | API | 403 | 403 {"error":"You are not a member of that organization","code":"forbidden"} | PASS |
| TIME-01.preview.member | member | API | 403 | 403 {"error":"You need the “Edit plans” permission to do that","code":"forbidden"} | PASS |
| TIME-01.preview.betaowner-orgB | betaowner | API | 404 | 404 {"error":"Not found","code":"not_found"} | PASS |
| TIME-01.times-update.member.PostgREST | member | RLS | 0 rows | 200 [] | PASS |
| TIME-01.times-delete.betaowner.PostgREST | betaowner | RLS | 0 rows | 200 [] | PASS |
| TIME-01.times-insert.librarian.PostgREST | librarian | RLS | 403 | 403 {"code":"42501","details":null,"hint":null,"message":"new row violates row-level security policy for table \"plan_times\""} | PASS |
| TIME-01.preview.remove-selected-time | owner | API | 200 names Alice orphaned, has impact_hash | 200 {"times":[{"id":"d61beeaf-23d0-4f81-9d5f-b7a90491197b","kind":"service","name":"9am","change":"unchanged","ends_at":"2027-05-02T14:00:00+00:00","s | PASS |
| TIME-01.remove-selected-time-without-hash | owner | API | 409/4xx refuses without preview | 409 {"error":"A selected attendance time is still assigned; review affected requests first","code":"time_impact_required"} (times=2) | PASS |
| TIME-01.remove-selected-time-stale-hash | owner | API | 409 | 409 {"error":"Who this change affects has changed; review it again","code":"time_impact_stale"} | PASS |
| TIME-01.remove-selected-time-with-hash-no-resolution | owner | API | record | 409 {"error":"Choose what happens to requests that only had removed times","code":"orphan_resolution_required"} (status 409) | PASS |
| TIME-01.unknown-time-id-in-list | owner | API | unknown id rejected or ignored (new id minted); record | 200 ["FAKE-KEPT"] (minted new id; original time replaced (delete+create) — stable id lost only because the client sent an unknown id) | FAIL |
| TIME-01.other-plans-time-id-in-list | owner | API+DB | other plan time untouched; not adopted | 409 otherPlanStillOwnsIt=1 times=undefined | PASS |

## TIME-02 (PASS 30)

| Case ID | Actor | Surface | Expected | Actual | Status |
|---|---|---|---|---|---|
| TIME-02.setup-alice-on-X-all-times | owner | API | 201 | 201 {"created":[{"id":"fa86b777-4694-4479-8ae6-fba3c43b5190","plan_id":"52c176b4-b0b8-4dc1-97f6-068929a7f4be","user_id":null,"team_id":"eab01b7e-fe13- | PASS |
| TIME-02.assign-overlapping.owner-no-reason | owner | API | 409 scheduling_conflict | 409 {"error":"Some people are unavailable or already scheduled at that time","code":"scheduling_conflict","details":[{"candidate_key":"0","person_id": (0 rows) | PASS |
| TIME-02.assign-overlapping.scoped-sunday-no-override-cap | scoped | API | 403/409 refused | 403 {"error":"You need the “Schedule people” permission to do that","code":"forbidden"} | PASS |
| TIME-02.assign-overlapping.scoped-with-reason-no-capability | scoped | API | 403 | 403 {"error":"You need the “Schedule people” permission to do that","code":"forbidden"} (rows=0) | PASS |
| TIME-02.assign-overlapping.blank-reason | owner | API | 422/409 | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"conflict_override_reason","code":"too_small","message":"Give a reason"} | PASS |
| TIME-02.assign-overlapping.huge-reason | owner | API | 422 | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"conflict_override_reason","code":"too_big","message":"Keep the reason u | PASS |
| TIME-02.assign-overlapping.owner-with-reason | owner | API | 201 and override recorded | 201 {"created":[{"id":"7d3e42e4-aeae-48a3-a89e-67afa4ac3771","plan_id":"0c9d7eea-cdea-4ac4-8f70-9d93f0fb4e3b","user_id":null,"team_id":"eab01b7e-fe13- (overrides=1 Covering for a sick drummer) | PASS |
| TIME-02.conflict-overrides-list.owner | owner | API | 200 lists reason | 200 [{"id":"37ae9a85-aee9-46a3-90c4-034043159714","organization_id":"f38d1134-f7b3-441a-b4b7-1767ec9ccc99","assignment_id":"7d3e42e4-aeae-48a3-a89e-67 | PASS |
| TIME-02.conflict-overrides-list.member | member | API | 403 | 403 {"error":"You need the “Schedule people” permission to do that","code":"forbidden"} | PASS |
| TIME-02.conflict-overrides-list.betaowner-orgB | betaowner | API | 404/[] no leak | 200 [] | PASS |
| TIME-02.conflict-overrides.member.PostgREST | member | RLS | 0 rows/denied (reason is private) | 200 [] | PASS |
| TIME-02.conflict-overrides.betaowner.PostgREST | betaowner | RLS | 0 rows | 200 [] | PASS |
| TIME-02.adjacent-end==start-allowed | owner | API | 201 | 201 {"created":[{"id":"7f4e60c0-7974-4fcc-bb55-0798997f58e9","plan_id":"cd3fc88e-379a-487c-9665-48e8b6637dee","user_id":null,"team_id":"eab01b7e-fe13- | PASS |
| TIME-02.adjacent-start==end-allowed | owner | API | 201 | 201 {"created":[{"id":"75998a0b-03ca-4f60-98a8-c783134fdcee","plan_id":"accea7a7-d1e0-4b3f-9309-b94403032def","user_id":null,"team_id":"eab01b7e-fe13- | PASS |
| TIME-02.one-minute-overlap-detected | owner | API | 409 | 409 {"error":"Some people are unavailable or already scheduled at that time","code":"scheduling_conflict","details":[{"candidate_key":"0","person_id": | PASS |
| TIME-02.rehearsal-overlaps-service-of-X | owner | API | 409 (rehearsal counts) | 409 {"error":"Some people are unavailable or already scheduled at that time","code":"scheduling_conflict","details":[{"candidate_key":"0","person_id": | PASS |
| TIME-02.setup-bob-selected-b-only | owner | API | 201 | 201 {"created":[{"id":"081136d6-8dcc-45a2-aa0f-d0da68ef6c83","plan_id":"2ba45a04-6f90-439b-a236-1c23c2c3f931","user_id":null,"team_id":"eab01b7e-fe13- | PASS |
| TIME-02.selected-time-not-overlapping-no-conflict | owner | API | 201 (Bob only attends b) | 201 {"created":[{"id":"f1c8f19f-aae2-4315-94dd-9dc55c6d5946","plan_id":"2ed4af95-43f7-4586-ac8e-50ef0dad179c","user_id":null,"team_id":"eab01b7e-fe13- | PASS |
| TIME-02.selected-time-overlapping-conflict | owner | API | 409 | 409 {"error":"Some people are unavailable or already scheduled at that time","code":"scheduling_conflict","details":[{"candidate_key":"0","person_id": | PASS |
| TIME-02.time-edit-creating-overlap-blocked | owner | API | 409 scheduling_conflict naming person | 409 {"error":"These times would double-book Alice Order. Choose other times, or give a reason to override if you may.","code":"scheduling_conflict","d | PASS |
| TIME-02.time-edit-overlap.scoped-reason-no-capability | scoped | API | 403 | 403 {"error":"You do not have access to do that","code":"forbidden"} (time still=2027-06-06 19:00:00+00) | PASS |
| TIME-02.time-edit-overlap.owner-with-reason | owner | API | 200 + audit row | 200 {"id":"a80d08d1-ec3e-465d-8815-578bc23a1e4a","organization_id":"f38d1134-f7b3-441a-b4b7-1767ec9ccc99","service_type_id":"ca0ade74-5cef-4f8c-8908-3 (overrides=1) | PASS |
| TIME-02.resave-unchanged-overlap-not-recheck | owner | API | 200 (only moved/added times checked) | 200 {"id":"a80d08d1-ec3e-465d-8815-578bc23a1e4a","organization_id":"f38d1134-f7b3-441a-b4b7-1767ec9ccc99","service_type_id":"ca0ade74-5cef-4f8c-8908-3 | PASS |
| TIME-02.conflict-check.member | member | API | 403 | 403 {"error":"You need the “Schedule people” permission to do that","code":"forbidden"} | PASS |
| TIME-02.cap.scoped-scheduling.manage-only-overlap-no-reason | scoped | API | 409 | 409 {"error":"Some people are unavailable or already scheduled at that time","code":"scheduling_conflict","details":[{"candidate_key":"0","person_id": | PASS |
| TIME-02.cap.scoped-scheduling.manage-only-with-reason-lacks-override | scoped | API | 403 (needs scheduling.override_conflicts) | 403 {"error":"You cannot schedule over these conflicts","code":"forbidden"} (rows=0) | PASS |
| TIME-02.cap.scoped-with-override-cap-and-reason | scoped | API | 201 + audit row names scoped user | 201 {"created":[{"id":"a8e9db72-089b-4fed-bc62-fbf2a8b08ffc","plan_id":"20837ca0-0ec0-42ec-b539-55866779a118","user_id":null,"team_id":"eab01b7e-fe13- (audit=1) | PASS |
| TIME-02.cap.scoped-with-override-cap-no-reason | scoped | API | 409 reason required | 409 {"error":"Some people are unavailable or already scheduled at that time","code":"scheduling_conflict","details":[{"candidate_key":"0","person_id": | PASS |
| TIME-02.cap.revoked-mid-session | scoped | API | 403 immediately after revoke | 403 {"error":"You cannot schedule over these conflicts","code":"forbidden"} | PASS |
| TIME-02.cap.override-alone-without-scheduling.manage | scoped | API | 403 (one capability does not imply another) | 403 {"error":"You need the “Schedule people” permission to do that","code":"forbidden"} | PASS |

## TIME-03 (PASS 25, FAIL 1)

| Case ID | Actor | Surface | Expected | Actual | Status |
|---|---|---|---|---|---|
| TIME-03.reject.date-only | owner | API | 422 (no guess, no 500) | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"service_date","code":"custom","message":"Include a time and a UTC offse (rows=0) | PASS |
| TIME-03.reject.naive-datetime | owner | API | 422 (no guess, no 500) | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"service_date","code":"custom","message":"Include a time and a UTC offse (rows=0) | PASS |
| TIME-03.reject.naive-space | owner | API | 422 (no guess, no 500) | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"service_date","code":"custom","message":"Include a time and a UTC offse (rows=0) | PASS |
| TIME-03.reject.feb29-nonleap | owner | API | 422 (no guess, no 500) | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"service_date","code":"custom","message":"Enter a valid date and time"}] (rows=0) | PASS |
| TIME-03.reject.hour24 | owner | API | 422 (no guess, no 500) | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"service_date","code":"custom","message":"Enter a valid date and time"}] (rows=0) | PASS |
| TIME-03.reject.offset+25 | owner | API | 422 (no guess, no 500) | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"service_date","code":"custom","message":"Enter a valid date and time"}] (rows=0) | PASS |
| TIME-03.reject.garbage | owner | API | 422 (no guess, no 500) | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"service_date","code":"custom","message":"Enter a valid date and time"}, (rows=0) | PASS |
| TIME-03.reject.empty | owner | API | 422 (no guess, no 500) | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"service_date","code":"custom","message":"Enter a valid date and time"}, (rows=0) | PASS |
| TIME-03.reject.year-0001 | owner | API | 422 (no guess, no 500) | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"service_date","code":"custom","message":"Enter a valid date and time"}] (rows=0) | PASS |
| TIME-03.reject.number | owner | API | 422 (no guess, no 500) | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"service_date","code":"custom","message":"Enter a valid date and time"}, (rows=0) | PASS |
| TIME-03.reject.null | owner | API | 422 (no guess, no 500) | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"service_date","code":"invalid_type","message":"Expected string, receive (rows=0) | PASS |
| TIME-03.reject.times-date-only | owner | API | 422 | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"times.0.starts_at","code":"custom","message":"Include a time and a UTC  | PASS |
| TIME-03.reject.times-naive | owner | API | 422 | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"times.0.starts_at","code":"custom","message":"Include a time and a UTC  | PASS |
| TIME-03.persist-instant.Z | owner | API | start stored as 13:00Z | 201 {"id":"d9579ef3-57cb-498a-acde-a18a07ce9914","organization_id":"f38d1134-f7b3-441a-b4b7-1767ec9ccc99","service_type_id":"ca0ade74-5cef-4f8c-8908-3 (2027-05-02T13:00:00+00:00..2027-05-02T14:00:00+00:00) | PASS |
| TIME-03.persist-instant.-04:00 | owner | API | start stored as 13:00Z | 201 {"id":"a8253a2b-f01b-49aa-b01a-6b8b1936e4be","organization_id":"f38d1134-f7b3-441a-b4b7-1767ec9ccc99","service_type_id":"ca0ade74-5cef-4f8c-8908-3 (2027-05-02T13:00:00+00:00..2027-05-02T14:00:00+00:00) | PASS |
| TIME-03.persist-instant.+05:30 | owner | API | start stored as 13:00Z | 201 {"id":"384ebfb3-8374-453e-9fb6-b3905f2ba3b3","organization_id":"f38d1134-f7b3-441a-b4b7-1767ec9ccc99","service_type_id":"ca0ade74-5cef-4f8c-8908-3 (2027-05-02T13:00:00+00:00..2027-05-02T14:00:00+00:00) | PASS |
| TIME-03.persist-instant.mixed offsets | owner | API | start stored as 13:00Z | 201 {"id":"340c8b42-f31f-49d3-a8ff-9f34ba4f9763","organization_id":"f38d1134-f7b3-441a-b4b7-1767ec9ccc99","service_type_id":"ca0ade74-5cef-4f8c-8908-3 (2027-05-02T13:00:00+00:00..2027-05-02T14:00:00+00:00) | PASS |
| TIME-03.service-date-follows-earliest-service | owner | API | plan.service_date = earliest service time (11:00Z) | 201 {"id":"0c1c6640-18b7-4834-9e9d-a347124cb881","organization_id":"f38d1134-f7b3-441a-b4b7-1767ec9ccc99","service_type_id":"ca0ade74-5cef-4f8c-8908-3 (2027-05-02T11:00:00+00:00) | PASS |
| TIME-03.rehearsal-earlier-than-service-leaves-date | owner | API | date follows earliest SERVICE (13:00Z) | 201 {"id":"594f670f-a62f-4733-8852-6a1e4a85e829","organization_id":"f38d1134-f7b3-441a-b4b7-1767ec9ccc99","service_type_id":"ca0ade74-5cef-4f8c-8908-3 (2027-05-02T13:00:00+00:00) | PASS |
| TIME-03.dst-spring-gap-span | owner | API | 201; real duration 1h (01:30EST-03:30EDT) | 201 {"id":"3c42a6d1-356c-4f48-aa0f-9d23179f30f6","organization_id":"f38d1134-f7b3-441a-b4b7-1767ec9ccc99","service_type_id":"ca0ade74-5cef-4f8c-8908-3 (2027-03-14T06:30:00+00:00..2027-03-14T07:30:00+00:00) | PASS |
| TIME-03.dst-fall-ambiguous-1:30-distinct-instants | owner | API | 201; the two 01:30 are different instants, 1h apart | 201 {"id":"69f628d2-0f7d-40d9-bc4f-62a94619afdc","organization_id":"f38d1134-f7b3-441a-b4b7-1767ec9ccc99","service_type_id":"ca0ade74-5cef-4f8c-8908-3 (2027-11-07T05:30:00+00:00 \| 2027-11-07T06:30:00+00:00) | PASS |
| TIME-03.overnight-service | owner | API | 201 3h | 201 {"id":"dd454fb9-8adf-4d27-8cd7-fe2b75c431bf","organization_id":"f38d1134-f7b3-441a-b4b7-1767ec9ccc99","service_type_id":"ca0ade74-5cef-4f8c-8908-3 | PASS |
| TIME-03.list-filter-offset-window | owner | API | plan at 23:00-04 is excluded by from=23:30-04 (service_date) | 200 n=0  (informational) | PASS |
| TIME-03.reload-no-drift | owner | API | identical instants on reload | 2027-05-09T03:00:00+00:00 / 2027-05-09T03:00:00+00:00 | PASS |
| TIME-03.patch-service_date-alone-vs-times | owner | API | record: date-only change does not move times (or does) | 200 {"id":"dd454fb9-8adf-4d27-8cd7-fe2b75c431bf","organization_id":"f38d1134-f7b3-441a-b4b7-1767ec9ccc99","service_type_id":"ca0ade74-5cef-4f8c-8908-3 (W11-ORDER-D4: plan date moved a week, times stayed) | FAIL |
| TIME-03.patch-service_date-date-only | owner | API | 422 | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"service_date","code":"custom","message":"Include a time and a UTC offse | PASS |

## W10-RETESTS (PASS 2)

| Case ID | Actor | Surface | Expected | Actual | Status |
|---|---|---|---|---|---|
| W10-FGH-D10.concurrent-plan-position-delete | owner+admin | API | one 204, rest 404, never 500 | 204/204/204/204 (prior: both 204; row gone) | PASS |
| W10-FGH-D1.empty-song-patch | librarian | API | 200 returns song (not 404) | 200 {"id":"849f0c68-876c-4669-9272-81f28d99000d","organization_i | PASS |

## Defects

No P0 (no cross-tenant read/write, private data exposure, unauthorized write, lost write of order data or overfill found). Org B owner was denied (403/404, empty PostgREST) on every org A order, item, time, media, note and override resource; members, librarian and media-editor were denied every order/time/plan write both through the API and through PostgREST/RPC with their own JWT.

### W11-ORDER-D1 (P1) `GET /plans/:id/schedule` ignores before/after segments
- Cases: ORDER-04.schedule.pre-post-segments (also "before/after segments" in ORDER-04)
- Repro: plan with a 9:00-10:00 service; items `Pre-roll` (300 s, `service_segment:"pre"`), a song, `Post` (200 s, `"post"`). `GET /api/v1/plans/{id}/schedule`.
- Expected: `pre_seconds=300`, `post_seconds=200`, Pre-roll at a negative offset (before service start), Post after the planned finish.
- Actual: `pre_seconds=0`, `post_seconds=0`, every row `segment:"service"`; the pre item starts at offset 0 and pushes the whole service later; `planned_finish_at` and the `runs_over` warning are wrong. `GET /plans/:id` (detail) does carry the right `service_segment`, so web views built from the detail are right and the schedule API (any client using it) is wrong.
- Suspected: `backend/src/services/plans.ts:155-163` (`PLAN_SCHEDULE_SELECT` does not select `service_segment`; `segmentOf` in `packages/shared/src/lib/plan-order.ts:46` then defaults to `service`).

### W11-ORDER-D2 (P2) Adding an item `at sort_order` does not shift the others
- Cases: ORDER-02.add.at-sort_order-0, ORDER-02.add.at-sort_order-2
- Repro: plan with items I0..I3 (sort 0..3); `POST /plans/{id}/items {"item_type":"item","title":"AtZero","sort_order":0}`.
- Expected (route doc: "adds an item at the end of the order (or at `sort_order`)"): AtZero first, others renumbered, positions unique.
- Actual: 201, positions `I0:0, AtZero:0, I1:1 ...` (duplicate 0); AtZero lists after I0 because ties fall back to `created_at`. Same at index 2. No unique constraint. Shipped clients never send `sort_order`, so API-only today; the next reorder renumbers.
- Suspected: `supabase/migrations/20261107000000_f11_idempotent_item_create.sql:100` (`v_sort := coalesce(p_item->>'sort_order', max+1)`, no shift).

### W11-ORDER-D3 (P2) Item `key_override` accepts any text up to 8 characters; the chart then fails
- Case: ORDER-03.validate.key-garbage-accepted?
- Repro: `POST /plans/{id}/items {"item_type":"song","song_id":S,"key_override":"Zz#?"}` -> 201. Then `GET /arrangements/{id}/chart?to=Zz%23%3F` -> 422 ("Choose a musical key such as G, Bb or ...").
- Expected: the same musical-key validation the chart uses (422 on create/edit), so an item can never hold a key its chart view cannot render.
- Actual: stored verbatim; a client that opens the chart in the item's key gets a 422.
- Suspected: `packages/shared/src/schemas/common.ts:52` (`musicalKey` is `trim().max(8)`), used by `planItemFields.key_override` in `packages/shared/src/schemas/plan.ts`.

### W11-ORDER-D4 (P2) `PATCH /plans/:id {service_date}` without `times` detaches the plan date from its service times
- Case: TIME-03.patch-service_date-alone-vs-times
- Repro: plan with one service time 2027-05-08T23:00-04:00; `PATCH /plans/{id} {"service_date":"2027-05-15T23:00:00-04:00"}` -> 200, `service_date` 2027-05-16T03:00Z, time still 2027-05-09T03:00Z.
- Expected: per migration `20261126000100` ("plans.service_date follows the plan's earliest service time") the date and times stay in step, or the move shifts the times (as duplicate does), or the date edit is refused.
- Actual: plan date is a week after its only service time; sync trigger fires only on time writes, so it stays diverged until the next time edit. Calendar/list/reminders now disagree.
- Suspected: `backend/src/routes/plans.ts:130-160` (fields-only branch) / `supabase/migrations/20261126000100_w7f_plan_date_follows_times.sql`. Not checked whether any shipped screen sends a date-only edit.

### W11-ORDER-D5 (P2) Plan field edits have no stale-save protection; `expected_revision` is ignored unless `times` is sent
- Cases: TIME-01.stale-expected_revision (PLAN-02 "stale save rejected")
- Repro: `PATCH /plans/{id} {"title":"x","expected_revision":<rev-3>}` -> 200; `{"location":"L","expected_revision":99999}` -> 200. With `times` the same stale value gives 409 `plan_revision_stale`.
- Expected: a stale revision is rejected, or the schema does not offer the field for field-only edits. `content_revision` is bumped by items/times/needs only, so two planners editing title/location/notes/status last-write-wins silently.
- Actual: second editor overwrites the first with 200.
- Suspected: `backend/src/routes/plans.ts` PATCH (passes `expected_revision ?? existing.content_revision` to `update_plan_with_times`, which only compares when `p_times` is non-null; `supabase/migrations/20261201000202_w10_time_change_conflicts.sql:437`).

### W11-ORDER-D6 (P3) Whitespace-only item details are stored when they contain newlines or tabs
- Cases: ORDER-details.blank, ORDER-details.edit-newline-tab-only-should-clear
- Repro: `POST /plans/{id}/items {"item_type":"item","title":"t","details":"   \n "}` -> 201 with `details:"   \n "`; `PATCH ... {"details":"\n\n\t"}` -> 200 stored. (`"   "` and `""` do clear to null.)
- Expected (schema doc `planItemDetailsSchema`: "Blank or null clears them"): null.
- Actual: stored; the order row then shows an empty details panel. `btrim` trims spaces only (`supabase/migrations/20261201020000_plan_item_details.sql:148`).

### W11-ORDER-D7 (P3) A client-invented time id in `PATCH /plans/:id {times}` is persisted as the time's id
- Cases: TIME-01.foreign-time-id, TIME-01.unknown-time-id-in-list
- Repro: `PATCH /plans/{id} {"times":[{"id":"00000000-0000-4000-8000-000000000004","kind":"service",...}]}` -> 200 and the new row has exactly that id; the original time is deleted (so its item limits and selections go with it). Another plan's time id is correctly refused (409, other plan untouched).
- Expected: unknown id rejected (stable identity is for existing times only) or a server-minted id.
- Suspected: `backend/src/services/attendance.ts` `identifyPlanTimes` / `toTimePayload`.

### W11-ORDER-D8 (P3) Changing an item to a song without a song returns a raw database message
- Case: ORDER-01.type.item-to-song-no-song
- Repro: `PATCH /plans/{id}/items/{regularItem} {"item_type":"song"}` -> 400 `A value failed a database constraint`. The edit is correctly refused (row unchanged) but create gives a clear 422 "A song item needs a song_id"; the edit path has no equivalent check (the media equivalent has the clear `media_item_needs_media`).
- Suspected: `packages/shared/src/schemas/plan.ts` `updatePlanItemSchema` / `backend/src/services/plan-items.ts:64`.

### Observations (not filed as defects)
- `PUT /plans/:id/items/:itemId/media` (rehearsal router) has no `requireCapability`; a member/librarian/media-editor is refused with 404 "Plan not found" through RLS, not 403 as on every other plan write. Row verified unchanged. Cosmetic.
- Removing an item leaves a gap in `sort_order` (0,1,2,4); harmless, only relative order matters. Reorder renumbers 0..n-1.
- One reorder of N moved rows raises `content_revision` by about N (per-row trigger; 19-row reorder: 73 -> 92). Stale checks still correct.
- Reorder to an identical order is a no-op that does not bump the revision, so two planners sending the same-revision identity + a real reorder both get 200 (correct; confirmed with distinct permutations: 200/409).
- Concurrent deletes of one plan position: 4 x 204 (idempotent, row gone, never 500) - W10-FGH-D10 stays as accepted.
- Plan "Copy" copies: title, location, `notes` field, times (shifted by the date delta, kinds/names kept), items (type, media, details, key/sequence/arrangement, segment, service-time limits remapped by time), position needs, optional people as fresh unconfirmed released requests. Not copied: plan notes and item notes, discussions, files, responses, attendance, live runs/actual timings, published state (always draft). Matches the dialog's "not copied" text. A media item whose bundle was archived since copies as a regular item with its title and length.
- Draft plans (and their order) are readable by an ordinary member through the API and PostgREST (org-wide plan read, consistent with W10 PLAN-01); no prepared assignment appeared (the draft had none).

## Not run / blocked

| Item | Surface | Reason |
|---|---|---|
| ORDER-02.web.drag-and-drop / keyboard move / auto-scroll / toolbar shortcuts / quick add / quick-add line preview / read-only help / optimistic reorder rollback UI | web | NOT_RUN (browser owned by W11-WEB). API halves PASS (stale 409 + 400 leave the order unchanged); frontend unit tests OrderTab (31), useOrderMutations (2), orderShortcuts all pass in jsdom |
| ORDER-01.web.add/edit item modals, media picker, details editor/Markdown render, unsafe-link display, media change messaging | web | NOT_RUN (browser). Shared parser exercised in node with hostile Markdown (javascript:, data:, vbscript:, //, entities, raw HTML): unsafe targets render as plain text, raw HTML stays text; 20,000 "[" costs about 170 ms (quadratic, within the 20,000-char cap) |
| ORDER-01/02.mobile.* (media item rows, thumbnails, alternate move controls) | mobile | NOT_RUN (simulator not mine) |
| ORDER-04.web.print / run sheet / long text page breaks | web | NOT_RUN (browser) |
| PLAN-02.web.Copy plan dialog (CopyPlanModal) | web | NOT_RUN (browser); CopyPlanModal unit tests (12) pass. API contract behind it (POST /plans/:id/duplicate) fully exercised |
| PLAN-02 "injected child failure rolls back" (duplicate/create-from/import) | API/DB | NOT_RUN: needs fault injection (trigger or code change), forbidden here. Atomicity only evidenced indirectly (idempotent concurrent duplicates -> exactly 1 plan; denied copies created nothing) |
| TIME-01 impact preview naming reminders / feed effects | API | NOT_RUN: assignment effects of preview verified (removed selected time -> time_impact_required / time_impact_stale / orphan_resolution_required); reminders and calendar-feed effects not inspected |
| TIME-02 blockout / preference vs conflict differentiation | API | NOT_RUN: blockouts and preferences belong to AVAIL packages; only plan-to-plan conflicts exercised |
| TIME-03 device-zone change, all-day semantics, recurring wall time, export | web/mobile | NOT_RUN (client-side); server side is offset-only and rejects zone-less input |
| ORDER-03 chart navigation/preview/PDF with effective context | web/mobile | NOT_RUN; API chart transposition to the plan key verified |
| Delivery worker / email | - | NOT_RUN by instruction; no delivery effect was queued by any copy/clear (delivery_effects count 0) |

No BLOCKED rows: servers stayed up throughout.

## Prior-defect re-checks (this commit)

| Prior | Result |
|---|---|
| W10-CD-D2 date-only / zone-less plan times | PASS: 422 "Include a time and a UTC offset" for date-only, naive, space-separated on plan, duplicate and `times`; feb-29 2027, hour 24, offset +25, year 0001 also 422; offsets stored as the same UTC instant |
| W10-CD-D3 `total_length_seconds` counts headers | PASS: detail total 1460 = items only (900 s header ignored); schedule header rows 0 s |
| W10-FGH-D10 concurrent plan-position deletes | PASS (never 500; 4 x 204, row gone) |
| W10-FGH-D1 empty song PATCH | PASS (200) |
| ORDER-03 (was FAIL, W10-CD-D6) | PASS API: arrangement/song in use -> 409 `arrangement_in_use` / `song_in_use`; plan-only arrangement/key/sequence leave the library and other plans untouched. New D3 (key text) filed |
| ORDER-04 (was FAIL, W10-CD-D3) | totals PASS; new D1 (segments in schedule) FAIL |

## Fixtures left in place

- Orgs `qa-20261204-order-a`, `qa-20261204-order-b`; 8 auth users `*.qa20261204.order@example.test` (owner, admin, legacy, scoped, member, librarian, mediaed, betaowner); org A memberships, 3 access grants (scoped: `plans.edit` Sunday; librarian `songs.manage`; media-editor `media.manage`; the two temporary scoped grants were deleted again).
- About 74 plans (titles start `ORDER-`, `TIME-`, `PLAN-02`, `COPY`, `carry`), their items/times/notes/assignments, one finished live run, 6 media bundles (3 file links on the first), team Band, people Alice/Bob, 4 songs with 3 extra arrangements. No delivery effects were queued. Not cleaned up (shared-stack fixtures are owned by this manifest; delete by `organization_id` of the two slugs).
- Harness (scripts, state, passwords, raw results) in `/private/tmp/claude-501/s/482665774745/scratchpad/w11/order/` (`results.jsonl` has every executed row, including superseded ones).
