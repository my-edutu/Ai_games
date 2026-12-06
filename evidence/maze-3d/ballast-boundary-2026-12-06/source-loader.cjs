'use strict';
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ROOT = path.resolve(__dirname, '../../..');
const ts = require(path.join(ROOT, 'node_modules/typescript'));
const diagnostics = [];
function transpile(source, filename) {
  const output = ts.transpileModule(source, {fileName: filename, reportDiagnostics: true,
    compilerOptions: {target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, esModuleInterop: true}});
  for (const diagnostic of output.diagnostics || []) diagnostics.push(ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n'));
  return output.outputText;
}
require.extensions['.ts'] = (module, filename) => module._compile(transpile(fs.readFileSync(filename, 'utf8'), filename), filename);
const resolve = Module._resolveFilename;
Module._resolveFilename = function(request, parent, ...rest) {
  if (typeof request === 'string' && (request.startsWith('.') || path.isAbsolute(request))) {
    const absolute = path.resolve(parent ? path.dirname(parent.filename) : process.cwd(), request);
    if (absolute.startsWith(path.join(ROOT, 'dist') + path.sep) && absolute.endsWith('.js')) {
      const source = path.join(ROOT, path.relative(path.join(ROOT, 'dist'), absolute)).replace(/\.js$/, '.ts');
      if (fs.existsSync(source)) return source;
    }
  }
  return resolve.call(this, request, parent, ...rest);
};
function memoryModule(source, filename) {
  const mod = new Module(filename, module);
  mod.filename = filename;
  mod.paths = Module._nodeModulePaths(path.dirname(filename));
  mod._compile(transpile(source, filename), filename);
  return mod.exports;
}
module.exports = {ROOT, diagnostics, memoryModule};
