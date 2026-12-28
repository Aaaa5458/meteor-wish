/* ============================================================
   build-standalone.mjs — 把 CSS/JS/背景/字体/图标 base64 内联，
   产出 dist/index.html 单文件；og.jpg 不内联。
   运行：node scripts/build-standalone.mjs
   ============================================================ */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const read = (p) => fs.readFileSync(path.join(root, p), "utf8");
const exists = (p) => fs.existsSync(path.join(root, p));

const MIME = {
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".woff2": "font/woff2",
  ".svg": "image/svg+xml"
};

// 内联资产清单（og.jpg 除外）
const INLINE_ASSETS = [
  "assets/bg-desktop.webp",
  "assets/bg-mobile.webp",
  "assets/font-brush.woff2",
  "assets/favicon-64.png",
  "assets/apple-touch-icon.png",
  "assets/icon-512.png"
];

function dataUri(rel) {
  const full = path.join(root, rel);
  if (!fs.existsSync(full)) return null;
  const buf = fs.readFileSync(full);
  const mime = MIME[path.extname(full).toLowerCase()] || "application/octet-stream";
  return "data:" + mime + ";base64," + buf.toString("base64");
}

let html = read("index.html");
let css = read("src/style.css");
let js = read("src/app.js");

// 1) CSS 中的资产引用 → data URI（先去掉 ../ 相对前缀）
INLINE_ASSETS.forEach((rel) => {
  const uri = dataUri(rel);
  if (!uri) return;
  const name = path.basename(rel);
  css = css.split("../assets/" + name).join(uri);
  css = css.split("assets/" + name).join(uri);
});

// 2) JS 中的资产路径 → data URI
INLINE_ASSETS.forEach((rel) => {
  const uri = dataUri(rel);
  if (!uri) return;
  js = js.split('"assets/' + path.basename(rel) + '"').join('"' + uri + '"');
});

// 3) 内联 CSS
html = html.replace(/<link rel="stylesheet" href="src\/style\.css">/,
  "<style>\n" + css + "\n</style>");

// 4) 内联 JS
html = html.replace(/<script src="src\/app\.js"><\/script>/,
  "<script>\n" + js + "\n</script>");

// 5) HTML 中剩余资产图标引用替换为 data URI；缺失文件则移除对应标签
INLINE_ASSETS.forEach((rel) => {
  const uri = dataUri(rel);
  if (!uri) return;
  html = html.split('href="assets/' + path.basename(rel) + '"').join('href="' + uri + '"');
  html = html.split('src="assets/' + path.basename(rel) + '"').join('src="' + uri + '"');
  html = html.split("assets/" + path.basename(rel)).join(uri);
});

// 移除仍指向缺失本地资产的 link 标签（og.jpg 仅用于分享 meta，不随页面加载）
html = html.replace(/<link[^>]*href="assets\/[^"]*"[^>]*>/g, "");
// manifest 内图标路径缺失时清空，避免安装前残留无效引用
html = html.replace(/"src":"assets\/icon-512.png"/g, '"src":""');

const distDir = path.join(root, "dist");
fs.mkdirSync(distDir, { recursive: true });
const out = path.join(distDir, "index.html");
fs.writeFileSync(out, html, "utf8");

// 分享封面不内联，作为静态资源随 dist 一起发布（og:image 使用绝对 HTTPS 地址）
const ogSrc = path.join(root, "assets", "og.jpg");
if (fs.existsSync(ogSrc)) {
  const ogDir = path.join(distDir, "assets");
  fs.mkdirSync(ogDir, { recursive: true });
  fs.copyFileSync(ogSrc, path.join(ogDir, "og.jpg"));
}

const kb = (fs.statSync(out).size / 1024).toFixed(1);
console.log("built:", out, "(" + kb + " KB)");
