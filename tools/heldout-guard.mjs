// tools/heldout-guard.mjs: a `node --import` preload that makes the held-out data unreadable (SPEC §11.2.1, §11.8).
//
//   node --import ./tools/heldout-guard.mjs tools/calibrate.mjs --quick
//
// It wraps fs.readFileSync, fs.readFile, fs.openSync, fs.open, fs.createReadStream, fs.promises.readFile and
// fs.promises.open, then calls module.syncBuiltinESMExports() so that later ESM imports of node:fs and node:fs/promises
// see the wrapped functions. A read throws Error("heldout-guard: <path> is a held-out reference") or
// Error("heldout-guard: <path> holds held-out rows") when:
//   1. the path, resolved against the working directory and through symbolic links (fs.realpathSync where the file
//      exists), matches /data[\\/]reference[\\/](sars-2003|mpox-2022)/ (the SARS 2003 and mpox 2022 references), or
//      names one of the harness outputs that store held-out rows: tools/realism-v4-full.json, tools/heldout-ladder.json
//      and any tools/realism-v<N>.json with N >= 5 (HELD_OUT_PATHS); or
//   2. the file is .json, .html or .htm and its bytes hold a held-out flag ("heldOut": true, as the reference files,
//      the harness's JSON outputs and the built page carry it), whatever its name or folder.
// Tuning tools (calibration, demo picking, sweeps, and tools/realism.mjs without --heldout, --only heldout or --ladder)
// run under it to prove they never read a held-out reference or a held-out score. build.mjs is not a tuning tool: it
// reads the page's score slice of tools/realism-v5.json without the guard. The guard exports nothing.
import fs from "node:fs";
import { resolve } from "node:path";
import { syncBuiltinESMExports } from "node:module";
import { fileURLToPath } from "node:url";

const HELD_OUT_REF = /data[\\/]reference[\\/](sars-2003|mpox-2022)/;
const HELD_OUT_PATHS = /tools[\\/](realism-v4-full\.json|heldout-ladder\.json|realism-v([5-9]|\d{2,})[^\\/]*\.json)$/;
const SNIFF_EXT = /\.(json|html?)$/i;
const HELD_OUT_FLAG = /"heldOut"\s*:\s*true/;

// The original functions, kept for the guard's own path resolution and content check.
const realpathSync = fs.realpathSync.bind(fs), statSync = fs.statSync.bind(fs), readOrig = fs.readFileSync.bind(fs);

const pathOf = (p) => {
  if (typeof p === "string") return p;
  if (p instanceof URL) return p.protocol === "file:" ? fileURLToPath(p) : p.href;
  if (Buffer.isBuffer(p)) return p.toString("utf8");
  return null; // a file descriptor or FileHandle: no path to check
};
// The absolute path, through symbolic links when the file exists ("data/reference/../reference/x" and a link to a
// held-out file both resolve to the real file).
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
syncBuiltinESMExports();
