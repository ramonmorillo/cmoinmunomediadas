import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import {evaluate, legacy, current, levelOf} from '../scripts/eval-extractor.js';
import {GOLD, REFERENCE_DATE} from './fixtures/extractor-gold.js';
import {extract, analyzeUncertainty, buildInterview} from '../assets/cmo-ds/cmo-clinical-extractor.js';
import {adapter, withCase} from '../assets/extractor/adapter.js';
import {FIELD_DEFINITIONS} from '../assets/modules/config.js';
import {computeStratification} from '../assets/modules/cmo-engine.js';

const run = (t, o = {}) => extract(t, adapter, {referenceDate: REFERENCE_DATE, ...o});

test('banco sintético: ≥30 casos, conjuntos dev/eval separados, ids únicos', () => {
  assert.ok(GOLD.length >= 30); assert.equal(new Set(GOLD.map(c => c.id)).size, GOLD.length);
  assert.ok(GOLD.filter(c => c.set === 'dev').length >= 10 && GOLD.filter(c => c.set === 'eval').length >= 15);
});
for (const set of ['dev', 'eval']) test(`evaluación (${set}): sin firmes indebidas, sin errores de valor/puntuación y mejor sensibilidad que el extractor anterior`, () => {
  const cs = GOLD.filter(c => c.set === set), a = evaluate(legacy, cs).t, b = evaluate(current, cs).t;
  assert.equal(b.unsafe, 0); assert.equal(b.wrongValue, 0); assert.equal(b.scoring, 0); assert.equal(b.priorityDiff, 0);
  assert.ok(b.tp >= a.tp && b.fp <= a.fp);
});
test('regresión: el motor original computeStratification da lo mismo para las respuestas de referencia (instantánea)', () => {
  const snap = JSON.parse(fs.readFileSync(new URL('./fixtures/calc-snapshot.json', import.meta.url), 'utf8'));
  for (const c of GOLD) assert.deepEqual(levelOf(Object.entries(c.gold).filter(([, g]) => g !== 'review')), snap[c.id], c.id);
});
test('las propuestas usan solo valores de opción de config.js (o tipoEI/edad)', () => {
  const tipos = ['dermatologica', 'musculo-esqueletica', 'gastro-intestinal'];
  for (const c of GOLD) for (const v of Object.values(run(c.text).variables)) for (const p of v.proposals) if (p.value != null && typeof p.value !== 'object') {
    if (v.id === 'tipoEI') assert.ok(tipos.includes(p.value), `${c.id}/tipoEI`); else if (v.id === 'edad') assert.ok(/^\d{1,3}$/.test(p.value), `${c.id}/edad`);
    else assert.ok(FIELD_DEFINITIONS.find(f => f.id === v.id).options.some(o => o.value === p.value), `${c.id}/${v.id}: ${p.value}`);
  }
});
test('«psoriasis desde hace 15 años» no es la edad; la edad se lee de «mujer de N años»', () => {
  assert.equal(run('Paciente con psoriasis desde hace 15 años.').variables.edad.status, 'grey');
  assert.equal(run('Mujer de 34 años con psoriasis.').variables.edad.value, '34');
});
test('«no fumador» y «exfumador» no puntúan tabaquismo', () => {
  assert.equal(run('No fumador.').variables.tabaquismo.value, 'no'); assert.equal(run('Exfumador.').variables.tabaquismo.value, 'no');
  assert.equal(run('Fumador activo.').variables.tabaquismo.value, 'si');
});
test('negación y antecedentes familiares no se atribuyen al paciente', () => {
  assert.notEqual(run('Madre con depresión.').variables.problemas_psicologicos.status, 'green');
  assert.notEqual(run('Padre fumador.').variables.tabaquismo.status, 'green');
  assert.equal(run('No presenta malabsorción ni desnutrición.').variables.problemas_nutricionales.value, 'no');
});
test('la ausencia de información nunca es un valor seguro', () => {
  const r = run('Paciente en seguimiento.').variables;
  for (const id of Object.keys(r)) assert.equal(r[id].status, 'grey', id);
});
test('embarazo: solo firme si es actual; antecedentes y deseo a largo plazo van a revisión', () => {
  assert.equal(run('Embarazada de 20 semanas.').variables.embarazada.value, 'si');
  assert.notEqual(run('Embarazo previo en 2015.').variables.embarazada.status, 'green');
  assert.notEqual(run('Deseo de embarazo a largo plazo, dentro de 5 años.').variables.deseo_embarazo.status, 'green');
});
test('ventanas del modelo: ingresos (2 meses), cambios (6 meses), reacciones (1 año)', () => {
  assert.equal(run('Ingreso hospitalario hace 1 mes.').variables.hospitalizaciones_urgencias.value, 'si');
  assert.notEqual(run('Ingreso hospitalario hace 3 años.').variables.hospitalizaciones_urgencias.status, 'green');
  assert.notEqual(run('Sin ingresos.').variables.hospitalizaciones_urgencias.status, 'green');
  assert.notEqual(run('Cambio de tratamiento hace 8 meses.').variables.modificacion_regimen.status, 'green');
  assert.notEqual(run('Reacción adversa hace 2 años.').variables.reacciones_adversas.status, 'green');
});
test('cortes del propio modelo: IMC ≥30, EVA ≥7, ≥6 medicamentos; escalas sin corte ⇒ revisión', () => {
  assert.equal(run('IMC 30.').variables.peso_obesidad.value, 'si'); assert.equal(run('IMC 29.').variables.peso_obesidad.value, 'no');
  assert.equal(run('EVA 7/10.').variables.dolor_presente.value, 'si'); assert.equal(run('EVA 6/10.').variables.dolor_presente.value, 'no');
  assert.equal(run('Toma 6 medicamentos.').variables.polimedicacion.value, 'si'); assert.equal(run('Toma 5 medicamentos.').variables.polimedicacion.value, 'no');
  assert.notEqual(run('DAS28 4,8.').variables.actividad_enfermedad.status, 'green');
});
test('variables manuales (calidad de vida, soporte, ISMP…) nunca son verdes ni confirmables en bloque', () => {
  const r = run('Calidad de vida disminuida. Sin apoyo familiar. Medicamento de alto riesgo ISMP. Incompatibilidad laboral.');
  for (const v of Object.values(r.variables)) if (v.resolution === 'manual') { assert.notEqual(v.status, 'green', v.id); assert.equal(v.batchConfirmable, false, v.id); }
});
test('determinismo', () => { const t = 'Mujer de 41 años con psoriasis. Diabetes e hipertensión. Toma 9 medicamentos.'; assert.deepEqual(run(t).variables, run(t).variables); });
test('entrevista local y análisis de incertidumbre con el motor original', () => {
  const res = run('Mujer de 40 años con psoriasis. Toma 7 medicamentos.'); assert.ok(buildInterview(res, adapter).items.length > 0);
  const confirmed = Object.fromEntries(Object.values(res.variables).filter(v => v.status === 'green').map(v => [v.id, v.value]));
  const u = analyzeUncertainty(withCase(computeStratification), confirmed);
  assert.equal(typeof u.reliable, 'boolean'); if (!u.reliable) assert.ok(u.reason);
});
test('privacidad: sin red, almacenamiento persistente, consola ni reloj en el adaptador', () => {
  const src = fs.readFileSync(new URL('../assets/extractor/adapter.js', import.meta.url), 'utf8');
  assert.ok(!/fetch\(|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|indexedDB|console\.|new Date\(|Date\.now/.test(src));
});
test('el motor, la configuración y el extractor anterior siguen fijados por hash (sin modificaciones)', () => {
  const fp = JSON.parse(fs.readFileSync(new URL('./fixtures/clinical-files.sha256.json', import.meta.url), 'utf8'));
  for (const [f, h] of Object.entries(fp)) {
    const text = fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8').replace(/export const APP_VERSION = '[^']*';/, 'export const APP_VERSION = X;');
    assert.equal(crypto.createHash('sha256').update(text).digest('hex'), h, f);
  }
});
