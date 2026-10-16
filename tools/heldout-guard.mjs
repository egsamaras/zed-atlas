// tools/heldout-guard.mjs: a `node --import` preload that makes the held-out data unreadable (SPEC §7.5).
//
//   node --import ./tools/heldout-guard.mjs tools/calibrate.mjs --quick
//
// It wraps fs.readFileSync, fs.readFile, fs.openSync, fs.open, fs.createReadStream, fs.promises.readFile and
// fs.promises.open, then calls module.syncBuiltinESMExports() so that later ESM imports of node:fs and node:fs/promises
// see the wrapped functions. A read throws Error("heldout-guard: <path> is a held-out reference"),
// Error("heldout-guard: <path> holds held-out rows"), Error("heldout-guard: <path> is the raw series of a held-out
// reference") or Error("heldout-guard: <path> builds the held-out references") when:
//   1. the path, resolved against the working directory and through symbolic links to the name the volume stores
//      (fs.realpathSync.native where the file exists), matches /data[\\/]reference[\\/](sars-2003|mpox-2022)/ (the SARS
//      2003 and mpox 2022 references), or names one of the harness outputs that store held-out rows:
//      tools/realism-v4-full.json, tools/heldout-ladder.json and any tools/realism-v<N>.json with N >= 5 (HELD_OUT_PATHS); or
//   2. the file is .json, .html or .htm and its bytes hold a held-out flag ("heldOut": true, as the reference files,
//      the harness's JSON outputs and the built page carry it), whatever its name or folder; or
//   3. the path, resolved the same way, matches /data[\\/]raw[\\/]owid-mpox/ (HELD_OUT_RAW): the raw series behind the
//      mpox 2022 reference (package 11, docs/package-11-plan.md J25 and H6); or
//   4. the path, resolved the same way, is tools/heldout-refs.mjs (HELD_OUT_MODULE; package 11, plan H1): its text holds the
//      SARS 2003 table, so a plain read of it is refused as its import is (below), with the import's message.
// Every pattern is matched without regard to case (the `i` flag), and the path is the volume's own spelling
// (fs.realpathSync.native, which, unlike fs.realpathSync, returns the stored case on a case-insensitive volume such as
// macOS's APFS): "data/RAW/OWID-mpox.csv" or "TOOLS/Heldout-Refs.mjs" names the held-out file there, so it is refused too
// (package 11, R-H's review of J25).
// Package 11 (J25) also refuses any import or require of tools/heldout-refs.mjs, the module that holds the SARS 2003 table
// and builds both references: a module hook (module.registerHooks, resolve and load) throws
// Error("heldout-guard: <path> builds the held-out references") for any module whose file, resolved through symbolic
// links, is tools/heldout-refs.mjs (HELD_OUT_MODULE), whatever the specifier (relative, absolute, file: URL, query, or
// another case of any of its letters). On a Node without module.registerHooks (before 22.15) the guard throws at load
// rather than run without the hook.
// Worker threads: Node runs a `node --import` preload again in a worker started from a file or URL whose flags import it,
// so the wrapped functions and the hook hold there too; but never in a worker started from code ({eval: true}), and not in
// one given its own execArgv without it. So the guard also wraps worker_threads.Worker (package 11): a worker from code
// throws Error("heldout-guard: a worker started from code …") (no guarded tool starts one), and a worker whose flags do not
// import this file gets them with it. Child processes are the tool's to start under the guard (tools/bench.mjs passes its
// node flags on).
// Tuning tools (calibration, demo picking, sweeps, and tools/realism.mjs without the modes that open the held-out
// references: --heldout, --only heldout, --ladder, --only pathogenHeldout and --heldout --pathogen) run under it to prove
// they never read a held-out reference or a held-out score. build.mjs is not a tuning tool: it reads the page's score
// slice of tools/realism-v5.json without the guard. The guard exports nothing.
// Rule 2 also refuses data/pathogens.json (package 11): its SARS-like and mpox-like rows carry "heldOut": true. So
// P11-D1, P11-F and any other check that reads the table run outside the guard (C's step 0 under the guard leaves out
// P11-D1); the table is final and is never edited to pass the guard.
import fs from "node:fs";
import workerThreads from "node:worker_threads";
import { resolve } from "node:path";
import { syncBuiltinESMExports, registerHooks } from "node:module";
import { fileURLToPath } from "node:url";

const HELD_OUT_REF = /data[\\/]reference[\\/](sars-2003|mpox-2022)/i;
const HELD_OUT_PATHS = /tools[\\/](realism-v4-full\.json|heldout-ladder\.json|realism-v([5-9]|\d{2,})[^\\/]*\.json)$/i;
const SNIFF_EXT = /\.(json|html?)$/i;
const HELD_OUT_FLAG = /"heldOut"\s*:\s*true/;
const HELD_OUT_RAW = /data[\\/]raw[\\/]owid-mpox/i;
const HELD_OUT_MODULE = /tools[\\/]heldout-refs\.mjs$/i;

// The original functions, kept for the guard's own path resolution and content check. fs.realpathSync.native (realpath(3))
// returns the stored spelling of every component on a case-insensitive volume; fs.realpathSync keeps the caller's.
const realpathSync = (fs.realpathSync.native || fs.realpathSync).bind(fs), statSync = fs.statSync.bind(fs), readOrig = fs.readFileSync.bind(fs);

const pathOf = (p) => {
  if (typeof p === "string") return p;
  if (p instanceof URL) return p.protocol === "file:" ? fileURLToPath(p) : p.href;
  if (Buffer.isBuffer(p)) return p.toString("utf8");
  return null; // a file descriptor or FileHandle: no path to check
};
// The absolute path, through symbolic links and in the volume's own spelling when the file exists
// ("data/reference/../reference/x", a link to a held-out file and "DATA/Reference/x" on a case-insensitive volume all
// resolve to the real file).
const canonical = (s) => {
  const abs = resolve(s);
  try { return realpathSync(abs); } catch { return abs; }
};
const check = (p) => {
  const s = pathOf(p);
  if (s == null) return;
  const real = canonical(s);
  if (HELD_OUT_REF.test(real)) throw new Error(`heldout-guard: ${s} is a held-out reference`);
  if (HELD_OUT_PATHS.test(real)) throw new Error(`heldout-guard: ${s} holds held-out rows`);
  if (HELD_OUT_RAW.test(real)) throw new Error(`heldout-guard: ${s} is the raw series of a held-out reference`);
  if (HELD_OUT_MODULE.test(real)) throw new Error(`heldout-guard: ${s} builds the held-out references`);
  if (!SNIFF_EXT.test(real)) return;
  let text;
  try { if (!statSync(real).isFile()) return; text = readOrig(real, "utf8"); } catch { return; } // the real call reports it
  if (HELD_OUT_FLAG.test(text)) throw new Error(`heldout-guard: ${s} holds held-out rows`);
};
const wrapSync = (obj, name) => {
  const orig = obj[name];
  if (typeof orig !== "function") return;
  obj[name] = function guarded(p, ...rest) { check(p); return orig.call(this, p, ...rest); };
};
const wrapAsync = (obj, name) => {
  const orig = obj[name];
  if (typeof orig !== "function") return;
  obj[name] = async function guarded(p, ...rest) { check(p); return orig.call(this, p, ...rest); };
};

for (const name of ["readFileSync", "readFile", "openSync", "open", "createReadStream"]) wrapSync(fs, name);
for (const name of ["readFile", "open"]) wrapAsync(fs.promises, name);

// Workers (see the header): none from code; every other one with flags that import this file.
const SELF_URL = import.meta.url, SELF_PATH = fileURLToPath(import.meta.url);
const importsSelf = (argv) => argv.some((a, k) => {
  const v = a.startsWith("--import=") ? a.slice(9) : a === "--import" ? argv[k + 1] : null;
  if (typeof v !== "string") return false;
  try { return canonical(v.startsWith("file:") ? fileURLToPath(v) : v) === canonical(SELF_PATH); } catch { return false; }
});
const WorkerOrig = workerThreads.Worker;
workerThreads.Worker = class GuardedWorker extends WorkerOrig {
  constructor(filename, options) {
    if (options && options.eval) {
      throw new Error("heldout-guard: a worker started from code ({eval: true}) would run without the guard, which Node never preloads there; start it from a file");
    }
    const argv = options && Array.isArray(options.execArgv) ? options.execArgv : process.execArgv;
    super(filename, importsSelf(argv) ? options : { ...options, execArgv: ["--import", SELF_URL, ...argv] });
  }
};
syncBuiltinESMExports();

// The module hook (package 11, J25): checked on the resolved URL (resolve) and again on the URL about to load (load).
// fileURLToPath drops a query or a fragment, so "heldout-refs.mjs?x" is the same file.
const checkModule = (url) => {
  if (typeof url !== "string" || !url.startsWith("file:")) return;
  let real;
  try { real = canonical(fileURLToPath(url)); } catch { return; }
  if (HELD_OUT_MODULE.test(real)) throw new Error(`heldout-guard: ${real} builds the held-out references`);
};
if (typeof registerHooks !== "function") {
  throw new Error("heldout-guard: this Node has no module.registerHooks (22.15 or later), so it cannot refuse an import of tools/heldout-refs.mjs");
}
registerHooks({
  resolve(specifier, context, nextResolve) { const r = nextResolve(specifier, context); checkModule(r && r.url); return r; },
  load(url, context, nextLoad) { checkModule(url); return nextLoad(url, context); },
});
