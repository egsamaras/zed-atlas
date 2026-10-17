// tools/heldout-guard.mjs: a `node --import` preload that makes the held-out data unreadable (SPEC §7.5).
//
//   node --import ./tools/heldout-guard.mjs tools/calibrate.mjs --quick
//
// It wraps fs.readFileSync, fs.readFile, fs.openSync, fs.open, fs.createReadStream, fs.openAsBlob, fs.promises.readFile
// and fs.promises.open (the reads), and the calls that copy, move or link a file (below), then calls
// module.syncBuiltinESMExports() so that later ESM imports of node:fs and node:fs/promises see the wrapped functions.
// A read throws Error("heldout-guard: <path> is a held-out reference"),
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
// Copies, moves and links (package 11, R-H's second review): a path test cannot follow a hard link, a renamed file or a
// copy, so the guard also refuses to give a held-out file another name. It wraps fs.copyFileSync, fs.copyFile,
// fs.cpSync, fs.cp, fs.linkSync, fs.link, fs.renameSync, fs.rename, fs.symlinkSync, fs.symlink and fs.promises.copyFile,
// .cp, .link, .rename and .symlink, which throw before they act when:
//   - the source (the file copied, moved or hard-linked; a symbolic link's target, resolved against the link's folder as
//     the system resolves it) would be refused by rules 1 to 4, with the read's message; or, when it is a folder, any
//     path below it would be (through symbolic links, each folder once): Error("heldout-guard: <source> holds <path>,
//     which <the rule>"), e.g. "… holds /…/data/raw/owid-mpox.csv, which is the raw series of a held-out reference"; or
//   - the destination (the name created or replaced), resolved as far as it exists, is a held-out name by rules 1, 3 or 4
//     (no file is created or replaced under a held-out name), with the read's message.
// A call on other files acts as before (the source and destination checks are path tests and, for .json and .html
// sources, rule 2's read of the bytes).
// Package 11 (J25) also refuses any import or require of tools/heldout-refs.mjs, the module that holds the SARS 2003 table
// and builds both references: a module hook (module.registerHooks, resolve and load) throws
// Error("heldout-guard: <path> builds the held-out references") for any module whose file, resolved through symbolic
// links, is tools/heldout-refs.mjs (HELD_OUT_MODULE), whatever the specifier (relative, absolute, file: URL, query, or
// another case of any of its letters). On a Node without module.registerHooks (before 22.15) the guard throws at load
// rather than run without the hook. (An import or require of a JSON file goes through the wrapped reads, so rules 1 to 3
// refuse it as they refuse a read.)
// Worker threads: Node runs a `node --import` preload again in a worker started from a file or URL whose flags import it,
// so the wrapped functions and the hook hold there too; but never in a worker started from code ({eval: true}), and not in
// one given its own execArgv without it. So the guard also wraps worker_threads.Worker (package 11): a worker from code
// throws Error("heldout-guard: a worker started from code …") (no guarded tool starts one), and a worker whose flags do not
// import this file gets them with it. Child processes are the tool's to start under the guard (tools/bench.mjs passes its
// node flags on).
// Tuning tools (calibration, demo picking, sweeps, and tools/realism.mjs without the modes that open the held-out
// references: --heldout, --only heldout, --ladder, --only pathogenHeldout and --heldout --pathogen) run under it to prove
// they never read a held-out reference or a held-out score. (tools/realism.mjs also refuses those modes by itself unless
// --heldout is given and ZED_HELDOUT_AUTHORISED is "package-11-step-8": its held-out interlock.) build.mjs is not a tuning
// tool: it reads the page's score slice of tools/realism-v5.json without the guard. The guard exports nothing.
// Rule 2 also refuses data/pathogens.json (package 11): its SARS-like and mpox-like rows carry "heldOut": true. So
// P11-D1, P11-F and any other check that reads the table run outside the guard (C's step 0 under the guard leaves out
// P11-D1); the table is final and is never edited to pass the guard.
import fs from "node:fs";
import workerThreads from "node:worker_threads";
import { resolve, dirname, basename, join, isAbsolute } from "node:path";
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
const readdirOrig = fs.readdirSync.bind(fs);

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
// Rules 1, 3 and 4 (by name) on a resolved path: the end of the refusal's message, or null.
const ruleOf = (real) => (HELD_OUT_REF.test(real) ? "is a held-out reference" : HELD_OUT_PATHS.test(real) ? "holds held-out rows"
  : HELD_OUT_RAW.test(real) ? "is the raw series of a held-out reference" : HELD_OUT_MODULE.test(real) ? "builds the held-out references" : null);
// Rule 2 (by content): a .json, .html or .htm file whose bytes hold the held-out flag. Unreadable: no (the real call reports it).
const flagged = (real) => {
  if (!SNIFF_EXT.test(real)) return false;
  try { return statSync(real).isFile() && HELD_OUT_FLAG.test(readOrig(real, "utf8")); } catch { return false; }
};
const refusalOf = (real) => ruleOf(real) || (flagged(real) ? "holds held-out rows" : null);
// A read (rules 1 to 4).
const check = (p) => {
  const s = pathOf(p);
  if (s == null) return;
  const why = refusalOf(canonical(s));
  if (why) throw new Error(`heldout-guard: ${s} ${why}`);
};
// The source of a copy, a move or a link: a read, and for a folder every path below it (through symbolic links; each
// folder once, so a link loop ends).
const checkSource = (p) => {
  const s = pathOf(p);
  if (s == null) return;
  const real = canonical(s);
  const why = refusalOf(real);
  if (why) throw new Error(`heldout-guard: ${s} ${why}`);
  const seen = new Set();
  const walk = (dir) => {
    if (seen.has(dir)) return;
    seen.add(dir);
    let names;
    try { if (!statSync(dir).isDirectory()) return; names = readdirOrig(dir); } catch { return; }
    for (const n of names) {
      const child = canonical(join(dir, n)), w = refusalOf(child);
      if (w) throw new Error(`heldout-guard: ${s} holds ${child}, which ${w}`);
      walk(child);
    }
  };
  walk(real);
};
// The destination of a copy, a move or a link: the name it creates or replaces, as given and resolved as far as it exists
// (the file, else its folder, through symbolic links), must not be a held-out name (rules 1, 3 and 4).
const checkDest = (p) => {
  const s = pathOf(p);
  if (s == null) return;
  const abs = resolve(s);
  let real = abs;
  try { real = realpathSync(abs); } catch { try { real = join(realpathSync(dirname(abs)), basename(abs)); } catch { /* the given name */ } }
  const why = ruleOf(real) || ruleOf(abs);
  if (why) throw new Error(`heldout-guard: ${s} ${why}`);
};
const copyMoveLink = (src, dest) => { checkSource(src); checkDest(dest); };
// A symbolic link: its target, resolved against the link's folder (as the system resolves a relative target), is the
// source; the link is the destination.
const symlinkCheck = (target, path) => {
  const t = pathOf(target), l = pathOf(path);
  if (t != null) checkSource(isAbsolute(t) || l == null ? t : resolve(dirname(resolve(l)), t));
  checkDest(path);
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
// Two-path calls (copy, move, link): the check runs before the call, synchronously (a callback call throws; a promise
// call rejects).
const wrapPair = (obj, name, pre, isAsync) => {
  const orig = obj[name];
  if (typeof orig !== "function") return;
  obj[name] = isAsync
    ? async function guarded(a, b, ...rest) { pre(a, b); return orig.call(this, a, b, ...rest); }
    : function guarded(a, b, ...rest) { pre(a, b); return orig.call(this, a, b, ...rest); };
};

for (const name of ["readFileSync", "readFile", "openSync", "open", "createReadStream"]) wrapSync(fs, name);
for (const name of ["readFile", "open"]) wrapAsync(fs.promises, name);
wrapAsync(fs, "openAsBlob"); // returns a promise: a refusal rejects it
for (const name of ["copyFileSync", "copyFile", "cpSync", "cp", "linkSync", "link", "renameSync", "rename"]) wrapPair(fs, name, copyMoveLink, false);
for (const name of ["symlinkSync", "symlink"]) wrapPair(fs, name, symlinkCheck, false);
for (const name of ["copyFile", "cp", "link", "rename"]) wrapPair(fs.promises, name, copyMoveLink, true);
wrapPair(fs.promises, "symlink", symlinkCheck, true);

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
