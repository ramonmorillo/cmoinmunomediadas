// Informe de extracción: trazabilidad por origen con el panel común (sin lastExtraction).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialState, confirmVariable, markVariableUnknown } from '../assets/modules/data-layer.js';
import { buildExtractionReport } from '../assets/modules/export-layer.js';
import { scoredFieldsForDiseaseType } from '../assets/modules/config.js';

const ids = scoredFieldsForDiseaseType('dermatologica').slice(0, 4).map((f) => f.id);

test('sin propuestas de la extracción: se indica estratificación manual', () => {
  const s = createInitialState();
  confirmVariable(s, ids[0], 'no');
  const r = buildExtractionReport(s);
  assert.match(r, /estratificación manual/);
  assert.match(r, /confirmadas manualmente: 1/);
  assert.doesNotMatch(r, /IA real|endpoint|confianza/);
});

test('con panel: refleja origen confirmado, corregido, manual y sin determinar', () => {
  const s = createInitialState();
  confirmVariable(s, ids[0], 'no'); s.variables[ids[0]].origin = 'ai_confirmed';
  confirmVariable(s, ids[1], 'no'); s.variables[ids[1]].origin = 'ai_modified';
  confirmVariable(s, ids[2], 'no');
  markVariableUnknown(s, ids[3]);
  assert.equal(s.lastExtraction, null);
  const r = buildExtractionReport(s);
  assert.doesNotMatch(r, /estratificación manual/);
  assert.match(r, /confirmadas sin cambios: 1/);
  assert.match(r, /corregidas por el farmacéutico: 1/);
  assert.match(r, /manualmente: 1/);
  assert.match(r, /sin determinar: 1/);
  assert.match(r, /sin IA generativa/);
});

test('el informe no incluye texto clínico ni evidencias', () => {
  const s = createInitialState();
  s.narrativeText = 'TEXTO-CLINICO-SENTINELA';
  confirmVariable(s, ids[0], 'no'); s.variables[ids[0]].aiEvidence = 'EVIDENCIA-SENTINELA';
  assert.doesNotMatch(buildExtractionReport(s), /SENTINELA/);
});
