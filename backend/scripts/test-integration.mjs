import { spawn } from 'node:child_process';
import { readdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const tsxBin = resolve(root, 'node_modules/.bin/tsx');
const integrationDir = resolve(root, 'tests/integration');
const isolatedFile = 'digest-delivery.test.ts';
const env = { ...process.env, RUN_INTEGRATION: '1' };

function runTsxTest(files) {
  return new Promise((resolveRun, rejectRun) => {
    const child = spawn(tsxBin, ['--test', ...files], { cwd: root, env, stdio: 'inherit' });
    child.once('error', rejectRun);
    child.once('exit', (code, signal) => resolveRun(signal ? 1 : (code ?? 1)));
  });
}

const args = process.argv.slice(2);
if (args.length > 0) {
  process.exit(await runTsxTest(args));
}

const all = (await readdir(integrationDir)).filter(name => name.endsWith('.test.ts')).sort();
const parallelFiles = all.filter(name => name !== isolatedFile).map(name => `tests/integration/${name}`);
const isolatedFiles = all.includes(isolatedFile) ? [`tests/integration/${isolatedFile}`] : [];

const parallelCode = parallelFiles.length ? await runTsxTest(parallelFiles) : 0;
if (parallelCode !== 0) process.exit(parallelCode);

// Digest delivery scans and claims all due profiles across the database, so run it isolated.
const isolatedCode = isolatedFiles.length ? await runTsxTest(isolatedFiles) : 0;
process.exit(isolatedCode);
