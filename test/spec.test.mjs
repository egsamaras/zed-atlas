// test/spec.test.mjs: S-1, the spec completeness check (SPEC §7.8). It runs the 17 items of tools/spec-check.mjs, one
// subtest per item, and prints what each item finds missing. It never prints a held-out value: item 15 names row ids only.
import { test } from "node:test";
import assert from "node:assert/strict";
import { runItems } from "../tools/spec-check.mjs";

test("S-1. spec completeness: SPEC.md states every constant, parameter, row, file, licence, event, member, test and rule (SPEC §7.8, 17 items)", async (t) => {
  const results = await runItems();
  assert.equal(results.length, 17, "17 items");
  for (const r of results) {
    await t.test(`item ${r.item}: ${r.name}`, () => {
      if (r.note) t.diagnostic(`item ${r.item}: ${r.note}`);
      const shown = r.missing.slice(0, 30).join("\n  ");
      assert.ok(r.pass, `item ${r.item} (${r.name}) is missing:\n  ${shown}${r.missing.length > 30 ? `\n  … ${r.missing.length - 30} more` : ""}`);
    });
  }
});
