'use strict';
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const root = path.resolve(__dirname, '../../..');
const ts = require(path.join(root, 'node_modules/typescript'));
const {bundleWorker} = require(path.join(root, 'scripts/export-maze-preview.cjs'));
const bundle = bundleWorker(path.join(root, 'scripts/maze-browser-worker.cjs'));
const raw = ts.readConfigFile(path.join(root, 'tsconfig.json'), ts.sys.readFile);
const options = ts.convertCompilerOptionsFromJson(raw.config.compilerOptions, root).options;
const checks = [];
for (const relative of Object.keys(bundle.sources)) {
  if (!relative.startsWith('dist/')) continue;
  const original = relative.slice(5).replace(/\.js$/, '.ts');
  const emitted = fs.readFileSync(path.join(root, relative), 'utf8');
  const derived = ts.transpileModule(fs.readFileSync(path.join(root, original), 'utf8'),
    {fileName: path.join(root, original), compilerOptions: options}).outputText;
  checks.push({original, emitted: relative, identical: emitted === derived,
    sha256: crypto.createHash('sha256').update(emitted).digest('hex')});
}
const report = {allMatch: checks.every(item => item.identical), compiledModules: checks.length, checks};
fs.writeFileSync(path.join(__dirname, 'build-provenance.json'), JSON.stringify(report, null, 2) + '\n');
process.stdout.write(JSON.stringify({allMatch: report.allMatch, compiledModules: report.compiledModules,
  mismatches: checks.filter(item => !item.identical).map(item => item.original)}) + '\n');
process.exitCode = report.allMatch ? 0 : 1;
