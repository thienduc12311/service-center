# Song book picker on iOS

Environment: iPhone 17e simulator, iOS 27.2, Expo Go 57.0.9. Metro on port 8095 against the backend on :4731 and local Supabase. Signed in as it@graceaogchurch.com. The simulator is headless (no Simulator.app), so taps, swipes and typing were driven with `idb_companion` plus `idb-repl` (`IDB.ui.tap/swipe/text`); screenshots came from `simctl io`. Fixture "QA Song Book Native", built through the API: song 1 (long title, chart) has PDF, PNG (song), docx, txt (arrangement), GIF, pptx (plan item); song 2 (no chart) has WebP, PDF, docx (song/arrangement) and pptx (item); song 3 has a chart and no files. The WebP and GIF are 1x1 pixels (blank white), so their pages prove conversion and placement but not image content. The PNG is a 120x80 gradient.

| Flow | Result | Evidence |
| --- | --- | --- |
| Plan screen quick action | "Song book" (music icon) is shown between Live and Plan chat. | [plan](evidence/native/01-plan.png) |
| Initial state | Intro text, "8 attached files will be added", Select all disabled / Deselect all enabled. Song 1 shows "5 of 5 files"; pptx is greyed, unticked, "Not supported ... Cannot be added to a PDF". Footer has Share PDF and Print. | [top](evidence/native/02-picker-top.png) |
| Long title, scroll, footer | The 130-character title wraps over 4 lines with no overflow. Footer stays pinned while scrolling. Song 2 shows the amber "No chord chart" note and "3 of 3 files"; song 3 shows "No attached files." | [scroll](evidence/native/03-scroll-1.png) |
| Per-song Deselect all, tick one file | Song 2 Deselect all gave "0 of 3 files" (Deselect disabled, Select all enabled) and left song 1 ticked. Ticking WebP gave "1 of 3". Ticking Word doc raised the total to 7. | [deselect](evidence/native/04-song2-deselect.png), [tick](evidence/native/05-song2-tick-webp.png), [total](evidence/native/06-top-total-10.png) |
| Global Select all / Deselect all | Deselect all gave "0 attached files will be added", every song "0 of N" and Deselect all disabled. Select all restored 8 and disabled itself. Share PDF stays enabled with 0 files (charts only). | [deselect](evidence/native/07-global-deselect.png) |
| Share PDF, all 8 files ticked | Spinner and "Building the song book..." shown, no red box, share sheet opened ("QA Song Book Native - Song Book.pdf", 150 KB), after dismiss "Song book ready: 13 pages." and the temp folder was removed. PDF checked below. | [progress](evidence/native/09-share-progress.png), [sheet](evidence/native/10-share-after.png), [ready](evidence/native/12-after-dismiss.png), [pdf](evidence/native/song-book-full.pdf) |
| Share PDF, partial (GIF + txt only) | 6 pages: cover, song 1 chart, GIF, txt page, song 2 placeholder page, song 3 chart. Sheet and "Song book ready: 6 pages." shown. | [selection](evidence/native/13-partial-selection.png), [ready](evidence/native/15-partial-ready.png), [pdf](evidence/native/song-book-partial.pdf) |
| Print | iOS print preview opens with "Pages 1-6"; closing with X returns to idle with no message or error. | [preview](evidence/native/16-print-preview.png), [after](evidence/native/17-print-dismissed.png) |
| Dark appearance | Cards, buttons, text and the greyed row read correctly. | [dark](evidence/native/19-dark-top.png) |
| Metro logs | Only the usual expo-notifications Expo Go warnings and `Bundled ... mammoth/lib/index.js (86 modules)` (lazy load). No TextDecoder/Buffer/pdf-lib/mammoth errors or "could not be added" warnings. | none |

## Full-book PDF order (13 pages, page images in evidence/native/pdf-pages/)
1 cover, landscape 792x612, single page, no blank trailing page. 2 song 1 chart. 3 GIF (portrait, blank 1px). 4 txt page ("... - QA Text notes", both lines). 5 docx text page (paragraphs one and two read by mammoth). 6 PNG, landscape, centred. 7-8 two-page PDF in order. 9 song 2 docx text page. 10-11 song 2 PDF. 12 song 2 WebP (blank 1px, converted). 13 song 3 chart. Song 2 has no chart page. pptx files were skipped silently from the picker (never selectable). No file was reported as unable to be added.

## Blockers
- No Simulator.app; interaction relied on idb-repl. `IDB.ui.text` drops characters and ignores backspace unless typed one character at a time with delays.
- Not run: Save to Files from the share sheet (the PDF was copied from the app's Caches/.../song-books folder while the sheet was open instead); iPad layout; a failing-download case so the "files that couldn't be added" list was not exercised; a real HEIC/docx corrupt file; Vietnamese locale.
- My attempt to untick the txt file in the first run missed, so the first share included all files. The per-song ordering still checked out; the second share covered a partial selection.

## Defects
None blocking. Observations:
1. Cover date can differ from the plan screen (low). Plan screen shows "Tue, Dec 8 10:50 PM" (device time zone) but the cover prints "December 9, 2026". `mobile` -> shared `serviceSongBookCover` (`packages/shared/src/lib/service-song-book.ts` line ~78) formats `plan.service_date` with `formatCalendarDate`, which takes the UTC date of an instant; an evening service in the Americas lands on the next day. Repro: plan with a service time after about 19:00 in America/Toronto (or the device zone), open Song book, Share PDF, read page 1. Needs checking against the web export, which uses the same code.
2. A song with no chart and no ticked file gets a placeholder page "No chord chart has been added for this song." (page 5 in the partial PDF). This follows the code comment in `mobile/src/lib/song-book-pdf.ts` (`!song.hasChart && appended === 0`), so it looks intended, but it differs from the test brief ("song 2's ticked files with no chart page" only holds when at least one file is ticked).
3. "N of M files" counts only printable files (song 1 reads "5 of 5" with 6 attached); the unsupported pptx is not counted. Probably intended, noted for wording review.
