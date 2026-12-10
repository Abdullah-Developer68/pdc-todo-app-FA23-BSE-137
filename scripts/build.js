'use strict';

// Build step used by the Jenkins "Code Build" stage.
// 1. syntax-checks every JavaScript file with `node --check`
// 2. copies the server code, static files and package files into dist/
// 3. writes dist/build-info.json (version, Jenkins build number, git commit)

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const root = path.join(__dirname, '..');
const dist = path.join(root, 'dist');
const pkg = require('../package.json');

function jsFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      return jsFiles(full);
    }
    return entry.name.endsWith('.js') ? [full] : [];
  });
}

const sources = [...jsFiles(path.join(root, 'src')), ...jsFiles(path.join(root, 'public'))];
for (const file of sources) {
  execFileSync(process.execPath, ['--check', file]);
}
console.log(`Syntax check passed for ${sources.length} files`);

fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist);
for (const item of ['src', 'public', 'package.json', 'package-lock.json']) {
  fs.cpSync(path.join(root, item), path.join(dist, item), { recursive: true });
}

const buildInfo = {
  version: pkg.version,
  buildNumber: process.env.BUILD_NUMBER || 'local',
  commit: (process.env.GIT_COMMIT || '').slice(0, 7),
  builtAt: new Date().toISOString(),
};
fs.writeFileSync(path.join(dist, 'build-info.json'), JSON.stringify(buildInfo, null, 2));
console.log('Build output written to dist/:', buildInfo);
