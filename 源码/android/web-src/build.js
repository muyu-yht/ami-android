'use strict';

// Android WebView 资源构建脚本：
//   1. esbuild 把 backend/entry.js + 桌面业务库打成单文件 js/backend.bundle.js（IIFE）
//   2. 复制静态页面 / 样式 / 渲染层脚本 / 资源到 app/src/main/assets/www
// 用法：node build.js  （在 web-src 目录下执行）

const path = require('path');
const fs = require('fs');
const esbuild = require('esbuild');

const ROOT = __dirname;
const OUT = path.resolve(ROOT, '..', 'app', 'src', 'main', 'assets', 'www');
const SHIMS = path.join(ROOT, 'shims');

const SHIM_MAP = {
  'node:fs': 'fs.js',
  'node:path': 'path.js',
  'node:crypto': 'crypto.js',
  'node:zlib': 'zlib.js',
  'node:os': 'os.js',
  'node:child_process': 'child_process.js',
  'node:url': 'url.js',
  'node:http': 'http.js',
  'node:https': 'http.js',
  fs: 'fs.js',
  path: 'path.js',
  crypto: 'crypto.js',
  zlib: 'zlib.js',
  os: 'os.js',
  child_process: 'child_process.js',
  url: 'url.js',
  http: 'http.js',
  https: 'http.js',
  electron: 'electron.js',
};

const nodeShimPlugin = {
  name: 'ami-node-shim',
  setup(build) {
    build.onResolve({ filter: /^(node:)?(fs|path|crypto|zlib|os|child_process|url|http|https)$|^electron$/ }, (args) => {
      const key = args.path;
      const file = SHIM_MAP[key];
      if (!file) return null;
      return { path: path.join(SHIMS, file) };
    });
  },
};

function rmrf(p) {
  if (fs.existsSync(p)) fs.rmSync(p, { recursive: true, force: true });
}

function copyDir(src, dst) {
  if (!fs.existsSync(src)) return;
  fs.mkdirSync(dst, { recursive: true });
  for (const ent of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, ent.name);
    const d = path.join(dst, ent.name);
    if (ent.isDirectory()) copyDir(s, d);
    else fs.copyFileSync(s, d);
  }
}

async function main() {
  rmrf(OUT);
  fs.mkdirSync(path.join(OUT, 'js'), { recursive: true });
  fs.mkdirSync(path.join(OUT, 'css'), { recursive: true });
  fs.mkdirSync(path.join(OUT, 'assets'), { recursive: true });

  copyDir(path.join(ROOT, 'css'), path.join(OUT, 'css'));
  copyDir(path.join(ROOT, 'js'), path.join(OUT, 'js'));
  copyDir(path.join(ROOT, 'assets'), path.join(OUT, 'assets'));
  for (const f of ['index.html', 'favicon.ico']) {
    const s = path.join(ROOT, f);
    if (fs.existsSync(s)) fs.copyFileSync(s, path.join(OUT, f));
  }

  const result = await esbuild.build({
    entryPoints: [path.join(ROOT, 'backend', 'entry.js')],
    outfile: path.join(OUT, 'js', 'backend.bundle.js'),
    bundle: true,
    format: 'iife',
    platform: 'browser',
    target: ['es2020', 'chrome90'],
    charset: 'utf8',
    legalComments: 'none',
    logLevel: 'info',
    metafile: true,
    define: {
      __dirname: '"/lib"',
      __filename: '"/lib/index.js"',
      'process.env.NODE_ENV': '"production"',
    },
    inject: [path.join(SHIMS, 'inject.js')],
    plugins: [nodeShimPlugin],
  });

  const outFiles = fs.readdirSync(OUT, { recursive: true });
  console.log('[build] ok · files=' + outFiles.length);
  if (result.metafile) {
    const bytes = Object.values(result.metafile.outputs).reduce((n, o) => n + (o.bytes || 0), 0);
    console.log('[build] backend.bundle.js bytes=' + bytes);
  }
}

main().catch((e) => {
  console.error('[build] failed', e);
  process.exit(1);
});
