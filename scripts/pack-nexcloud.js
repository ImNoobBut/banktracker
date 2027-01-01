'use strict';

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT_DIR = path.resolve(__dirname, '..');
const STAGE_DIR = path.join(ROOT_DIR, '.pack-nexcloud');
const ZIP_PATH = path.join(ROOT_DIR, 'zy-icy-nexcloud-upload.zip');

const INCLUDE = [
  '.env.example',
  'index.js',
  'LICENSE',
  'package.json',
  'README.md',
  'backend/package.json',
  'backend/package-lock.json',
  'backend/tsconfig.json',
  'backend/prisma',
  'backend/dist',
  'frontend/dist',
  'scripts/database-url.js',
  'scripts/host-boot.js',
  'scripts/host-install.js',
  'scripts/pack-nexcloud.js',
  'docs',
  'uploads/.gitkeep',
  'backups/.gitkeep',
];

function copyRecursive(from, to) {
  const stat = fs.statSync(from);
  if (stat.isDirectory()) {
    fs.mkdirSync(to, { recursive: true });
    for (const entry of fs.readdirSync(from)) {
      copyRecursive(path.join(from, entry), path.join(to, entry));
    }
    return;
  }
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
}

function main() {
  const required = [
    path.join(ROOT_DIR, 'backend', 'dist', 'server.js'),
    path.join(ROOT_DIR, 'frontend', 'dist', 'index.html'),
  ];
  for (const file of required) {
    if (!fs.existsSync(file)) {
      console.error(`Missing ${path.relative(ROOT_DIR, file)}. Run npm run build first.`);
      process.exit(1);
    }
  }

  fs.rmSync(STAGE_DIR, { recursive: true, force: true });
  fs.mkdirSync(STAGE_DIR, { recursive: true });

  for (const relative of INCLUDE) {
    const from = path.join(ROOT_DIR, relative);
    if (!fs.existsSync(from)) {
      console.error(`Missing ${relative}`);
      process.exit(1);
    }
    copyRecursive(from, path.join(STAGE_DIR, relative));
  }

  if (fs.existsSync(ZIP_PATH)) fs.unlinkSync(ZIP_PATH);

  const packed = spawnSync(
    'powershell',
    [
      '-NoProfile',
      '-Command',
      [
        "Add-Type -AssemblyName System.IO.Compression",
        "Add-Type -AssemblyName System.IO.Compression.FileSystem",
        `$stage = '${STAGE_DIR}'`,
        `$zipPath = '${ZIP_PATH}'`,
        "if (Test-Path $zipPath) { Remove-Item $zipPath -Force }",
        "$zip = [System.IO.Compression.ZipFile]::Open($zipPath, 'Create')",
        "Get-ChildItem -Path $stage -Recurse -File | ForEach-Object {",
        "  $rel = $_.FullName.Substring($stage.Length).TrimStart('\\').Replace('\\','/')",
        "  [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $_.FullName, $rel) | Out-Null",
        "}",
        "$zip.Dispose()",
      ].join('; '),
    ],
    { stdio: 'inherit' },
  );
  fs.rmSync(STAGE_DIR, { recursive: true, force: true });
  if (packed.status !== 0) process.exit(packed.status || 1);
  console.log(`Wrote ${ZIP_PATH}`);
}

main();
