/**
 * Shrink the Freebuff Sites deploy output to fit the upload limit.
 * Touches only `freebuff-sites-build/` (generated); source `public/` is untouched.
 *
 * Run after `sites_setup prepare_next` and before `sites deploy`:
 *   node scripts/shrink-sites-build.mjs
 */
import { readdirSync, statSync, unlinkSync, renameSync, writeFileSync, readFileSync } from "node:fs";
import { join, extname } from "node:path";
import { build } from "esbuild";
import sharp from "sharp";

const root = "freebuff-sites-build";
const workerDir = join(root, "worker");
const assetsDir = join(root, "assets");

function totalSize(dir) {
  let sum = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name);
    if (entry.isDirectory()) sum += totalSize(p);
    else sum += statSync(p).size;
  }
  return sum;
}

function walk(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name);
    if (entry.isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

const before = totalSize(root);

// 1) Remove source maps from the worker output.
for (const f of walk(workerDir)) {
  if (f.endsWith(".map")) unlinkSync(f);
}

// 2) Minify worker/deploy-entry.js (skip when already minified).
const entry = join(workerDir, "deploy-entry.js");
if (statSync(entry).size > 18 * 1024 * 1024) {
  const tmpOut = join(workerDir, "deploy-entry.min.js");
  await build({
    entryPoints: [entry],
    outfile: tmpOut,
    minify: true,
    keepNames: true,
    platform: "neutral",
    format: "esm",
    target: "es2022",
    legalComments: "none",
    logLevel: "error",
  });
  renameSync(tmpOut, entry);
}

// 3) Compress images in the deploy output (scroll frames are also resized to 640w).
const files = walk(assetsDir).filter((f) =>
  [".jpg", ".jpeg", ".png", ".webp"].includes(extname(f).toLowerCase()),
);
let done = 0;
for (const file of files) {
  try {
    const raw = readFileSync(file);
    const input = await sharp(raw, { failOn: "none" }).metadata();
    const isFrame = file.includes("scroll-frames");
    let pipeline = sharp(raw, { failOn: "none" });
    if (isFrame && (input.width ?? 0) > 640) {
      pipeline = pipeline.resize({ width: 640, withoutEnlargement: true });
    }
    const ext = extname(file).toLowerCase();
    let out;
    if (ext === ".png") {
      out = await pipeline.png({ quality: 70, compressionLevel: 9, palette: true }).toBuffer();
    } else if (ext === ".webp") {
      out = await pipeline.webp({ quality: 70 }).toBuffer();
    } else {
      out = await pipeline.jpeg({ quality: isFrame ? 30 : 68, mozjpeg: true }).toBuffer();
    }
    if (out.length < statSync(file).size) writeFileSync(file, out);
    done++;
  } catch (err) {
    console.warn("skip", file, err.message);
  }
}

const after = totalSize(root);
console.log(JSON.stringify({
  imagesProcessed: done,
  beforeMiB: +(before / 1048576).toFixed(2),
  afterMiB: +(after / 1048576).toFixed(2),
  workerMiB: +(totalSize(workerDir) / 1048576).toFixed(2),
  assetsMiB: +(totalSize(assetsDir) / 1048576).toFixed(2),
  cacheMiB: +(totalSize(join(root, "cache")) / 1048576).toFixed(2),
}));
