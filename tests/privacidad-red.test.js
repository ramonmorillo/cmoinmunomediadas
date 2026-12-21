import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

// Invariante de privacidad: el texto clínico se procesa solo en el navegador.
// El módulo remoto clinical-extraction-service.js se retiró en diciembre de 2026; esta prueba impide su
// reaparición y que el código propio abra conexiones de red. Reintroducirlo exige una decisión consciente
// (evaluación de protección de datos y revisión de PRIVACY.md/AI_POLICY.md).
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'assets');
const files = (dir) => fs.readdirSync(dir, {withFileTypes: true}).flatMap((e) => e.isDirectory() ? (e.name === 'cmo-ds' ? [] : files(path.join(dir, e.name))) : e.name.endsWith('.js') ? [path.join(dir, e.name)] : []);
const own = files(root);

test('el servicio de extracción remoto no existe ni se referencia', () => {
  assert.ok(!fs.existsSync(path.join(root, 'modules', 'clinical-extraction-service.js')));
  for (const f of own) assert.ok(!/clinical-extraction-service|extractionEndpointUrl/.test(fs.readFileSync(f, 'utf8')), `${path.relative(root, f)} referencia el servicio remoto`);
});
test('el código propio no usa fetch, XHR, sendBeacon, WebSocket ni EventSource', () => {
  for (const f of own) assert.ok(!/\b(?:fetch\s*\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource)\b/.test(fs.readFileSync(f, 'utf8')), `${path.relative(root, f)} abre conexiones de red`);
});
test('index.html no configura ningún endpoint remoto', () => {
  assert.ok(!/extractionEndpointUrl/.test(fs.readFileSync(path.join(root, '..', 'index.html'), 'utf8')));
});
