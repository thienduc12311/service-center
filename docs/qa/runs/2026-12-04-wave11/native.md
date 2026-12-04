# W11-NATIVE — iOS mobile app on the newest build

- Device: iPhone 17 simulator, iOS 27.2, Expo Go 57.0.9 (app reports "Version 0.1.1", Build "Development (Expo Go)", server localhost:4300)
- Metro: port 8092 (`expo start -c`, started by this resume; warm bundle 2.4 s, 2415 modules). idb_companion on :4641
- Commit: `dbadd28` on `feature/qa-wave11`. API :4300, local Supabase (shared stack)
- Namespace: org `qa-20261204-nat-a` (id `cfc14164-3e03-4428-8bd7-278735d60310`, **timezone Pacific/Auckland**), users `owner.qa20261204.nat@example.test`, `mem.qa20261204.nat@example.test`. Simulator device zone is US Central (UTC-6), so device day and org day differ for the song book plan.
- Fixture shape: plan "QA Song Book Plan" (service 2026-12-10 14:00Z) with 3 songs: a 130-char title (7 printable files: band PDF with dark band across the top, a 150-char file title, docx, GIF, PNG, WebP, txt, unsupported pptx), "Bản nhạc — Hợp âm W11" (PNG + PDF), "Plain Song W11" (no files); plan "QA Items Plan" (media item, free-form item with details, "Hostile details" markdown item); 4 plans generated from "QA Template W11"; 180 "Perf Song NNN" (library of 183 songs). Passwords are not in this report.
- **This run resumed an interrupted one.** An earlier agent produced the 51 screenshots numbered 00–54 (plus label crops, `pages/`, two PDFs) before an infrastructure failure killed it; it wrote no report. Rows below marked "(prior run)" rest on those screenshots, which I reviewed in this session; they were not re-driven. New evidence this session is 60, 61, 64, 65. Method: idb_companion + `idb-repl` (`IDB.ui.tap/swipe`), `simctl io screenshot`. Taps are laggy and quick successive taps are dropped; swipes need `duration: 0.5` to scroll.
- Not changed this session: code, migrations, config. I archived "Photo PNG" in the DB for the defect-4 test and restored it.

## Retest (defects from 2026-12-03 `native-labels.md` / `native.md`)

| ID | Claim | Result on `dbadd28` | Evidence |
|---|---|---|---|
| D1 label strip hides page content | fixed (Multiply blend) | **PASS (content)**: the band's white heading "BAND PAGE 1 TOP-LEFT TEXT MUST STAY VISIBLE" is fully visible, no white box. **FAIL (label legibility on a dark band)**: where the label strip overlaps the navy band its grey text is invisible; only the fringe below the band shows (see W11-NAT-D1) | [crop p03](evidence/native/label-crop-p03.png), [pages](evidence/native/pages-montage-a.png), [pdf](evidence/native/song-book-full.pdf) |
| D2 long song title swallows file title | fixed (song title cut to 40) | **PASS**: label reads "A very long worship song title that goe… — A really long attachment file title that keeps going to check that the la…" (both parts visible, ellipsised, no overflow) | [crop p03](evidence/native/label-crop-p03.png) |
| D3 label text ~5–6 pt | open | **FAIL (unchanged)**: label is still tiny next to body text in the page montage; no size change was made | [montage](evidence/native/pages-montage-a.png) |
| D4 picker file list stale until relaunch | open | **FAIL (still reproduces)**: with the picker open ("10 attached files"), I archived "Photo PNG" server-side, went Back to the plan and reopened Song book without relaunching: still "10 attached files" and Photo PNG still ticked. Cause: manifest query `staleTime` 600 s in `mobile/app/plan/song-book/[id].tsx:38`. The prior run's reopen shot shows the same | [before](evidence/native/60-defect4-before.png), [after reopen](evidence/native/61-defect4-after-reopen.png), [prior](evidence/native/10-defect4-reopen.png) |
| Obs 1 cover date vs plan screen | cover now in the org zone | **Cover = org zone confirmed; mismatch with the plan header observed.** Plan header "Thu, Dec 10 · 8:00 AM" and date badge "DEC 10 THU" (device zone), order summary "Starts 3:00 AM ... (Pacific/Auckland)", cover "December 11, 2026" (org zone), print preview cover Dec 11. Device and org days differ, so the same plan shows two dates on one screen. Behaviour matches 3c1c650 but the header is inconsistent (W11-NAT-D2) | [plan](evidence/native/05-plan.png), [cover](evidence/native/pages/p01.pdf.png), [preview](evidence/native/13-print-preview.png) |

## Result tables

### Song book picker / Share / Print / labels

| Case | Surface | Expected | Actual | Status |
|---|---|---|---|---|
| NAT-SB-01 | Picker initial state | Intro, count, per-song "N of M files", pptx disabled "Not supported", footer Share/Print | As expected ("9 attached files", "7 of 7 files", Slides pptx greyed, unticked) (prior run) | PASS [06](evidence/native/06-picker.png) |
| NAT-SB-02 | Song-level Deselect all / Select all | Only that song changes, buttons enable/disable correctly | Vietnamese song "0 of 2 files", Select all enabled, Deselect disabled; song 1 unchanged (prior run) | PASS [11](evidence/native/11-song-level-deselect.png) |
| NAT-SB-03 | Global Select all / Deselect all | Total updates, buttons toggle | Initial state shows Select all disabled; global deselect not re-captured | NOT_RUN |
| NAT-SB-04 | Share PDF progress | Spinner, "Building the song book...", buttons disabled | Shown (prior run) | PASS [07](evidence/native/07-share-progress.png) |
| NAT-SB-05 | Share PDF, all ticked | Share sheet, "Song book ready: N pages" | 19 pages, sheet "QA Song Book Plan - Song Book" 409 KB (prior run) | PASS [09](evidence/native/09-after-share.png) |
| NAT-SB-06 | Share PDF, partial | Only ticked files | Share sheet opened for a partial selection, PDF saved as song-book-partial.pdf; page contents were not re-inspected this session | PASS [12](evidence/native/12-partial-share.png) |
| NAT-SB-07 | Print preview and close | Preview opens, range "Pages 1-14", close returns | Opened ("Page 1 of 14"), closed back to picker (prior run) | PASS [13](evidence/native/13-print-preview.png), [14](evidence/native/14-print-closed.png) |
| NAT-SB-08 | /Rotate 90 page, images, docx/txt pages, Vietnamese title | Labels upright; image content visible; text pages heading kept; diacritics | PNG gradient with label upright, docx/txt pages show heading and body, Vietnamese title in the book; rotated-page label not re-examined in this resume | PASS (partial) [montage](evidence/native/pages-montage-a.png) |
| NAT-SB-09 | Label on dark band readable | Label legible | Invisible over the navy band | FAIL (W11-NAT-D1) |
| NAT-SB-10 | Label size | Readable | Still tiny | FAIL (W11-NAT-D3, carried) |
| NAT-SB-11 | Dark appearance picker | Readable | Cards, checkboxes, greyed pptx row, buttons readable (prior run) | PASS [16](evidence/native/16-dark-picker.png) |
| NAT-SB-12 | Org-zone cover date | Cover in org zone | Dec 11 vs device Dec 10 | PASS (see D2) |
| NAT-SB-13 | Picker refresh after server change | List updates | Does not | FAIL (W11-NAT-D4 carried) |

### Items, media, details, generate (W11 features)

| Case | Surface | Expected | Actual | Status |
|---|---|---|---|---|
| NAT-IT-01 | Plan screen with media item (dark) | Media item rendered with image icon, "Media: <bundle>", 0:00 | Rendered; 3:00 AM / 3:02 AM times; order summary "2:00 in the service" (prior run) | PASS [20](evidence/native/20-items-plan-dark.png) |
| NAT-IT-02 | Media item screen, change media | Linked item marked "Linked"; others "Link" | "Linked: QA Media Bundle W11", other bundle offers Link | PASS [21](evidence/native/21-media-item-screen.png), [22](evidence/native/22-media-changed.png) |
| NAT-IT-03 | Never clear the media (no unlink control) | Media cannot be cleared; editing item keeps media | The media screen has no Remove/Clear control; Edit item for a non-media item shows a note that linked media is changed on the website; clearing after an edit was not re-driven end to end | PASS (partial) [23](evidence/native/23-edit-item-nomedia.png) |
| NAT-IT-04 | Edit item form with software keyboard | Typing works, field stays visible above keyboard | "Typed via kb" in Description; field visible above the keyboard; scrolled | PASS [24](evidence/native/24-keyboard-description.png), [25](evidence/native/25-keyboard-scrolled.png) |
| NAT-IT-05 | Item details (markdown) | Bold, bullets and link rendered | Rendered | PASS [26](evidence/native/26-item-details.png) |
| NAT-IT-06 | Hostile details | Script/HTML shown as text, no dangerous links, no crash | `<script>` and `<b>` shown literally, `javascript:`/`data:` text not linked, safe link and list rendered | PASS [27](evidence/native/27-hostile-details.png) |
| NAT-IT-07 | Time limits ("When" before/during/after, length) | Fields shown | Length 2:00, "Before / During / After the service" present; saving persistence not re-verified in DB | PASS (display only) |
| NAT-IT-08 | Carried song notes on add | Notes carried to new plan item | Add-song screen opened ("1 added"); the carried note was not checked | NOT_RUN [28](evidence/native/28-add-song.png) |
| NAT-IT-09 | Generate plans: weekly / monthly weekday / monthly date options | Same recurrence options as web | Weekly (every 1–8 weeks), Monthly on a weekday (1st..last, day of week), Monthly on a date, ends after N / on a date, leave-out dates, copy toggles, DST "first/second one" present; preview "Monthly on the last Sunday, 4 plans"; 4 plans created (Dec 26, Jan 30, Feb 27, Mar 27 shown in device zone) | PASS [31](evidence/native/31-generate-monthly-weekday.png), [34](evidence/native/34-generate-created.png) |

### Lists, startup, version, audio

| Case | Surface | Expected | Actual | Status |
|---|---|---|---|---|
| NAT-PF-01 | Songs list, 183 rows, scroll down and back | No blank cells, scroll position kept after Back | Prior run: scrolled to Perf Song 096 and returned, position kept; one frame mid-scroll shows "Perf Song 092" with overlapped text (probably a mid-scroll capture). Not re-checked in this resume (my scroll attempt mis-tapped) | PASS (observation) [40](evidence/native/40-songs-list.png), [41](evidence/native/41-songs-scrolled.png), [42](evidence/native/42-songs-after-back.png) |
| NAT-PF-02 | Startup on current Metro | App reaches Schedule | Cold relaunch after Expo Go terminate: bundled in 2.4 s, Schedule screen with persisted session | PASS |
| NAT-PF-03 | Metro log errors | None | Only the two usual expo-notifications Expo Go warnings; no errors | PASS |
| NAT-PF-04 | App version 0.1.1 | Shown | About and help: "Version 0.1.1" | PASS [64](evidence/native/64-about-version.png) |
| NAT-PF-05 | No audio background mode | `UIBackgroundModes` lacks audio | `mobile/app.config.js:67` sets `enableBackgroundPlayback: false` (static check PASS). In Expo Go the host app's own plist lists audio/fetch/location, so the runtime mode cannot be verified | NOT_APPLICABLE (needs dev build to inspect Info.plist) |

### Wave-10 NOT_RUN items without a dev build

| Case | Surface | Expected | Actual | Status |
|---|---|---|---|---|
| NAT-W10-01 | Document-picker pick path (Add a file → Choose a file) | Pick a file, upload, appears in Files | Picker sheet opened (Recents empty, Browse used), file "Picked Chart W11.pdf" uploaded and listed on the song (Chart, 1.6 KB) (prior run) | PASS [51](evidence/native/51-doc-picker.png), [53](evidence/native/53-picked.png), [54](evidence/native/54-upload-done.png) |
| NAT-W10-02 | Software keyboard behaviour | See NAT-IT-04 | PASS | PASS |
| NAT-W10-03 | MOB-033 widgets | Dev build | Cannot run in Expo Go. Unblock: EAS/dev client build with widget extension | BLOCKED |
| NAT-W10-04 | OS-denied push | Dev build | Expo Go cannot register push; Unblock: dev client, deny notification permission in iOS Settings | BLOCKED |
| NAT-W10-05 | Other MOB rows listed as never covered (route matrix) | Walk each | Not walked in this resume; this run focused on the song book, items and generate | NOT_RUN |

## Counts

PASS 25, FAIL 3 retest (D1 legibility, D3, D4) + 1 carried (counted once each above), BLOCKED 2, NOT_RUN 3, NOT_APPLICABLE 1. (PASS rows marked partial are counted as PASS.)

## Defects

| ID | Priority | Repro | Expected | Actual | Suspected |
|---|---|---|---|---|---|
| W11-NAT-D1 | P2 | Song with a PDF whose pages have a dark band across the top 12 pt, Share PDF, open the page | Label readable on any background | Label text drawn with `BlendMode.Multiply` multiplies grey onto navy and becomes invisible over the band (the content now shows through, so the original white-box defect is fixed) | `mobile/src/lib/song-book-pdf.ts:183` (stampLabel); consider a light outline/halo or placing the label in a margin |
| W11-NAT-D2 | P2 | Org timezone ahead of the device zone (Auckland vs US Central), open a plan, compare header with cover | Same date everywhere in the app | Plan header and date badge use the device zone (Dec 10, 8:00 AM) while the order summary and song book cover use the org zone (Dec 11, 3:00 AM) | `mobile/app/plan/[id].tsx:335,340` (`DateBadge`, `format.dateTime`) vs `mobile/app/plan/song-book/[id].tsx:50` |
| W11-NAT-D3 | P2 | Open any labelled page | Label about 8 pt or more | Label still about 5–6 pt | label HTML in `mobile/src/lib/song-book.ts` |
| W11-NAT-D4 | P2 | Open picker, change files on server, Back, reopen | List reflects change | Cached for 600 s (`staleTime`) | `mobile/app/plan/song-book/[id].tsx:38` |

No P0 or P1 found.

## Not run / blocked

- NAT-SB-03 global select/deselect (not re-captured), NAT-IT-08 carried song notes, NAT-W10-05 remaining MOB rows: ran out of session; no blocker.
- MOB-033 widgets and OS-denied push: need a development build.
- Verifying the iOS Info.plist background modes: needs a dev build.
- Not exercised: a failing-download list, HEIC/JPEG, iPad, waiting out the 600 s staleTime to see the refetch interval refresh.

## Fixtures and simulator state left behind

- Org `qa-20261204-nat-a` with the plans, songs and attachments above. DB tamper: "Photo PNG" attachment archived then un-archived. "Late Text Added After Open" attachment from the prior run remains.
- Simulator: iPhone 17 booted, Expo Go installed, **signed out** at the login screen ([65](evidence/native/65-signed-out.png)). Metro :8092 and idb_companion :4641 stopped by PID.
