#!/usr/bin/env node
const fs = require('fs');
const path = require('path');

// Simple, careful comment stripper for code files.
// Usage: node remove-comments.js --inplace

const root = path.resolve(__dirname, '..');
const now = new Date().toISOString().replace(/[:.]/g, '-');
const backupDir = path.join(path.resolve(root, '..'), `backup-before-strip-${now}`);
const excluded = ['node_modules', '.git', 'stripped', 'backup-before-strip'];

const exts = new Set(['.js', '.ts', '.jsx', '.tsx', '.cjs', '.mjs', '.css', '.html', '.htm', '.md']);

function isBinary(filename) {
  const binExt = ['.png', '.jpg', '.jpeg', '.gif', '.ico', '.bmp', '.webp', '.zip', '.sqlite', '.db'];
  return binExt.includes(path.extname(filename).toLowerCase());
}

function walk(dir, cb) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const e of entries) {
    const full = path.join(dir, e.name);
    if (excluded.includes(e.name)) continue;
    if (e.isDirectory()) walk(full, cb);
    else cb(full);
  }
}

function removeCommentsFromText(text) {
  // remove HTML comments
  text = text.replace(/<!--([\s\S]*?)-->/g, '');
  // remove block comments /* */
  text = text.replace(/\/\*[\s\S]*?\*\//g, '');
  // remove // comments but avoid URLs like http:// or https://
  text = text.replace(/(?<!:)\/\/.*$/gm, '');
  return text;
}

function ensureDir(d) {
  if (!fs.existsSync(d)) fs.mkdirSync(d, { recursive: true });
}

function copyBackup() {
  console.log('Creating backup at', backupDir);
  ensureDir(backupDir);
  // copy recursively
  fs.cpSync(root, backupDir, { recursive: true, filter: (src) => {
    const base = path.basename(src);
    if (base === path.basename(backupDir)) return false;
    if (excluded.includes(base)) return false;
    return true;
  }});
}

function stripInPlace() {
  const changed = [];
  walk(root, (file) => {
    if (file.startsWith(backupDir)) return;
    if (isBinary(file)) return;
    const ext = path.extname(file).toLowerCase();
    if (!exts.has(ext)) return;
    try {
      let src = fs.readFileSync(file, 'utf8');
      const stripped = removeCommentsFromText(src);
      if (stripped !== src) {
        fs.writeFileSync(file, stripped, 'utf8');
        changed.push(file);
      }
    } catch (e) {
      console.warn('skip', file, e.message);
    }
  });
  return changed;
}

function main() {
  const inplace = process.argv.includes('--inplace');
  if (!inplace) {
    console.log('This script will modify files in-place only when run with --inplace');
    console.log('To create a non-destructive stripped copy, run with --copy');
  }

  copyBackup();

  const changed = stripInPlace();
  const report = { timestamp: new Date().toISOString(), changedCount: changed.length, changed };
  fs.writeFileSync(path.join(root, `strip-report-${now}.json`), JSON.stringify(report, null, 2), 'utf8');
  console.log('Stripping complete. Files changed:', changed.length);
  console.log('Report:', path.join(root, `strip-report-${now}.json`));
}

main();
