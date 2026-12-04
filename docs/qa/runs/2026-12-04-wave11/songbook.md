# W11-SONGBOOK: song book export (web), page labels, cover date, chart codes, song library

- Package: W11-SONGBOOK (QA wave 11, retest round). Tester: Sonnet QA agent.
- Commit under test: `dbadd28` on `feature/qa-wave11` (frozen). API :4300, web :5190 (Vite), shared local Supabase. No code, migration or config changes; no restarts; delivery worker not run.
- Browser: my own headless Chromium (Playwright, isolated user-data-dirs under the scratchpad). Browser zones used: America/Toronto, Asia/Ho_Chi_Minh, Pacific/Honolulu; viewports 1280x900 and 390x844; English and Vietnamese UI. PDFs split with pdf-lib and rendered with `qlmanage -t` (1000/1800/2400 px; each zoom render was checked against its page number).
- Namespace: org `qa-20261204-sbk-a` (id `202f9410-c6a9-4aee-9921-7d5e73b2ffde`, timezone America/Toronto), users `{owner,sched,member,scoped,outsider}.qa20261204.sbk@example.test` (owner / scheduler / member legacy / member scoped / no membership). Passwords stay in the scratchpad (`w11/sbk/passwords.json`).
- Fixtures: plan **QA SBK Plan A** (draft, `service_date` 2026-12-21T03:30:00Z = 22:30 on Dec 20 in Toronto) with six song items:
  S1 "S1 Band Overlap" (chart; band PDF, 2-page PDF, arrangement PNG); S2 a 148-character Vietnamese/English song title (chart; 2-page PDF with a 187-character file title, band PDF); S3 Vietnamese title with diacritics (chart; 4-page rotated PDF R90 / landscape / R180 / R270, band PDF titled "Ưu điểm Đờ Ơn"); S4 images, no chart (PNG, WebP, GIF, JPEG); S5 documents (chart; .txt, Word .docx on the plan item, in-app document, unsupported .pptx, corrupt "PDF"); S6 no chart, no files. The band PDF's page 1 has a dark navy band plus white text across the top 50pt, page 2 has a yellow 12pt band with red text in the top-left corner. Plan "QA SBK Plan Many (40 songs)" (published, 40 charts, lengths 0). Plan "QA SBK Plan Published (member)" (S1). Later I added a leaders-only PDF to S1 and other song/library fixtures (listed at the end).

## Retest (earlier defects and observations against `dbadd28`)

| ID | Earlier finding | Status on `dbadd28` | Evidence |
| --- | --- | --- | --- |
| 12-03 web N1 | global vs per-song Select all / Deselect all button variants at 390px | PASS. Both are the same outlined secondary buttons at 390px; the per-song pair sits to the right of the song title (or on its own row for a long title) and reads as buttons. No horizontal overflow (scrollWidth 390). | [modal-390.png](evidence/songbook/modal-390.png) |
| 12-03 web N2 | disabled .pptx row contrast | PASS. Title and details use slate-500 (about 4.8:1) and "Cannot be added to a PDF" is an amber 12px line, all legible. | [modal-390-pptx.png](evidence/songbook/modal-390-pptx.png) |
| 12-03 web N3 | copied PDF / image pages carry no label | PASS. Every copied-PDF page and every image page carries exactly one "<song> — <file>" label at the displayed top-left (page content stream shows one label XObject per PDF page, image + label on image pages); none on cover, chart and text pages. | [all-sheet.png](evidence/songbook/all-sheet.png), [labels zoom](evidence/songbook/all-labels-zoom.png), [zoom 2](evidence/songbook/all-labels-zoom2.png) |
| 12-03 web N4 | cover lists "0:00" lengths | UNCHANGED, observation only. Songs with a real length show "4:00"; songs with length 0 (the 40-song plan) show "0:00". Not a regression. | [many-sheet.png](evidence/songbook/many-sheet.png) |
| 12-03 web "Not covered": Vietnamese copy | PASS. Modal, header button, warning notice and the cover ("20 tháng 12, 2026") are in Vietnamese; export file is `QA SBK Plan A - Sách bài hát.pdf`. | [modal-vi.png](evidence/songbook/modal-vi.png), [vi-cover.png](evidence/songbook/vi-cover.png), [plan-vi-after.png](evidence/songbook/plan-vi-after.png) |
| 12-03 web "Not covered": modal while manifest loading / failed | PASS with a note (see D2). Loading: modal shows the spinner and Export is disabled until the manifest arrives, then enables. Failed (HTTP 500): red "Service Center is having trouble..." notice, Export disabled; reopening after recovery works. No retry button inside the modal. | [modal-loading.png](evidence/songbook/modal-loading.png), [modal-failed.png](evidence/songbook/modal-failed.png) |
| 12-03 web "Not covered": many songs | PASS. 40 songs, 6 cover pages (7 songs each, "Song order continued"), 40 chart pages, 46 pages, 26 KB, built in about 0.5 s. | [many-sheet.png](evidence/songbook/many-sheet.png) |
| 12-03 web "Not covered": large files | NOT_RUN. Only small fixtures; no multi-MB scan or 25 MB file. | |
| 12-03 web "Not covered": warning clears on next export | PASS. After the first export (corrupt PDF ticked) the amber notice "This attached file could not be added ... Corrupt PDF (S5 Text Docs)" shows; after a second export with that file unticked the notice is gone (and stays gone after a third export, nothing ticked). | [second-after.png](evidence/songbook/second-after.png), [all-after.png](evidence/songbook/all-after.png) |
| 12-03 web-labels N1 | plan page header formats `service_date` in the browser zone, cover uses the org zone | **STILL FAILS, filed as W11-SBK-D1.** Browser in Asia/Ho_Chi_Minh: plan header "Monday, December 21, 2026" and the DEC/21 tile, cover "December 20, 2026". `dbadd28` did not touch `PlanWorkspaceHeader.tsx`. | [plan-header-hcm.png](evidence/songbook/plan-header-hcm.png), [tz-hcm-cover.png](evidence/songbook/tz-hcm-cover.png) |
| 12-03 web-labels N2 | long cover song title runs under the key badge | NOT REPRODUCED with a 148-character title (it wraps to two lines and the badge sits right of the text). A minor cosmetic remains on the cover: the key badge touches the end of a short title ("S1 Band OverlapG") while it has a gap on other rows. Observation O3. | [cover-rows-zoom.png](evidence/songbook/cover-rows-zoom.png), [cover-rows-zoom-right.png](evidence/songbook/cover-rows-zoom-right.png) |
| 12-03 web-labels N3 | label uses the plan item title, not the library title | UNCHANGED, observation (consistent with the rest of the plan UI). | |
| 12-03 web-labels N4 | label legibility | PARTLY FAILS, filed as W11-SBK-D3. See the band test below: the label is no longer an opaque box, but because it is drawn with Multiply, grey text on a dark page band is almost invisible. | [all-labels-zoom.png](evidence/songbook/all-labels-zoom.png) |
| 12-03 native-labels defect 1 (web side) | opaque white strip hides top-left page content | PASS. Navy band with white text (page 4, 11, 18) and yellow band with red text in the top 12pt (pages 5, 12, 19) are fully visible; the label strip adds no background. On the rotated fixture the red square under the label still shows. | [all-labels-zoom.png](evidence/songbook/all-labels-zoom.png), [zoom 2](evidence/songbook/all-labels-zoom2.png) |
| 12-03 native-labels defect 2 (web side) | long song title swallows the file title | PASS. A 148-character song title is cut to 40 characters + "…" and the file title follows: "Chúa Là Tình Yêu Đời Đời Ơn Phước Ướt Ư… — Band PDF"; a 187-character file title is itself ellipsized at about 468pt, one line, inside the page. Text-page headings keep the full title. | [all-labels-zoom.png](evidence/songbook/all-labels-zoom.png) |
| 12-03 native-labels defect 3 | label very small | Not retested (native). On web the label is 8pt, readable in renders. | |
| W10-FGH-D1 | empty song PATCH returned 404 | PASS (200). | api1 run |
| W10-FGH-D2 (= CD-D6) | delete of an in-use song/arrangement returned 400 "Referenced record does not exist" | PASS. 409 `song_in_use` / `arrangement_in_use`; web shows "This song is still used in a plan or a song book, so it can't be deleted. Remove it from those first, or archive it instead." | [song-delete-referenced.png](evidence/songbook/song-delete-referenced.png) |
| W10-FGH-D3 | transposition: flat keys spelled sharp, invalid `to` accepted, slash bass dropped | PASS. G to F gives `[F] [Bb/D] [C7] [Dm]` (Bb not A#); `to=H` and `to=Xyz` return 422; slash bass kept; an unusual chord (`A#m7b9#11`) transposes to `Abm7b9#11` (valid, no text lost); `semitones=20` 422. | api1 run |
| W10-FGH-D4 | deleting a song a songbook lists returned 204 and cascaded | PASS. 409 `song_in_use` (message names plans and song books), songbook item retained; delete succeeds after the songbook is removed. | api2 run |

## Results by case group

Status key: PASS / FAIL / BLOCKED / NOT_RUN / NOT_APPLICABLE. Actor `owner` unless stated.

### A. Export modal and picker (web)

| Case | Actor | Surface | Expected | Actual | Status |
| --- | --- | --- | --- | --- | --- |
| A1 default selection, everything ticked | owner | web, 1280px | 15 files counted; unsupported .pptx disabled and unticked; export builds the whole book | "15 attached files will be added"; 28 pages: cover, 6 song blocks, labelled copies of every PDF/image, text pages for .txt/.docx/in-app doc; pptx and corrupt PDF skipped with a warning notice | PASS |
| A2 partial selection | owner | web | unticked files absent, order kept | 23 pages (28 minus S1 2-page PDF, arrangement PNG, WebP, .txt) | PASS |
| A3 nothing ticked | owner | web | every song still present | 7 pages: cover, 4 charts, "No chord chart has been added for this song." pages for S4 and S6 | PASS |
| A4 modal chrome at 390px | owner | web | bottom sheet, no overflow, pinned footer | as expected | PASS |
| A5 plan with no attachments | owner | web | modal opens, export works | no counter or select buttons shown, export gives cover + charts | PASS |
| A6 many songs | owner | web | see retest | 46 pages in 0.5 s | PASS |
| A7 manifest loading | owner | web | Export disabled | disabled until loaded | PASS |
| A8 manifest failed | owner | web | error shown, nothing exports | error shown, Export disabled, no retry in the modal | PASS (see D2) |
| A9 warning notice clears | owner | web | see retest | cleared | PASS |
| A10 Vietnamese UI | owner | web | translated modal, notice, cover | translated | PASS |
| A11 large files | owner | web | export copes with multi-MB files | not exercised | NOT_RUN |
| A12 HEIC / encrypted PDF / Markdown file | owner | web | skipped or converted cleanly | not exercised | NOT_RUN |

### B. Page labels

| Case | Actor | Surface | Expected | Actual | Status |
| --- | --- | --- | --- | --- | --- |
| B1 label exactly once on copied-PDF and image pages | owner | PDF | one label | one label XObject on each PDF page, image + label on each image page | PASS |
| B2 no label on cover / chart / text pages | owner | PDF | none | none; text pages keep their own bold heading | PASS |
| B3 /Rotate 90, 180, 270 and landscape pages | owner | PDF | label upright at the displayed top-left | upright at the displayed top-left on all four (page structure preserved: rotations 90, 0, 180, 270) | PASS |
| B4 does not hide content (dark band + white text) | owner | PDF | content shows | content fully visible | PASS |
| B5 does not hide content (yellow 12pt band, red text) | owner | PDF | content shows | content fully visible; label sits just under the band | PASS |
| B6 label legible on a dark band | owner | PDF | label readable | grey label nearly invisible on the navy band (Multiply) | FAIL (D3) |
| B7 long song title, file title visible | owner | PDF | file title visible | song part shortened to 40 characters, file title visible | PASS |
| B8 very long file title ellipsizes inside the page | owner | PDF | one line, no overflow | ends with "…" at about 468pt | PASS |
| B9 Vietnamese diacritics (song, file title) | owner | PDF | all marks render | "Chúa Là Tình Yêu — Hợp âm Ơn Ướt — Bản nhạc — Hợp âm", "Ưu điểm Đờ Ơn" render fully | PASS |
| B10 PNG, WebP, GIF, JPEG image pages | owner | PDF | image placed below the label, one page each | as expected | PASS |
| B11 .txt, Word, in-app document pages | owner | PDF | text page with heading, text intact (Vietnamese included) | as expected | PASS |
| B12 corrupt PDF skipped, rest of book intact | owner | PDF | warning, no page | warning "Corrupt PDF (S5 Text Docs)", no page | PASS |
| B13 unsupported .pptx | owner | modal | disabled, "Not supported" | as expected, not in the book, no warning (never selectable) | PASS |
| B14 crop boxes, EXIF-rotated images, printed output on paper | owner | PDF | not covered earlier | not exercised | NOT_RUN |

### C. Cover date and zones

| Case | Actor | Surface | Expected | Actual | Status |
| --- | --- | --- | --- | --- | --- |
| C1 evening service 22:30 Toronto (03:30Z next UTC day), browser in Toronto | owner | cover + plan header | both "December 20, 2026" | cover Dec 20; header "Sunday, December 20, 2026" | PASS |
| C2 same instant, browser in Asia/Ho_Chi_Minh | owner | cover vs plan header | same day on both | cover "December 20, 2026" (org zone); header "Monday, December 21, 2026" | FAIL (D1) |
| C3 same instant, browser in Pacific/Honolulu | owner | cover vs plan header | same day | both Dec 20 | PASS |
| C4 Vietnamese cover date format | owner | cover | "20 tháng 12, 2026" | as expected | PASS |
| C5 DST change, zone east of UTC with morning service | owner | cover | not covered | not exercised | NOT_RUN |

### D. Permissions

| Case | Actor | Surface | Expected | Actual | Status |
| --- | --- | --- | --- | --- | --- |
| D1 org member (legacy) exports a published plan | member | web | allowed or denied per policy | Export button present, book downloads | PASS (recorded as policy: every org member can read plans and the manifest, even drafts) |
| D2 scoped member and scheduler | scoped, sched | API + web | same | manifest 200, export works | PASS (same note) |
| D3 leaders-only file | member | API manifest | file not offered | owner's manifest lists it, member's does not (0 occurrences) | PASS |
| D4 user with no membership | outsider | API | denied | 403 `forbidden` on the plan and its manifest, 403 on file download | PASS |

### E. Song library, charts, imports, gated routes (retest of the FAIL rows)

| Case | Actor | Surface | Expected | Actual | Status |
| --- | --- | --- | --- | --- | --- |
| SONG-01 (create, CCLI, empty PATCH 200, notes, stale 409, blank title 422, member read 200 / write 403 / delete 403, accent-insensitive search "on phuoc", pagination, absurd `page` 422, key filter + sort, archive hides from the active list, restore, delete referenced 409, delete unknown 404, UI delete-referenced message) | owner, member | API + web | all as expected | 17 of 17 sub-checks passed | PASS (was FAIL) |
| SONG-02 (create, bpm 400 gives 422, promote default, stale 409, labeled key, duplicate preview + commit, archive/restore, delete referenced 409, delete unused 204) | owner | API | as expected | 10 of 10 passed | PASS (was FAIL) |
| SONG-03 (merge preview + commit, same song 422, bulk preview + commit + replay, stale rows 409, empty patch 422, member 403) | owner, member | API | as expected | all passed; loser song readable after merge (merged marker) | PASS |
| CHART-01 API (transposition, invalid keys, ranges, numbers notation, stale arrangement save) | owner | API | see W10-FGH-D3 | passed | PASS (was FAIL) |
| CHART-01 UI: dirty Back asks "Leave without saving this chart?"; stale save shows "This arrangement changed since you opened it. Nothing was saved" and keeps the edited text | owner | web | as expected | as expected | PASS |
| CHART-01 chart codes (29697dc): section headings VERSE 1 / CHORUS / BRIDGE / TAG / OUTRO MELODY, `{ notes }`, `{{ }}`, `<b> <i> <u>`, `<t>`, COLUMN_BREAK, PAGE_BREAK, TRANSPOSE KEY +2, REDEFINE KEY -2 | owner | editor preview + PDF | recognised, not printed as lyrics; transposed chords A D print as B E; PAGE_BREAK starts page 2 | exactly that (`TRANSPOSE KEY A` is not a valid code and prints as text, as designed) | PASS ([chart-codes-sheet.png](evidence/songbook/chart-codes-sheet.png)) |
| CHART-02 plan vs library chart, reader shift, native PDF | | | | only the web song-book chart pages were checked against the library chart; reader shift and native not covered | NOT_RUN |
| IMPORT-01 (CSV with BOM, quoted/newline cell, blank title row flagged error, possible-duplicate rows `unresolved`, bad mapping 422, member 403, scheduler cannot import People 403, save, idempotent re-save returns same job, commit, retry creates no extra rows, history lists the job) | owner, sched, member | API | as expected | passed; observation O1 | PASS |
| IMPORT-02 AI/text import | | | | no such path exists in backend or web (removed feature, per the plan) | NOT_APPLICABLE |
| GATED-01 web: `/songbooks`, `/songbooks/abc` redirect to `/songs`; mobile: no songbook route under `mobile/app`; dormant API create 201, member create 403, member list 200, song delete refused while a songbook uses it | owner, member | web + API | as expected | as expected | PASS (was FAIL) |
| f49da10 combobox (plan item editor, "A person" leader list, 54 options): wheel scroll rises steadily (80..640), modal itself does not scroll, ArrowDown moves the highlight, a still pointer does not steal it | owner | web | no jumping | no jumping | PASS |

Counts by table row (grouped rows count once): PASS 38, FAIL 2 (B6, C2), NOT_RUN 5 (A11, A12, B14, C5, CHART-02), BLOCKED 0, NOT_APPLICABLE 1 (IMPORT-02).

## Defects

**W11-SBK-D1 (P2): plan page header shows the service day in the browser's zone, the song book cover in the organization's zone.**
- Repro: org zone America/Toronto, plan `service_date` 2026-12-21T03:30:00Z, open the plan in a browser set to Asia/Ho_Chi_Minh, compare the header with the exported cover.
- Expected: one day everywhere (December 20, the day the service happens in the org zone). Actual: header "Monday, December 21, 2026" and the DEC / 21 tile; cover "December 20, 2026".
- Suspected: `frontend/src/components/plan/PlanWorkspaceHeader.tsx:86` (`DateTile value={plan.service_date}`) and `:98` (`format.date(plan.service_date, 'long')`), neither passes the org `timeZone` that `PlanDetailPage.tsx:305` already computes. Unchanged by 3c1c650/dbadd28 (first filed as 12-03 web-labels N1).

**W11-SBK-D2 (P2): a failed manifest blocks the whole export and the modal has no retry.**
- Repro: make `GET /plans/:id/rehearsal-manifest` fail (I blocked it with a 500 in the browser), click Export song book.
- Expected: a Retry in the notice, or allow exporting charts only. Actual: error notice, Export disabled; the only way forward is Cancel and reopen (reopening worked once the endpoint recovered). A plan with no attached files cannot be exported during a manifest outage.
- Suspected: `frontend/src/components/plan/SongBookExportModal.tsx` (`ready = manifest.isSuccess`, `ErrorNotice` with no retry action).

**W11-SBK-D3 (P2): labels vanish on dark page areas.** dbadd28 draws the strip with Multiply to stop it covering content. Grey text multiplied onto a dark navy header is nearly invisible, so pages whose top-left is a dark band lose their identifying label.
- Repro: PDF whose page starts with a dark band (fixture `band.pdf` page 1), export; render pages 4, 11, 18 of [all.pdf](evidence/songbook/all.pdf).
- Expected: label readable on any background (the earlier report already flagged this trade-off for native). Actual: "S1 Band Overlap — Band PDF" is a dim shadow under the band's own text.
- Suspected: `frontend/src/lib/chart-export/song-book.ts` `stampLabel` (`blendMode: Multiply`), label colour in `frontend/src/lib/chart-export/text-pdf.ts` `labelPdfBytes`. On web the strip has no opaque background anyway (pdf-lib draws text only), so Multiply is unnecessary on web; a normal blend with a dark/white outline or a small light pill would stay readable.

## Observations (not filed)

- O1: song `default_key` is free text up to 8 characters on create (`musicalKey` in `packages/shared/src/schemas/common.ts:52`): "H" and "Xyz" were accepted and stored (via POST /songs and CSV import), while the chart endpoint rejects the same values as `to`. Not part of this package; worth a product call.
- O2: every org member, including a scoped member, can read draft plans and export them. Looks like the existing read policy; recorded so it is a conscious decision.
- O3: on the cover, the key badge abuts the end of a short song title in the first row; spacing varies between rows in the QuickLook render.
- O4: the modal was captured mid close-animation in some screenshots (faded); no functional issue.
- The browser logs `Song book: an attached file could not be read TypeError ... 'Pages'` (console warning) for the corrupt PDF; handled, user sees the notice.

## Not run / blocked

- Large files (multi-MB scans, files near 25 MB), HEIC, encrypted PDFs, PDFs with non-zero crop boxes, EXIF-rotated images, paper output: not exercised.
- DST change and east-of-UTC morning services for the cover date.
- CHART-02 reader shift / native PDF, native label retests (iOS simulator was not in scope); mobile defects 3 and 4 from the 12-03 native report.
- Wide-screen and dark-theme modal re-checks (covered on 12-03, unchanged code).
- IMPORT-02 not applicable (no AI import path present).

## Fixtures left in place

Org `qa-20261204-sbk-a` with: users owner, sched, member, scoped, outsider (outsider has no membership); plans "QA SBK Plan A" (draft), "QA SBK Plan Many (40 songs)", "QA SBK Plan Published (member)", "QA SBK ref plan"; 6 fixture songs plus "Many Song 01..40", "Lib Song Ơn Phước" (with Acoustic arrangements, labeled key), "Chart Probe", "Codes Song", "Merge Winner" (loser merged in), "Bulk A/B", "Imp Good One/Two", "Key H song", "Key Xyz song", Import-preview-only rows (nothing committed except Imp Good), a team "QA SBK Team" and 45 people "PersonNN Combo"; a leaders-only PDF on S1. Scripts and fixture files: `/private/tmp/claude-501/s/482665774745/scratchpad/w11/sbk/`. Evidence: `docs/qa/runs/2026-12-04-wave11/evidence/songbook/`.
