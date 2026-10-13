# A V8 fault that rewrites an emitted `hideout` event (Node v24.14.0; still present in Node v26.11.1)

**Status.** Worked around in the identity suite since 2026-10-11 (SPEC Appendix A24): P5-1 and `tools/identity.mjs` run under V8's `--no-maglev-escape-analysis`. Nothing has been filed upstream; a draft report for the user is at the end of this file. On 2026-10-13 the fault was reproduced on the newest Node, v26.11.1 (V8 14.6), so the workaround stays (Evidence 10).

## Summary

The identity test P5-1 failed about 3 times in 54 runs under heavy parallel CPU load, and its suite later failed once in 24 runs in a single process at light load (Evidence 8), with a message such as

```
F §7 set (shambler/566/seed 1), day 380, events[1088].data.hidden: 1237053.5311799082 vs 1448092.4470010656
```

Engine B (`src/sim.js`) was right every time. Engine A, the frozen v6 reference (`tools/baseline-v6/sim.js`), had changed the data of a `hideout` event it emitted days earlier. When v6 emits a later `hideout`, the earlier event's `{hidden, share}` takes the new event's values. The two data objects are distinct but share their number boxes: a value written into one shows up in the other.

The rewrite happens only in runs where V8's Maglev code for `Sim._stepOne` deoptimizes at the store of `hidden` into that event's data literal. With `--no-maglev-escape-analysis` it did not happen in 420 runs, against 9 in 420 with V8's defaults (12 processes at a time). Load makes it more likely but is not required. The engines' code is correct JavaScript, and v6 cannot be edited (it is frozen), so the suite now runs under the flag. Every comparison stays as SPEC §7.3 defines it.

## Environment

- Node v24.14.0, V8 13.6.233.17-node.41, `darwin` `arm64`
- Apple M4 (4 performance and 6 efficiency cores, 24 GB) in a fanless MacBook Air (`Mac16,13`), macOS 27.0.1
- The repository at branch `package-5`, HEAD `8c09ec7`; `src/sim.js` sha256 `31d82f46…` (= `tools/baseline-v7/sim.js`); `tools/baseline-v6/sim.js` sha256 `351b491d…`
- Evidence 10 (2026-10-13) adds Node v26.11.1, V8 14.6.202.34-node.37 (the official `darwin-arm64` tarball from nodejs.org, its sha256 checked against the release's `SHASUMS256.txt`, unpacked in a scratch folder, not installed), on the repository at `main` `e92ad96`.
- `NODE_OPTIONS` refuses the flag (`node: --no-maglev-escape-analysis is not allowed in NODE_OPTIONS`), so it has to go on the command line.

## Where it happens

`tools/baseline-v6/sim.js`, lines 3328–3332, in `Sim.prototype._stepOne`. A country falls:

```js
const hid = R[i];
this._emit("fallen", i, `…`, pop0[i] >= 5e7 ? 75 : 55, {pop: pop0[i], hidden: hid});
if (hid >= 0.005 * pop0[i] && pop0[i] >= 2e7)
  this._emit("hideout", i, `…`, pop0[i] >= 5e7 ? 45 : 30,
    {hidden: hid, share: hid / pop0[i]});
```

`_emit` stores `data` as given, so an event's data object is the literal itself. The bytecode of `Sim._stepOne` (`node --print-bytecode --print-bytecode-filter=Sim._stepOne`) around the literal:

```
@ 48586 : CreateObjectLiteral.Wide [507], [4765], #41        // the {hidden, share} boilerplate
@ 48593 : Star.Wide r681
@ 48597 : Ldar r91                                           // hid
@ 48599 : DefineNamedOwnProperty.Wide r681, [503], [4766]    // .hidden = hid  (source position 218842 = line 3332)
@ 48607 : Ldar r89
@ 48609 : GetKeyedProperty.Wide r11, [4769]                  // pop0[i]
@ 48615 : Div.Wide r91, [4768]                               // hid / pop0[i], then .share
```

## Evidence

The investigation ran on 2026-10-11, during package 5's acceptance. Each run is the 20 runs of the §7 set (4 presets × 5 patient zeros, seed 1, `step(1)` until the outcome), which is part of P5-1's fixed set F. Unless stated otherwise, the runs were on one engine alone (the probe below, no identity tool), 12 processes at a time on the 10-core machine. A run takes about 4.7 s alone and 26–31 s under that load.

1. **Only A.** Under parallel load, A changed an emitted event in 3 of 180 runs and B in 0 of 180. In the identity tool with a sentinel that re-checks both engines' old events after every call, all 3 failures in 54 runs were A's. A against A failed 2 times in 45 runs, both in A's events. B against B failed 0 times in 54. With no parallel load (110 sequential runs), A changed nothing.
2. **What changes.** In every hit, an earlier `hideout` event's `hidden` and `share` become those of a `hideout` emitted later (whose `fallen` event carries the same `hidden`). It changes again with each later `hideout` emitted the same way. For example, `events[1137]` (hideout, Venezuela, day 264) changed on day 299 from `hidden` 756479.137… to 3748111.455…, the values of `events[1343]` (hideout, day 299). The runs hit are the same few: Revenant from Brazil, Shambler from Nigeria, Sprinter and Lurker from Brazil.
3. **Shared number boxes.** On the first change, the probe wrote a sentinel value into the changed object. It appeared in the later `hideout`'s data, a distinct object (`!==`), and in no other. A control `hideout` from the same run did not share. `%DebugPrint` (`--allow-natives-syntax`) of the two objects shows their `hidden` fields pointing to the same `HeapNumber` (`0x040b5eac2c21`) and their `share` fields to another shared one (`0x040b5eac2c31`). The control's fields point to their own.
4. **The deoptimization.** Of 180 traced runs (`--trace-deopt`) with V8's defaults, exactly the 4 runs with a rewrite had an eager deoptimization of `Sim._stepOne` at bytecode offset 48599. Each had 19–22 of them, almost all from Maglev code (2 from Turbofan code in two of the runs), with the reason "Insufficient type feedback for generic named access". The other 176 runs had none. Of 180 traced runs with the flag, 1 had that deoptimization (6 times: 4 from Maglev code, 2 from Turbofan code) and none had a rewrite.
5. **Tier.** In an instrumented copy of v6 (`%GetOptimizationStatus` at each `_emit`), the rewritten event and the events that rewrote it were all emitted while `_stepOne`'s frame was running in the interpreter, not in optimized code, as it does after a deoptimization.
6. **No minimal reproduction yet.** A small function that builds `{hidden: x, share: x / y}`, run under `%OptimizeMaglevOnNextCall` after `%ClearFunctionFeedback`, deoptimizes but did not share boxes. The fault has been seen only with the real engine, mostly under load, which suggests that the timing of concurrent compilation decides whether `_stepOne`'s Maglev code meets the literal with too little feedback.

Later the same day, the review of the workaround added three observations, on the same machine, heat-soaked and with more background applications (P5-1's runs took about 40% longer than in the investigation):

7. **Still present.** The probe of "Reproducing it", copied verbatim from this file, on A alone with V8's defaults, 12 processes at a time: 1 of 240 runs was hit (5 of 240 in the investigation). In Revenant from India, a run not hit before, `events[1016]` (a `hideout`) was rewritten on day 315 to the values of `events[1210]`, and the probe's sentinel write showed up in `events[1210]`'s data (`writeSeenIn: [1210]`): shared boxes again. This also checks the reproduction steps.
8. **Without parallel load.** `runIdentity` (P5-1's call: F + 20, meta-seed 20261010) in one process, one run at a time, at a 1-minute load of about 3, with V8's defaults: with the new tool (the attribution below), 1 of 8 runs failed with the Summary's message (`F §7 set (shambler/566/seed 1), day 380, events[1088].data.hidden: 1237053.53… vs 1448092.44…`), and the attribution named A's `events[1088]` (`hideout`, key 120, day 228) and found B's events unchanged. With HEAD `8c09ec7`'s tool, 0 of 8. Under the flag, 4 runs (2 with each tool), none. A later batch with the new tool, the same way (1-minute loads 2.8–3.7), had 0 of 8, so the count is 1 in 24 runs in one process with V8's defaults. The 110 clean sequential probe runs of item 1 therefore do not make load necessary, and 1 of 8 against 0 of 8 does not tell the two tools apart. This is also a positive control of the attribution on the real fault.
9. **Not seen in P5-1 under parallel load that day.** HEAD `8c09ec7`'s P5-1 (in-process, V8's defaults), 9 processes at a time (the 1-minute load rose to about 22): 0 of 54 failed. At the earlier rate of 3 in 54 that has a chance of about 0.046 ((1 − 3/54)^54). The new P5-1 (a child under the flag) at the same load: 0 of 54. So this pair alone does not test the flag; items 7 and 8 show the fault was still there.

On 2026-10-13, after v9, the user asked for the check on a newer Node:

10. **Still present in V8 14.6.** The probe of "Reproducing it", extracted verbatim from this file, on A alone with V8's defaults, 12 processes at a time, from `main` `e92ad96` (A and the data unchanged): 420 runs on Node v26.11.1 (V8 14.6.202.34-node.37) and, as the control in the same session, 420 on Node v24.14.0, in alternating chunks of 60 (the control first in each). The 1-minute load was 40–85, far heavier than in the investigation. Every run printed its result. Hits: **5 of 420** on v24.14.0 and **3 of 420** on v26.11.1, a difference within chance. All 8 have the known signature: an earlier `hideout`'s `hidden` took the value of a later `hideout` (emitted beside a `fallen` event with the same `hidden`), and the probe's sentinel write showed up in that later event's data (`writeSeenIn` not empty): shared boxes. The v26 hits were Shambler from Nigeria (`566`, an event of day 268 rewritten on day 307), Sprinter from Brazil (`076`, day 67, on day 68) and Revenant from Brazil (day 264, on day 299, the same event as two of the control's hits). The control's: Shambler from Nigeria, Revenant from Brazil twice, Revenant from India and Lurker from Brazil. Then the flag arm, at the user's request the same evening: 420 runs on v26.11.1 under `--no-maglev-escape-analysis`, 12 at a time (1-minute load 46–87, heavier than the defaults arm), from the same commit: **0 of 420**. If v26's rate with V8's defaults were the 3 in 420 seen, 420 clean runs would happen by chance with probability about 0.05 ((1 − 3/420)^420); at the pooled 8 in 840 of both Nodes, about 0.02. So the workaround still works on 14.6. Not run on v26: the traced deopt, so the offset is not confirmed on 14.6. Node v24.21.0, the newest v24, ships the same V8 13.6.233.17 and was not run.

**Interpretation (not proved).** Maglev's escape analysis removes the allocation of the `{hidden, share}` literal. When the code deoptimizes at offset 48599, the deoptimizer materialises the object for the interpreter. Its two double fields get number boxes that are already in use by an earlier materialised `hideout`, instead of fresh ones. The interpreter then stores `hidden` and `share` into those mutable boxes in place, and the earlier event changes with them.

## Rates

| Experiment | Engines | Load | V8 flags | Runs | Runs with a rewrite |
|---|---|---|---|---:|---:|
| P5-1's call (`runIdentity`, F + 20) | A vs B | parallel | defaults | 54 | 3 |
| the same with the old-event sentinel | A vs B | parallel | defaults | 54 | 3 (all in A) |
| identity tool, sentinel | A vs A | parallel | defaults | 45 | 2 (A) |
| identity tool | A vs A | parallel | defaults | 36 | 0 |
| identity tool | B vs B | parallel | defaults | 54 | 0 |
| probe | A alone | parallel | defaults | 180 | 3 |
| probe | B alone | parallel | defaults | 180 | 0 |
| probe | A alone | none (sequential) | defaults | 110 | 0 |
| probe | A alone | 12 at a time | defaults | 240 | 5 |
| probe | A alone | 12 at a time | `--no-maglev-escape-analysis` | 240 | 0 |
| probe | A alone | 12 at a time | `--no-maglev` | 240 | 0 |
| probe | A alone | 12 at a time | `--no-turbofan` | 240 | 0 |
| probe, traced | A alone | 12 at a time | `--allow-natives-syntax --trace-deopt` | 180 | 4 |
| probe, traced | A alone | 12 at a time | the same + `--no-maglev-escape-analysis` | 180 | 0 |
| probe, `%DebugPrint` | A alone | 12 at a time | `--allow-natives-syntax` | 240 | 2 |
| probe, instrumented copy | A alone | parallel | defaults | 240 | 1 |
| probe | A alone | lighter (runs of 16–19 s) | `--always-osr`, `--concurrent-recompilation-delay=20`, `--single-threaded`, `--stress-maglev` | 36 each | 0 (no defaults control at that load) |
| *The review (Evidence 7–9):* | | | | | |
| probe | A alone | 12 at a time | defaults | 240 | 1 |
| `runIdentity` (F + 20), new tool, one process, one run at a time | A vs B | light (1-minute load about 3) | defaults | 8 | 1 (A, attributed) |
| the same, a later batch | A vs B | light (2.8–3.7) | defaults | 8 | 0 |
| the same, HEAD `8c09ec7`'s tool | A vs B | light | defaults | 8 | 0 |
| the same, both tools | A vs B | light | `--no-maglev-escape-analysis` | 4 | 0 |
| P5-1, HEAD `8c09ec7`'s (in-process) | A vs B | 9 at a time (1-minute load up to about 22) | defaults | 54 | 0 |
| P5-1, new (child process) | A vs B | 9 at a time | `--no-maglev-escape-analysis` | 54 | 0 |
| *Newer Node (Evidence 10):* | | | | | |
| probe, Node v24.14.0 (V8 13.6), the control | A alone | 12 at a time (1-minute load 40–85) | defaults | 420 | 5 |
| probe, Node v26.11.1 (V8 14.6), alternating with the control | A alone | 12 at a time | defaults | 420 | 3 |
| probe, Node v26.11.1 (V8 14.6), the flag arm | A alone | 12 at a time (1-minute load 46–87) | `--no-maglev-escape-analysis` | 420 | 0 |

Pooled at 12 processes at a time in the investigation: **9 of 420** runs with V8's defaults (5 of 240 plain and 4 of 180 traced), **0 of 420** with `--no-maglev-escape-analysis`. If the true rate were the defaults' 2.1%, 420 clean runs would happen by chance with probability (1 − 9/420)^420 ≈ 0.0001. `--no-maglev` and `--no-turbofan` were also clean. The narrower flag was taken because it turns off the least. The rate varies between sessions: the review's probe hit 1 of 240 at the same concurrency, and at that rate 420 clean runs would happen by chance with probability about 0.17. The one failure at light load in a single process (24 runs) shows that load is not required.

**Cost of the flag.** P5-1 alone (`node --test test/identity.test.mjs`) costs about 0.2–1.3 s more than HEAD `8c09ec7`'s in same-session pairs (noise about 1 s). Measured on 2026-10-11:
- The implementer's two alternating pairs at 1-minute loads of 2.5–3.5, the new test against HEAD's (which runs the tool in-process with V8's defaults): 27.02 against 26.79 s and 26.93 against 26.77 s (+0.2 s).
- The review's four, in scratch copies that differ only in the two identity files: 27.18 against 26.83, 28.02 against 26.71, 28.47 against 27.88 and 28.36 against 27.10 s (+0.4 to +1.3 s, mean +0.9 s). The tool's own timer showed the same gap.
- In-process runs separate the parts. The flag costs about nothing: F + 20 took 26.64 and 27.44 s with V8's defaults and 26.67 and 26.80 s with the flag (26.5 and 26.7 s in the implementer's runs). The attribution's copies cost about 0.2–0.3 s. Run-to-run noise is about ±1 s.
- P5-1 alone, new test: 26.7, 27.0, 27.7 and 27.2 s (the implementer, 1-minute loads 2.5–3.5); 27.74, 28.28 and 29.00 s (the review, warm machine, 2.4–3.0); 27.26, 27.08 and 27.06 s (later, after a cool-down, 3.0–3.7). The budget is 30 s, so the margin is 1–3 s.

The probe alone took 4.8 s either way.

## The workaround (SPEC Appendix A24)

- `test/identity.test.mjs` (P5-1) runs `node --no-maglev-escape-analysis tools/identity.mjs --runs 20 --meta-seed 20261010 --quiet --json` in a child process. The test checks the child's first line, which the tool prints only when the flag is set:
  `identity: running under --no-maglev-escape-analysis (process.execArgv ["--no-maglev-escape-analysis"]; node v24.14.0, V8 13.6.233.17-node.41)`
- `tools/identity.mjs` run without the flag re-executes itself with it (keeping any other V8 flags and every argument), so the 600-scenario acceptance runs get it too. An environment marker stops a loop if the flag were somehow lost.
- Nothing else changes. Test 12 (speed) and every other test keep V8's defaults, and no comparison was loosened. A drift of A's events is still a failure. An earlier proposal reported it as a note instead and was not adopted, because a note could hide a real difference.

### Attribution of an events difference

To make a recurrence recognisable, the suite keeps a `structuredClone` of each engine's new events at the lockstep check, right after they compare equal. When a deep check (the end of a run, or one of its two random days) finds a difference in `events`, the message adds whether each engine's live events still equal those copies. It names the engine, the index, the type, the key, the day and the first changed path. This never changes pass or fail. The negative controls of 2026-10-11 (scratch copies, since deleted, that rewrite the previous `hideout`'s data whenever a new one is emitted) gave:

```
B side: F §7 set (shambler/076/seed 1), day 491, events[1482].data.hidden: 780138.1144483916 vs 1236255.8914910113;
        attribution: A's live events are unchanged since creation; B's live events changed since creation:
        events[1482] (hideout, key 862, day 431), data.hidden: 780138.1144483916 vs 1236255.8914910113 (as created vs now)
A side: F §7 set (shambler/076/seed 1), day 491, events[1482].data.hidden: 1236255.8914910113 vs 780138.1144483916;
        attribution: A's live events changed since creation: events[1482] (hideout, key 862, day 431), data.hidden:
        780138.1144483916 vs 1236255.8914910113 (as created vs now); B's live events are unchanged since creation
```

On the real fault (Evidence 8, V8's defaults, in one process) it read, shortened here:

```
F §7 set (shambler/566/seed 1), day 380, events[1088].data.hidden: 1237053.53… vs 1448092.44…;
        attribution: A's live events changed since creation: events[1088] (hideout, key 120, day 228) …;
        B's live events are unchanged since creation
```

A clone pair starts from its original's copies, because `clone()` copies the events. An event that is rewritten during the same call that emitted it is not attributed. This happens inside `step(k)` with k > 1 or a `runTo`, and the lockstep check reports it as a plain difference, since no copy from before the call exists. The generated scenarios mix such calls. In P5-1's fixed set F, the §7 set, `DEMO` after its `runTo` and the futures step one day per call.

## Reproducing it

Save this as `probe.mjs` outside the repository and run it from the repository root:

```js
// probe.mjs: run from the repository root, `node [V8 flags] path/to/probe.mjs [--engine tools/baseline-v6/sim.js]`.
// One engine alone (no identity tool, no second engine): the 20 runs of the §7 set (4 presets × 5 patient zeros,
// seed 1, step(1) until the outcome). After every day it checks that every event emitted earlier still holds the
// data values it had when it was emitted. Prints one line: @@RESULT {"flags", "n" (changed fields), "first", "s"}.
// On the first change it writes a sentinel into the changed object and lists the other events whose data then show
// it; with --allow-natives-syntax it also %DebugPrints the changed object and the first such partner.
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const ROOT = process.cwd(), require = createRequire(resolve(ROOT, "package.json"));
const args = process.argv.slice(2), opt = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const Z = require(resolve(ROOT, opt("--engine", "tools/baseline-v6/sim.js")));
const { buildZData } = await import(pathToFileURL(resolve(ROOT, "tools/zdata.mjs")).href);
const world = Z.createWorld(JSON.parse(JSON.stringify(await buildZData({ root: ROOT, quiet: true }))));
const debugPrint = process.execArgv.includes("--allow-natives-syntax") ? new Function("o", "%DebugPrint(o)") : null;
const out = [], t0 = performance.now();
for (const preset of Z.PRESET_ORDER) for (const pz of ["076", "356", "566", "276", "392"]) {
  const sim = Z.createSim(world, { ...Z.DEFAULT_PARAMS, ...Z.PRESETS[preset].params }, 1);
  sim.seedOutbreak(pz, 5);
  const made = []; // per event: [its data object, a copy of its values when emitted]
  const check = () => {
    const ev = sim.events, idx = ev.map((e, j) => j);
    for (let k = 0; k < made.length; k++) {
      const [d, was] = made[k];
      for (const key of Object.keys(was)) {
        if (Object.is(d[key], was[key])) continue;
        const now = d[key];
        const rec = { run: `${preset}/${pz}`, day: sim.day, k, type: ev[k].type, emitted: ev[k].day, key, was: was[key], now,
          sameValueIn: idx.filter((j) => j !== k && Object.is(ev[j].data[key], now)).map((j) => `${j} ${ev[j].type} day ${ev[j].day}`) };
        if (!out.length) { // the first change: is a write to this object seen in another, distinct object?
          d[key] = 12345.678;
          rec.writeSeenIn = idx.filter((j) => ev[j].data !== d && ev[j].data[key] === 12345.678);
          d[key] = now;
          if (debugPrint && rec.writeSeenIn.length) { debugPrint(d); debugPrint(ev[rec.writeSeenIn[0]].data); }
        }
        out.push(rec);
        was[key] = now;
      }
    }
    for (let k = made.length; k < ev.length; k++) made.push([ev[k].data, { ...ev[k].data }]);
  };
  check();
  while (!sim.outcome) { sim.step(1); check(); }
}
console.log("@@RESULT " + JSON.stringify({ flags: process.execArgv.join(" "), n: out.length, first: out.slice(0, 2), s: +((performance.now() - t0) / 1000).toFixed(1) }));
```

Then, from the repository root (`OUT` is any empty scratch folder):

```sh
# 420 runs with V8's defaults, 12 at a time; expect a few with "n" > 0 (9 of 420 in the investigation, 1 of 240 in the review)
seq 1 420 | xargs -P 12 -I{} sh -c 'node /path/to/probe.mjs > "$OUT/D{}.txt" 2>&1'
grep -L '"n":0,' "$OUT"/D*.txt

# the same under the flag; expect none
seq 1 420 | xargs -P 12 -I{} sh -c 'node --no-maglev-escape-analysis /path/to/probe.mjs > "$OUT/E{}.txt" 2>&1'
grep -L '"n":0,' "$OUT"/E*.txt

# the deoptimization that precedes a rewrite, and the shared boxes
seq 1 180 | xargs -P 12 -I{} sh -c 'node --allow-natives-syntax --trace-deopt /path/to/probe.mjs 2>&1 | grep -E "@@RESULT|DebugPrint|#hidden|#share|bailout.*Sim\._stepOne.*offset 48599" > "$OUT/T{}.txt"'
```

The probe checks itself. `node probe.mjs --engine <a copy of v6 whose _emit overwrites the previous hideout's data>` reports a change in every run, with `writeSeenIn: []`: an ordinary JavaScript overwrite shares no boxes, unlike the fault. The probe found nothing in 110 sequential runs on a quiet machine, so parallel load is the practical way to reproduce the fault, but it is not required: the identity suite failed once in 24 runs in one process at light load (Evidence 8). Leave no runs behind: `xargs` waits for its children, and `ps -A -o pid,command` should show no `probe.mjs` afterwards.

## Scope and open questions

- B (`src/sim.js`) has the same literal in its own phase function. It was never seen affected (0 of 180 alone, 0 of 54 B against B), but nothing shows that it is immune. The page runs B in browsers, with other V8 versions. A rewritten `hideout` there would change only the figure in an old dispatch's data. This was not investigated.
- Checked on 2026-10-13: Node v26.11.1 (V8 14.6.202.34-node.37), still present (Evidence 10). Not checked: Node 25, Node v24.21.0 (the same V8 as v24.14.0), V8's `d8`, and Linux or x86-64. The flag on 14.6: 0 of 420 (Evidence 10).
- **Dropping the flag.** After a Node upgrade, run the probe 420 times at 12 at a time without the flag, and in the same session 420 times on Node v24.14.0 as a control, since the rate varies between sessions. If the new Node has no hit while the control has some, and the upstream fix can be named, a new decision record can remove the flag from `tools/identity.mjs` and P5-1. The first such check (Evidence 10) does not meet this: Node v26.11.1 had 3 hits against the control's 5.

## Draft upstream report (not filed)

**The user's choices (2026-10-13):** file it at issues.chromium.org (Blink>JavaScript>Compiler>Maglev), as the text only, with the reproduction (the engine file, its data and the probe) offered privately on request; the user files it from a ready-to-paste copy kept outside the repository. Until they report that it is filed, the status above stays "not filed".

For the user to file at https://issues.chromium.org (component Blink>JavaScript>Compiler>Maglev), or at https://github.com/nodejs/node/issues for Node, if they choose. It needs the repository, or an extract of `tools/baseline-v6/sim.js` and its data, because no minimal reproduction exists yet.

> **Title:** [maglev] Object literal rematerialised on eager deopt shares mutable HeapNumber field boxes with another object (escape analysis; V8 13.6 and 14.6)
>
> **Version:** V8 13.6.233.17-node.41 (Node v24.14.0) and V8 14.6.202.34-node.37 (Node v26.11.1), arm64 macOS (Apple M4).
>
> **What happens:** A large function (`Sim.prototype._stepOne`, about 50 KB of bytecode) creates `{hidden: hid, share: hid / pop0[i]}` (`CreateObjectLiteral` at offset 48586, then `DefineNamedOwnProperty` of `hidden` at 48599) and passes it to a function that stores it in an array. When Maglev code for this function deopts eagerly at offset 48599 ("Insufficient type feedback for generic named access"), the object the deoptimizer materialises shares its two double-field `HeapNumber` boxes with an object created earlier at the same site. The interpreter then stores the new `hidden` and `share` values, and the earlier object's fields change too. `%DebugPrint` shows the two distinct objects' `hidden` fields at the same `HeapNumber` address (and likewise `share`). A write to one object's `hidden` is visible in the other.
>
> **Frequency:** mostly under CPU contention (12 processes at once on a 10-core machine): 9 of 420 runs, and 1 of 240 in a later session. Once at light load in a single process: 1 of 24 runs of the project's identity suite, which runs this engine beside another in one process, one run at a time (1-minute load about 3). In 180 traced runs, exactly the 4 runs with the rewrite had the deopt at offset 48599. 0 of 110 sequential runs on a quiet machine. On V8 14.6 (Node v26.11.1): 3 of 420 runs at 12 at a time, against 5 of 420 on V8 13.6 in the same session, with the same signature.
>
> **Flags:** `--no-maglev-escape-analysis`: 0 of 420 under the same load. `--no-maglev`: 0 of 240. `--no-turbofan`: 0 of 240. On V8 14.6: `--no-maglev-escape-analysis` 0 of 420 under the same load (the other two not measured there).
>
> **Expected:** materialised objects get fresh mutable boxes for double fields. Objects created earlier never change.
>
> **Reproduction:** the probe and commands above, on the project's engine file. A minimal reproduction (a small function with `%OptimizeMaglevOnNextCall` after `%ClearFunctionFeedback`, deopting at the literal's first `DefineNamedOwnProperty`) did not show the sharing.
