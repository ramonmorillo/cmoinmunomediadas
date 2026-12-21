// Generación de informes y utilidades de exportación/copia. Todo el
// contenido se construye EXCLUSIVAMENTE a partir de datos confirmados por el
// farmacéutico (encargo, "PRINCIPIO FUNDAMENTAL"). No se generan
// diagnósticos ni conclusiones no sustentadas por las variables confirmadas.

import { BLOCKS, DISEASE_TYPES, getFieldDefinition } from './config.js';
import { getConfirmedClinicalValues, completionStats } from './data-layer.js';
import { CATEGORY_LABELS } from './interventions-catalog.js';

const DIMENSION_LABELS = { capacidad: 'Capacidad', motivacion: 'Motivación', oportunidad: 'Oportunidad' };
const ORIGIN_KEYS = ['ai_confirmed', 'ai_modified', 'manual', 'unknown'];
const ORIGIN_LABELS = {
  ai_confirmed: 'Extracción (confirmada sin cambios)',
  ai_modified: 'Extracción (corregida por el farmacéutico)',
  manual: 'Entrada manual',
  unknown: 'Desconocida / no disponible'
};

function diseaseLabel(tipoEI) {
  const found = DISEASE_TYPES.find((d) => d.id === tipoEI);
  return found ? found.label : tipoEI || '—';
}

function formatDate(iso) {
  if (!iso) return new Date().toLocaleDateString('es-ES');
  try {
    return new Date(iso).toLocaleDateString('es-ES');
  } catch (err) {
    return iso;
  }
}

// Aviso de provisionalidad / modificación profesional que acompaña al nivel en los resúmenes.
function levelNote(ev) {
  if (!ev) return '';
  const parts = [];
  if (ev.override) parts.push(`nivel final ${ev.finalLabel} por modificación profesional (modelo: ${ev.strat.levelLabel})`);
  if (ev.provisional) parts.push(`PROVISIONAL: ${ev.pending.length} variable(s) sin confirmar${ev.upper ? `, puntuación máxima posible ${ev.upper.total}` : ''}`);
  return parts.length ? ` [${parts.join('; ')}]` : '';
}

// ---- Resumen inteligente (sección 19) ----
export function buildExecutiveSummary(state, ev) {
  const { stratification, needs, context, selectedInterventions } = state;
  if (!stratification) return '';
  const note = levelNote(ev);
  const dims = ['capacidad', 'motivacion', 'oportunidad'].filter((d) => needs && needs[d] && needs[d].length > 0);
  const dimsText = dims.length ? dims.map((d) => DIMENSION_LABELS[d]).join(' y ') : 'ninguna dimensión destacada';
  const topFactors = stratification.contributingFactors.slice(0, 3).map((f) => f.label).join(', ') || 'ninguno con puntuación relevante';

  const edadTexto = context.edad ? `${context.edad} años` : '';
  const diagnostico = context.diagnosticoEspecifico || diseaseLabel(context.tipoEI) || 'enfermedad inmunomediada';

  return `Paciente ${edadTexto ? edadTexto + ', ' : ''}con ${diagnostico}, clasificado en ${stratification.levelLabel} (${stratification.total}/${stratification.maxPossible} puntos)${
    stratification.pregnancyTrigger ? ' — prioridad determinada por embarazo/deseo gestacional' : ''
  }${note}. Los principales factores que condicionan la estratificación son: ${topFactors}. Se identifican necesidades predominantes en ${dimsText}. Se han seleccionado ${selectedInterventions.length} intervención(es) farmacéutica(s).`;
}

// ---- Informe de extracción IA (sección 18) ----
export function buildExtractionReport(state) {
  // Trazabilidad por origen de cada variable confirmada. La extracción es
  // local y por reglas (sin IA ni servicios externos); este informe no incluye
  // el texto clínico ni las evidencias (ver PRIVACY.md).
  const rows = [];
  const collect = (bucket, isContext) => {
    Object.entries(bucket || {}).forEach(([id, v]) => {
      if (!v || !v.confirmed) return;
      const field = getFieldDefinition(id);
      const origin = v.value === null || v.value === undefined || v.value === '' ? 'unknown' : ORIGIN_KEYS.includes(v.origin) ? v.origin : 'manual';
      rows.push({ id, isContext, label: field ? field.label : id, value: v.value, origin });
    });
  };
  collect(state.variables, false);
  collect(state.contextVariables, true);

  const lines = [];
  lines.push('INFORME DE EXTRACCIÓN ASISTIDA — TRAZABILIDAD');
  lines.push('');
  lines.push('Método: extracción local por reglas en el navegador (sin IA generativa ni servicios externos). Toda propuesta requiere confirmación del farmacéutico.');
  if (state.context && state.context.fechaEvaluacion) lines.push(`Fecha de evaluación: ${state.context.fechaEvaluacion}`);
  lines.push('');
  const byOrigin = { ai_confirmed: [], ai_modified: [], manual: [], unknown: [] };
  rows.forEach((r) => byOrigin[r.origin].push(r));
  if (!byOrigin.ai_confirmed.length && !byOrigin.ai_modified.length) {
    lines.push('No se ha incorporado ninguna propuesta de la extracción asistida en esta sesión (estratificación manual).');
  }
  lines.push(`Propuestas de la extracción confirmadas sin cambios: ${byOrigin.ai_confirmed.length}`);
  lines.push(`Propuestas de la extracción corregidas por el farmacéutico: ${byOrigin.ai_modified.length}`);
  lines.push(`Variables introducidas/confirmadas manualmente: ${byOrigin.manual.length}`);
  lines.push(`Variables marcadas como sin determinar: ${byOrigin.unknown.length}`);
  if (rows.length) {
    lines.push('');
    lines.push('Detalle:');
    rows.forEach((r) => lines.push(`  · ${r.label} → ${r.value ?? '(no determinado)'} [${ORIGIN_LABELS[r.origin]}]`));
  }
  return lines.join('\n');
}

// ---- Resumen compacto para pegar en la HCE (sección 20) ----
export function buildHceSummary(state, ev) {
  const { context, stratification } = state;
  if (!stratification) return '';
  const note = levelNote(ev);
  const fecha = formatDate(context.fechaEvaluacion);
  const factores = stratification.contributingFactors.slice(0, 3).map((f) => f.label).join(', ') || 'sin factores relevantes adicionales';
  return `[${fecha}] Atención Farmacéutica – Estratificación CMO-MAPEX. ${diseaseLabel(context.tipoEI)}${
    context.diagnosticoEspecifico ? ` (${context.diagnosticoEspecifico})` : ''
  }. ${stratification.levelLabel} — ${stratification.total}/${stratification.maxPossible} puntos${
    stratification.pregnancyTrigger ? ' (prioridad por embarazo/deseo gestacional)' : ''
  }${note}. Factores principales: ${factores}. Seguimiento: ${stratification.followUp}. Farmacéutico: ${context.farmaceutico || '[firma]'}.`;
}

export async function copyToClipboard(text) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text);
    return true;
  }
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } finally {
    document.body.removeChild(textarea);
  }
  return ok;
}

export function downloadTextFile(filename, content, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function reportFileName(state, extension) {
  const fecha = state.context.fechaEvaluacion || new Date().toISOString().split('T')[0];
  const hospital = state.context.hospital ? `${state.context.hospital.replace(/\s+/g, '_')}-` : '';
  const dx = (state.context.diagnosticoEspecifico || 'informe').replace(/\s+/g, '_');
  return `CMO-Inmunomediadas-${hospital}${dx}-${fecha}.${extension}`;
}

export { CATEGORY_LABELS, DIMENSION_LABELS, ORIGIN_LABELS };
