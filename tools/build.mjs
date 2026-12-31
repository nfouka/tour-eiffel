import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const page = fs.readFileSync(path.join(root, 'src', 'page.html'), 'utf8');
const jsDir = path.join(root, 'src', 'js');
const files = fs.readdirSync(jsDir)
  .filter(name => name.endsWith('.js'))
  .sort();
const code = files.map(name => fs.readFileSync(path.join(jsDir, name), 'utf8')).join('\n');
const temporary = path.join(os.tmpdir(), `toureiffel-${process.pid}-${Date.now()}.mjs`);
let check;
try {
  fs.writeFileSync(temporary, code, 'utf8');
  check = spawnSync(process.execPath, ['--check', temporary], { encoding: 'utf8' });
  if (check.status !== 0) {
    process.stderr.write(check.stderr || check.stdout || 'Erreur de syntaxe JavaScript\n');
    process.exitCode = 1;
  }
} finally {
  fs.rmSync(temporary, { force: true });
}
if (process.exitCode) process.exit(process.exitCode);
const html = page.replace('/*__CODE__*/', () => code);
fs.writeFileSync(path.join(root, 'index.html'), html, 'utf8');
console.log(`index.html généré : ${Buffer.byteLength(html, 'utf8')} octets`);
