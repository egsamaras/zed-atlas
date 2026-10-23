# Release plan: v12 to v14 and the licences (the user's end review)

Status: committed before any release change, as each package's plan was. Written by Claude, 2026-10-23.

## 1. The user's decisions (2026-10-23, quoted)

- On packages 10 to 13, after the end review: **"I reviewed it. It looks good."**
- Asked whether to merge `package-13` into `main`, tag v12 to v14, republish the artifact, and adopt the licences as
  proposed or keep them pending: **"Yes as proposed."**

So the user approves the four packages as reviewed. No flagged decision is changed. The licences of A37's L2, L3, L4 and
L16 are adopted as proposed: MIT for the code ("Copyright (c) 2026 Stratos Samaras"), CC BY 4.0 for the documents and
the project's own data with the stated exceptions, and `CITATION.cff`. Package 10's D22 is fulfilled: the user reviewed
before any merge, tag or republish.

## 2. What changes (one release change, on `package-13`, then `main` fast-forwards to it)

1. **The licence adoption: SPEC B.2 item 70's list.** These lines change:
   - `NOTICE.md`'s status block and its "(proposed)" markers;
   - `CITATION.cff`'s header comment;
   - `CHANGELOG.md`'s status;
   - the documents' licence lines;
   - the handouts' footers, together with D13-8's fixed footer in `test/docs.test.mjs`;
   - SPEC §1.1's Documents bullet, §4.3's two licence rows and its vendored-code and `NOTICE.md` bullets, and B.1 items
     106 and 130;
   - the README's package 13 section and its in-place lines 5, 1128 and 1175;
   - `docs/offline.md`'s section 1 sentence.

   In short: every line of a current-status statement that calls the licences proposed.
2. **The release status.** Statements of current status that call packages 10 to 13 unreleased, awaiting the user's
   review, or untagged now say what happened:
   - The four packages were merged into `main` on 2026-10-23.
   - Tags v12, v13 and v14 were placed on `5227a32`, `89d2ead` and `56679e3`.
   - The artifact was republished with v14's page; v12 and v13 were tagged but not published separately.
   - Package 13 changed no page, so it is merged and untagged, as A30's fix was.
3. **What is NOT edited.**
   - Historical records stay as written: SPEC A34 to A37, the plans, `docs/methods-review.md`'s pasted reports,
     findings and dispositions, and the CHANGELOG's per-version text where it describes what was true then. Each says
     what was true when it was written. Where a reader could take one as current, one dated pointer line is added
     (for example, at the head of `docs/methods-review.md` and at the end of A37): "Adopted by the author on
     2026-10-23 (A38)."
   - README lines 64-493 and 961-1009, and the frozen and engine files, as always.
   - No line is inserted or deleted before README line 1192, so the citation ledger moves nothing.
4. **A38**, a new SPEC record: "Release: the user's end review (2026-10-23)". It records:
   - the two quotes;
   - the decisions taken;
   - what changed and what was left as history;
   - the tags and the republish;
   - the checks.

   `tools/spec-check.mjs` gains `["A38", "release"]` in `DECISION_RECORDS`, edited in place.
5. **D13-11's fixture.** If any README line in 1-1191 other than the 7 in-place lines changes, `test/fixtures/p13-readme.json`
   is refreshed under the rule package 13 set for its successors (its plan's section 8.2: protected ranges unchanged,
   numbers only), and A38 records the refresh.

## 3. Rules

Package 13's reading rules apply in full:
- no held-out file, `src/app.js` (grep only through the filter) or built page is opened;
- README 64-493 and 961-1009, K4 surfaces and protected lines are never printed;
- documents are read through the strict printer, and withheld lines are left alone.

Every held-out-adjacent read is logged in one exposure entry (55) at the end.

## 4. Checks before the merge

- spec-check 17 of 17.
- `node --test test/docs.test.mjs` 13 of 13, and `npm test` once.
- The engine check.
- A search for "propos" leaves only historical records and the pointer lines.
- R-H reviews the changed lines for held-out content. A licence reviewer reviews the adoption wording ("by an AI agent;
  not legal advice").

## 5. After the checks (the orchestrator)

- Fast-forward `main` to `package-13`.
- Tag v12, v13 and v14 (annotated).
- Push `main`, `package-13` and the three tags after the visibility check. The repository stays private: making it
  public is not part of this release.
- Republish the artifact (https://claude.ai/artifact/TePLbBfucTKi6S8bi7rTx6) with `dist/index.html`. It is v14's page,
  byte-identical to `56679e3`'s.
- Update the concept note's status table and the outreach drafts' status note.
