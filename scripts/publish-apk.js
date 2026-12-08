const fs = require("fs");
const path = require("path");

const outDir = path.join(__dirname, "..", "android", "app", "build", "outputs", "apk", "release");
const destDir = path.join(__dirname, "..", "..", "frontend", "public", "downloads");
const src = path.join(outDir, "app-release.apk");

if (!fs.existsSync(src)) {
  console.error("APK introuvable. Lance d'abord : npm run android:release");
  process.exit(1);
}
fs.mkdirSync(destDir, { recursive: true });
fs.copyFileSync(src, path.join(destDir, "edubenin.apk"));
const legacy = path.join(destDir, "edubenin-ancien.apk");
if (fs.existsSync(legacy)) fs.unlinkSync(legacy);

const mo = (fs.statSync(src).size / 1024 / 1024).toFixed(1);
console.log(`edubenin.apk (64 et 32 bits, ${mo} Mo) copié dans frontend/public/downloads/`);
