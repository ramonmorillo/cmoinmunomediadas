import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

// Invariante de privacidad: el texto clínico se procesa solo en el navegador.
// El módulo clinical-extraction-service.js (ruta opcional a un endpoint remoto) se conserva como código
// heredado, pero ninguna pieza de la aplicación debe importarlo, y ningún otro código propio puede abrir
// conexiones de red (salvo carga local de recursos estáticos). Si se decide usarlo, esta prueba debe
// revisarse conscientemente con la política de privacidad del repositorio.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'assets');
const files = (dir) => fs.readdirSync(dir, {withFileTypes: true}).flatMap((e) => e.isDirectory() ? (e.name === 'cmo-ds' ? [] : files(path.join(dir, e.name))) : e.name.endsWith('.js') ? [path.join(dir, e.name)] : []);
const own = files(root).filter((f) => !f.endsWith('clinical-extraction-service.js'));

test('ninguna pieza de la app importa el servicio de extracción remoto', () => {
  for (const f of own) assert.ok(!/clinical-extraction-service/.test(fs.readFileSync(f, 'utf8')), `${path.relative(root, f)} importa el servicio remoto`);
});
test('el código propio no usa fetch, XHR, sendBeacon, WebSocket ni EventSource', () => {
  for (const f of own) assert.ok(!/\b(?:fetch\s*\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource)\b/.test(fs.readFileSync(f, 'utf8')), `${path.relative(root, f)} abre conexiones de red`);
});
test('el endpoint remoto está vacío por defecto en index.html', () => {
  const html = fs.readFileSync(path.join(root, '..', 'index.html'), 'utf8').replace(/<!--[\s\S]*?-->/g, '');
  assert.ok(!/extractionEndpointUrl\s*:\s*['"][^'"]+['"]/.test(html));
});
