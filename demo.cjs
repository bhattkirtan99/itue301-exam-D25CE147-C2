// Install locked packages, build the client, then run the local demo on Windows, macOS or Linux.
const { spawnSync } = require('node:child_process');
const { join } = require('node:path');
const fs = require('node:fs');
const { createHash } = require('node:crypto');

function npm(folder, args) {
  const windows = process.platform === 'win32';
  const result = spawnSync(windows ? 'cmd.exe' : 'npm', windows ? ['/d', '/c', 'npm.cmd', ...args] : args, {
    cwd: join(__dirname, folder), stdio: 'inherit',
  });
  if (result.error || result.status !== 0) {
    throw new Error('npm ' + args.join(' ') + ' failed in ' + folder + '. See the output above.');
  }
}

async function main() {
  if (Number(process.versions.node.split('.')[0]) < 24) throw new Error('Install Node.js 24 LTS, reopen PowerShell, then retry.');
  for (const folder of ['backend', 'frontend']) {
    const base = join(__dirname, folder);
    const lock = fs.readFileSync(join(base, 'package-lock.json'));
    const fingerprint = createHash('sha256').update(lock).update(process.version + process.platform + process.arch).digest('hex');
    const marker = join(base, 'node_modules', '.swiftparcel-installed');
    if (!fs.existsSync(marker) || fs.readFileSync(marker, 'utf8') !== fingerprint) {
      npm(folder, ['ci']);
      fs.writeFileSync(marker, fingerprint);
    }
  }
  npm('frontend', ['run', 'build']);
  await require('./backend/demo')();
}
main().catch(error => { console.error('Demo setup:', error.message); process.exitCode = 1; });
