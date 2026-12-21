// Adaptador CMO-Inmunomediadas para el CMO Clinical Extractor (núcleo común, DS 0.4.0).
// Propone los valores de opción de config.js ('si'/'no', 'ninguna'/'una'/'mas-una'; edad en años; tipo de EI). No asigna
// puntos: el único motor es computeStratification() (cmo-engine.js, sin cambios). La ausencia de información NUNCA se propone
// como «No». Las variables «embarazada» y «deseo gestacional» fijan prioridad 1 automática: solo se proponen en firme ante una
// mención explícita, actual y afirmada; antecedentes, planes lejanos o dudas quedan en revisión.
// Solo se aplican los cortes que define el MODELO (IMC ≥30, ≥6 medicamentos, EVA ≥7, ventanas de 2 meses / 6 meses / 1 año).
// Donde el modelo no da cifras (índices de actividad, calidad de vida, discapacidad, «enfermedades crónicas complejas»,
// lista ISMP) se muestra evidencia y, como mucho, una propuesta en revisión marcada [PENDIENTE].
// Alcance de idioma: español (léxico del núcleo).
import {FIELD_DEFINITIONS, AGE_GROUPS} from '../modules/config.js';
import {evidenceOf, contextOf as coreContextOf, evalWindow} from '../cmo-ds/cmo-extractor-core.js';

export const ADAPTER_VERSION = '1.0.0';
const NUM_WORDS = {un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, ningun: 0, ninguno: 0, ninguna: 0, cero: 0};
const NUM = '(\\d+|un|uno|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|trece|catorce|quince|cero|ningun|ninguno|ninguna)';
const toNumber = s => { if (s == null) return null; const k = String(s).trim(); if (k in NUM_WORDS) return NUM_WORDS[k]; const n = Number(k.replace(',', '.')); return Number.isFinite(n) ? n : null; };
const sentenceText = (doc, i) => { const s = doc.sentenceAt(i); return doc.t.slice(s.start, s.end); };
const fn = f => (m, doc, opts) => f(m, doc, opts, sentenceText(doc, m.index));
const rev = (reason, value = null) => ({review: true, value, reason});
const ok = (value, reason) => ({value, reason});
const PEND_DOC = '[PENDIENTE: el modelo no define el criterio operativo]';

/** Periodo respecto a los últimos `months` meses: fecha absoluta/relativa del núcleo y, si no, expresiones del propio texto. */
function relMonths(s) {
  let m = s.match(new RegExp('(?:hace|desde hace)\\s+' + NUM + '\\s*(dias?|semanas?|meses|mes|anos?)'));
  if (m) { const n = toNumber(m[1]); return /dia/.test(m[2]) ? n / 30 : /semana/.test(m[2]) ? n / 4.3 : /mes/.test(m[2]) ? n : n * 12; }
  m = s.match(new RegExp('ultim[oa]s?\\s+' + NUM + '\\s*(meses|mes|semanas?|anos?)'));
  if (m) { const n = toNumber(m[1]); return /semana/.test(m[2]) ? n / 4.3 : /mes/.test(m[2]) ? n : n * 12; }
  if (/ultimo ano|este ano|ultimo anyo/.test(s)) return 12;
  if (/ultimo semestre|este semestre/.test(s)) return 6;
  if (/este mes|esta semana|ayer|hoy|actualmente|recientemente/.test(s)) return 0;
  return null;
}
function periodOf(doc, m, opts, s, months) {
  const c = coreContextOf(doc, m.index, m.index + m[0].length, {referenceDate: opts.referenceDate});
  if (c.date) { const w = evalWindow(c.date, months, opts.referenceDate); if (w === 'in' || w === 'out') return w; }
  const r = relMonths(s); if (r !== null) return r <= months ? 'in' : 'out';
  return /\b(?:previamente|en el pasado|anos previos|anos anteriores|en (?:19|20)\d\d)\b/.test(s) ? 'out' : 'unknown';
}

// Edad actual. «psoriasis desde hace 15 años» no es una edad.
const AGE_RE = /(?:\bedad\s*(?:de|:|=)?\s*(\d{1,3})\b|\b(?:varon|mujer|hombre|paciente|senor|senora|adulto|adulta|nino|nina|adolescente|lactante)\s*,?\s*(?:de\s+)?(\d{1,3})\s*(?:anos|a)\b(?!\s*(?:de|desde|tras|despues))|\b(\d{1,3})\s*anos\s+de\s+edad\b|\b(\d{1,3})\s*(?:anos|a)\s*,?\s*(?:varon|mujer|hombre)\b|\bde\s+(\d{1,3})\s+anos\b(?!\s*(?:de|desde|tras|despues)))/;
const ageOf = m => toNumber(m.slice(1).find(Boolean));

const COMORB = /\b(?:diabetes(?: mellitus)?(?: tipo (?:1|2|i|ii))?|dm ?2|dm ?1|hipertension(?: arterial)?|hta|dislipemia|dislipidemia|hipercolesterolemia|epoc|asma|cardiopatia(?: isquemica)?|insuficiencia cardiaca|infarto|ictus|enfermedad renal(?: cronica)?|insuficiencia renal|erc|cirrosis|hepatopatia|osteoporosis|apnea del sueno|sindrome metabolico|obesidad|enfermedad cardiovascular)\b/;
const NORM_C = s => s.replace(/\s+/g, ' ').replace(/^(?:diabetes.*|dm ?\d)$/, 'diabetes').replace(/^(?:hipertension.*|hta)$/, 'hipertension').replace(/^(?:dislipemia|dislipidemia|hipercolesterolemia)$/, 'dislipemia').replace(/^(?:insuficiencia renal|erc|enfermedad renal.*)$/, 'enfermedad renal').replace(/^(?:cardiopatia.*|infarto|ictus|enfermedad cardiovascular|insuficiencia cardiaca)$/, 'cardiovascular');
const SPECIALTIES = {reumatologia: 'reumatologia', dermatologia: 'dermatologia', digestivo: 'digestivo', gastroenterologia: 'digestivo', endocrinologia: 'endocrinologia', psiquiatria: 'psiquiatria', ginecologia: 'ginecologia', nefrologia: 'nefrologia', oftalmologia: 'oftalmologia', cardiologia: 'cardiologia', neumologia: 'neumologia', traumatologia: 'traumatologia', hepatologia: 'hepatologia', urologia: 'urologia'};

const RULES = {
  sexo_mujer: [
    {id: 'sexo_mujer.1', description: 'Sexo femenino', re: /\b(?:mujer|sexo femenino|paciente femenina|femenina)\b/, value: 'si', whenNegated: 'review'},
    {id: 'sexo_mujer.2', description: 'Sexo masculino', re: /\b(?:varon|hombre|sexo masculino|paciente masculino|masculino)\b/, value: 'no', whenNegated: 'review'}],
  peso_obesidad: [
    {id: 'peso_obesidad.1', ignoreNegation: true, description: 'IMC numérico (corte del modelo: ≥30)', re: /\b(?:imc|indice de masa corporal)\b\s*(?:de|=|:|es|actual)?\s*(\d{2}(?:[.,]\d{1,2})?)\b/, value: m => { const n = Number(m[1].replace(',', '.')); if (!Number.isFinite(n) || n < 10 || n > 80) return rev('IMC fuera de rango plausible'); return ok(n >= 30 ? 'si' : 'no', `IMC ${m[1]} (corte del modelo: ≥30)`); }},
    {id: 'peso_obesidad.2', description: 'Obesidad mencionada de forma expresa (criterio del modelo)', whenNegated: 'no', re: /\bobesidad\b/, value: 'si'},
    {id: 'peso_obesidad.3', whenNegated: 'review', description: 'Sobrepeso, normopeso o bajo peso: no alcanza IMC 30', re: /\b(?:sobrepeso|normopeso|peso normal|bajo peso)\b/, value: rev('Sobrepeso/normopeso/bajo peso sugiere IMC <30; confirmar con la cifra', 'no')}],
  embarazada: [
    {id: 'embarazada.1', ignoreNegation: true, description: 'Prueba de embarazo negativa', re: /\b(?:test|prueba) de embarazo negativ[oa]\b/, value: 'no'},
    {id: 'embarazada.2', description: 'Embarazo actual (fija prioridad 1)', whenNegated: 'no', re: /\b(?:embarazada|gestante|embarazo)\b/, exclude: /\b(?:deseo|desea|planific\w+|busqueda de|posibilidad de|riesgo de|antes del|durante el embarazo previo|embarazos? previos?|antecedentes? obstetric\w+|tras el embarazo|tras (?:el )?parto|post-?parto|parto)\b/,
      value: fn((m, doc, o, s) => /\b(?:semanas?|trimestre|fur|fpp|fecha prevista de parto|ecografia|gestacion de|de \d+ semanas)\b/.test(s) || /\bactual(?:mente)?\b|\bembarazada de\b|\bestá embarazada\b/.test(s) ? ok('si', 'Embarazo actual documentado (fija prioridad 1 automática)') : rev('Embarazo mencionado sin datos de actualidad (semanas, trimestre…): fija prioridad 1; confirmar que es actual', 'si'))}],
  deseo_embarazo: [
    {id: 'deseo_embarazo.1', description: 'Deseo gestacional (fija prioridad 1)', whenNegated: 'no', re: /\b(?:deseo gestacional|deseo de (?:embarazo|gestacion|quedarse embarazada)|desea (?:quedarse embarazada|un embarazo|embarazo|gestacion)|planifica(?:ndo)? (?:un )?embarazo|busqueda (?:activa )?de embarazo|busca (?:quedarse embarazada|embarazo))\b/,
      value: fn((m, doc, o, s) => /(en el futuro|a largo plazo|dentro de \w+ anos|mas adelante|algun dia|en unos anos|no a corto plazo)/.test(s) ? rev('Deseo gestacional a largo plazo: el modelo exige «próximamente»; fija prioridad 1; confirmar', 'si') : ok('si', 'Deseo gestacional referido (fija prioridad 1 automática)'))}],
  alcoholismo_drogas: [
    {id: 'alcoholismo_drogas.1', description: 'Consumo de riesgo, abuso o dependencia', whenNegated: 'no', re: /\b(?:alcoholismo|abuso de (?:alcohol|sustancias|drogas)|drogadiccion|dependencia (?:del|al) alcohol|dependencia de (?:drogas|sustancias|opioides|cocaina)|consumo (?:problematico|de riesgo|perjudicial|excesivo|abusivo) de (?:alcohol|sustancias|drogas|toxicos)|usuari[oa] de drogas(?: parenterales| intravenosas)?|udvp|trastorno por consumo de (?:alcohol|sustancias)|consumo habitual de (?:cocaina|heroina|cannabis))\b/, value: 'si'},
    {id: 'alcoholismo_drogas.2', ignoreNegation: true, description: 'Consumo sin criterio de riesgo: no equivale a abuso', re: /\b(?:consumo (?:ocasional|social|moderado|esporadico|puntual|leve) de (?:alcohol|cannabis|marihuana|drogas|sustancias)|consumo de (?:alcohol|cannabis|marihuana)|bebedor(?: social| ocasional| moderado)?|exconsumidor|exalcoholico|exbebedor|abstinente)\b/, reviewOnly: true},
    {id: 'alcoholismo_drogas.3', ignoreNegation: true, description: 'Niega consumo', re: /\b(?:niega (?:consumo|el consumo|abuso|habito)(?: de)?(?: alcohol| toxicos| drogas| sustancias)?|sin (?:consumo|abuso) de (?:alcohol|toxicos|drogas|sustancias)|no consume (?:alcohol|drogas|toxicos|sustancias)|abstemio)\b/, value: 'no'}],
  tabaquismo: [
    {id: 'tabaquismo.1', ignoreNegation: true, description: 'No fumador o exfumador', re: /\b(?:ex-?\s?fumador(?:a)?|extabaquismo|ex tabaquismo|dejo de fumar|no fumador(?:a)?|nunca (?:ha )?fumad[oa]|nunca fumador(?:a)?|niega (?:habito )?tabaquic\w*|niega tabaquismo|no fuma)\b/, value: 'no'},
    {id: 'tabaquismo.2', ignoreNegation: true, description: 'Fumador pasivo o vapeo: no es consumo activo de tabaco', re: /\b(?:fumador(?:a)? pasiv[oa]|tabaquismo pasivo|vapea|cigarrillo electronico|vapeador)\b/, reviewOnly: true},
    {id: 'tabaquismo.3', description: 'Fumador activo', whenNegated: 'no', re: /\b(?:fumador(?:a)? activ[oa]|tabaquismo activo|(?<!ex)(?<!ex-)(?<!ex )\bfumador(?:a)?\b|\bfuma\b|\bfumando\b|cigarrillos? (?:al|por) dia|cig\/dia|habito tabaquico|tabaquismo)\b/, value: 'si'}],
  barreras_comunicacion: [
    {id: 'barreras_comunicacion.1', description: 'Barrera de comunicación', whenNegated: 'no', re: /\b(?:barreras? (?:de )?(?:comunicacion|idiomatica|cultural|cognitiva|linguistica)|dificultad(?:es)? (?:de|para la) comunicacion|no habla (?:el idioma|espanol|castellano)|desconocimiento del idioma|necesita interprete|hipoacusia severa|sordera)\b/, value: 'si'}],
  sin_soporte_social: [
    {id: 'sin_soporte_social.1', description: 'Sin soporte social o familiar', whenNegated: 'no', re: /\b(?:sin (?:apoyo|soporte) (?:social|familiar)|ausencia de (?:apoyo|soporte) (?:social|familiar)|aislamiento social|carece de (?:apoyo|soporte)|sin red de apoyo|sin cuidador)\b/, value: 'si'},
    {id: 'sin_soporte_social.2', ignoreNegation: true, description: '«Vive solo/a»: el modelo exige además que no tenga apoyo', re: /\bvive sol[oa]\b/, reviewOnly: true},
    {id: 'sin_soporte_social.3', description: 'Buen soporte', whenNegated: 'review', re: /\b(?:buen (?:apoyo|soporte) (?:social|familiar)|cuenta con (?:apoyo|soporte) (?:social|familiar)|vive con (?:su )?(?:familia|pareja|hijos|esposo|esposa)|apoyo familiar adecuado)\b/, value: 'no'}],
  situacion_laboral_dificil: [
    {id: 'situacion_laboral_dificil.1', description: 'Incompatibilidad laboral', whenNegated: 'no', re: /\b(?:incompatibilidad (?:laboral|horaria)|(?:horario|jornada|actividad|trabajo) laboral?\b[^.;]{0,40}(?:dificult\w+|impide|incompatible)|trabajo (?:a turnos|nocturno)\b[^.;]{0,40}(?:dificult\w+|impide|incompatible)|no puede acudir[^.;]{0,30}trabajo)\b/, value: 'si'}],
  calidad_vida_baja: [
    {id: 'calidad_vida_baja.1', description: 'Calidad de vida disminuida (declaración)', whenNegated: 'review', re: /\bcalidad de vida (?:disminuida|afectada|baja|reducida|deteriorada|mala|pobre)\b/, value: 'si'},
    {id: 'calidad_vida_baja.2', description: 'Calidad de vida conservada (declaración)', whenNegated: 'review', re: /\bcalidad de vida (?:conservada|buena|normal|adecuada|preservada)\b/, value: 'no'},
    {id: 'calidad_vida_baja.3', ignoreNegation: true, description: 'Escala de calidad de vida con puntuación: el modelo no define el corte de «alterada»', re: /\b(dlqi|sibdq|aims2?|eq-?5d|haq)\b[^.;\d]{0,12}(\d{1,3}(?:[.,]\d)?)\b/, value: m => rev(`${m[1].toUpperCase()} ${m[2]}: el modelo exige puntuación «alterada» sin dar el corte ${PEND_DOC}`)}],
  problemas_psicologicos: [
    {id: 'problemas_psicologicos.1', description: 'Problema psicológico o psiquiátrico', whenNegated: 'review', re: /\b(?:ansiedad|trastorno (?:de )?ansiedad|ansioso|depresion|sindrome depresivo|trastorno depresivo|episodio depresivo|sintomas depresivos|depresivo|depresiva|trastorno bipolar|esquizofrenia|trastorno (?:de )?panico|toc|trastorno obsesivo|tept|trastorno psiquiatrico|trastorno de la conducta alimentaria)\b/, value: 'si'},
    {id: 'problemas_psicologicos.2', ignoreNegation: true, description: 'Niega patología psiquiátrica en su conjunto', re: /\b(?:sin (?:antecedentes|patologia|comorbilidad(?:es)?|trastornos?) (?:psiquiatric\w+|psicologic\w+)|niega (?:patologia|antecedentes) (?:psiquiatric\w+|psicologic\w+)|no (?:refiere|presenta|tiene) (?:patologia|antecedentes) (?:psiquiatric\w+|psicologic\w+))\b/, value: 'no'}],
  deterioro_cognitivo_funcional: [
    {id: 'deterioro_cognitivo_funcional.1', description: 'Deterioro cognitivo o dependencia funcional', whenNegated: 'review', re: /\b(?:deterioro cognitiv[oa]|demencia|alzheimer|dependencia funcional|dependiente para (?:las )?(?:actividades|abvd)|gran dependiente|incapacidad para (?:las )?(?:actividades|abvd))\b/, value: 'si'},
    {id: 'deterioro_cognitivo_funcional.2', ignoreNegation: true, description: 'Niega ambos', re: /\b(?:sin deterioro cognitivo (?:ni|y) (?:sin )?dependencia(?: funcional)?|sin deterioro cognitivo ni funcional|independiente para (?:las )?(?:actividades (?:basicas )?de la vida diaria|abvd)|autonomo para (?:las )?(?:actividades|abvd))\b/, value: 'no'},
    {id: 'deterioro_cognitivo_funcional.3', ignoreNegation: true, description: 'Escala cognitiva/funcional con puntuación: el modelo no da el corte', re: /\b(pfeiffer|katz|barthel|mmse|moca)\b[^.;\d]{0,12}(\d{1,3})\b/, value: m => rev(`${m[1].toUpperCase()} ${m[2]}: el modelo exige prueba «alterada» sin dar el corte ${PEND_DOC}`)}],
  insuficiencia_renal_hepatica: [
    {id: 'insuficiencia_renal_hepatica.1', description: 'Insuficiencia renal o hepática diagnosticada', whenNegated: 'no', re: /\b(?:insuficiencia (?:renal|hepatica)(?: cronica| aguda)?|enfermedad renal cronica|\berc\b(?: estadio \w+)?|cirrosis(?: hepatica)?|fallo (?:renal|hepatico)|hepatopatia cronica descompensada)\b/, value: 'si'},
    {id: 'insuficiencia_renal_hepatica.2', ignoreNegation: true, description: 'Función renal/hepática normal', re: /\b(?:funcion (?:renal|hepatica) (?:normal|conservada)|funcion renal y hepatica (?:normales?|conservadas?)|perfil hepatico normal)\b/, value: 'no'},
    {id: 'insuficiencia_renal_hepatica.3', ignoreNegation: true, description: 'Alteración de pruebas sin diagnóstico de insuficiencia', re: /\b(?:hepatopatia|hipertransaminasemia|transaminasas elevadas|elevacion de transaminasas|filtrado glomerular disminuido|deterioro de la funcion renal|creatinina elevada)\b/, reviewOnly: true}],
  hospitalizaciones_urgencias: [
    {id: 'hospitalizaciones_urgencias.1', ignoreNegation: true, ignoreTemporal: true, description: 'Ingreso o visita a urgencias', re: /\b(?:ingresos? hospitalari[oa]s?|hospitalizacion(?:es)?|hospitalizad[oa]|ingresad[oa]|ingreso por|ingreso en|visita a urgencias|acudio a urgencias|acude a urgencias|urgencias|atendid[oa] en urgencias|paso por urgencias)\b/,
      value: fn((m, doc, o, s) => { if (/\b(?:sin|no (?:ha )?(?:tenido|presentado|requerido|precisado|acudido)|niega|ningun)\b[^.;]{0,30}$/.test(s.slice(0, m.index - doc.sentenceAt(m.index).start))) return undefined; if (/\b(?:hospital de dia|unidad de urgencias del servicio de farmacia|consulta de urgencias programada)\b/.test(s)) return undefined; const p = periodOf(doc, m, o, s, 2);
        return p === 'in' ? ok('si', 'Ingreso/urgencias en los últimos 2 meses') : p === 'out' ? rev('Ingreso/urgencias fuera de los últimos 2 meses: no demuestra ausencia reciente; confirmar', 'no') : rev('Ingreso/urgencias sin fecha: el modelo evalúa los últimos 2 meses', 'si'); })},
    {id: 'hospitalizaciones_urgencias.2', ignoreNegation: true, ignoreTemporal: true, description: 'Sin ingresos ni urgencias', re: /\b(?:sin (?:ingresos?|hospitalizaciones?|visitas a urgencias|urgencias)(?: hospitalari[oa]s?)?|no (?:ha )?(?:tenido|presentado|requerido|precisado|acudido) (?:ingresos?|hospitalizaciones?|a urgencias|visitas a urgencias)|niega (?:ingresos?|hospitalizaciones?)|ningun ingreso)\b/,
      value: fn((m, doc, o, s) => /(ultimos (?:2|dos|3|tres|6|seis|12|doce) meses|ultimo (?:trimestre|semestre|ano)|este ano|desde la ultima (?:revision|consulta)|(?:2|dos|3|tres|6|seis|12|doce) meses)/.test(s) ? ok('no', 'Sin ingresos/urgencias en un periodo que cubre los últimos 2 meses') : rev('Sin ingresos: periodo no especificado (el modelo evalúa los últimos 2 meses)', 'no'))}],
  actividad_enfermedad: [
    {id: 'actividad_enfermedad.1', description: 'Actividad moderada/alta o brote explícito', whenNegated: 'no', re: /\b(?:actividad (?:moderada|alta|grave|severa|intensa)|enfermedad (?:activa|en brote)|(?:brote|reagudizacion|recaida) (?:activo|actual|reciente)|en brote|brote de (?:la )?enfermedad|enfermedad no controlada|mal controlad[oa]|actividad no controlada)\b/, value: 'si'},
    {id: 'actividad_enfermedad.2', description: 'Remisión o actividad baja', whenNegated: 'review', re: /\b(?:remision(?: clinica| completa)?|actividad (?:baja|leve|minima)|enfermedad (?:inactiva|controlada|estable)|baja actividad|sin actividad)\b/, value: 'no'},
    {id: 'actividad_enfermedad.3', ignoreNegation: true, description: 'Índice de actividad con valor: el modelo no da los cortes', re: /\b(das-?28(?:-?pcr|-?vsg)?|cdai|basdai|pasi|hbi|mayo(?: score)?|asdas|dapsa|sdai)\b[^.;\d]{0,12}(\d{1,3}(?:[.,]\d{1,2})?)\b/, value: m => rev(`${m[1].toUpperCase()} ${m[2]}: el modelo habla de «índice compatible con actividad moderada/alta» sin dar cortes ${PEND_DOC}`)},
    {id: 'actividad_enfermedad.4', ignoreNegation: true, description: 'Brote sin precisar actualidad', re: /\bbrotes?\b/, exclude: /\b(?:en brote|brote (?:de (?:la )?enfermedad|activo|actual|reciente)|reagudizacion|recaida)\b/, reviewOnly: true}],
  polimedicacion: [
    {id: 'polimedicacion.1', ignoreNegation: true, description: 'Recuento de medicamentos (corte del modelo: ≥6)', re: new RegExp('\\b(?:toma|tomando|polimedicad[oa] con|en tratamiento con|tratamiento con|con)\\s+' + NUM + '\\s+(?:medicamentos|farmacos|principios activos|medicaciones)\\b'), exclude: /\b(?:biologic\w*|hospitalari\w*)\b[^.;]*\bprevi/,
      value: m => { const n = toNumber(m[1]); if (n === null) return undefined; return ok(n >= 6 ? 'si' : 'no', `${n} medicamentos (corte del modelo: ≥6)`); }},
    {id: 'polimedicacion.2', description: 'Polimedicación declarada sin cifra', whenNegated: 'review', re: /\bpolimedicad[oa]\b|\bpolimedicacion\b/, value: rev('Polimedicación declarada sin cifra: el modelo exige ≥6 medicamentos', 'si')}],
  naive_terapia: [
    {id: 'naive_terapia.1', description: 'Naïve / primera vez con terapia hospitalaria', whenNegated: 'no', re: /\b(?:naive|primera vez (?:que )?(?:recibe|inicia|va a recibir|reciba)[^.;]{0,40}(?:biologic\w+|terapia|tratamiento)|primer (?:tratamiento|biologico|farmaco biologico)|sin (?:tratamiento|terapia) (?:biologic\w+|previ\w+)|sin biologicos previos)\b/, value: 'si'},
    {id: 'naive_terapia.2', ignoreNegation: true, description: 'Tratamiento hospitalario previo', re: /\b(?:biologicos? previos?|tratamiento(?:s)? biologico(?:s)? previo(?:s)?|(?:previamente|ya) tratad[oa] con (?:biologic\w+|anti-?tnf|ustekinumab|adalimumab|infliximab|etanercept|secukinumab|vedolizumab)|fracaso (?:de|a) (?:un )?(?:biologico|anti-?tnf)|no (?:es )?naive)\b/, value: 'no'}],
  modificacion_regimen: [
    {id: 'modificacion_regimen.1', ignoreNegation: true, ignoreTemporal: true, description: 'Cambio de tratamiento', re: /\b(?:cambio (?:de|en el|del) (?:tratamiento|farmaco|biologico)|modificacion (?:del|de) tratamiento|se (?:ha )?(?:cambia(?:do)?|modifica(?:do)?|sustituye|sustituyo|suspende|suspendio|intensifica|inicia|inicio|ajusta|ajusto)\b[^.;]{0,30}\b(?:tratamiento|biologico|dosis|intervalo|farmaco)|escalada (?:de|del) tratamiento|switch)\b/,
      value: fn((m, doc, o, s) => { if (/\bsin (?:cambios|modificaciones)\b/.test(s)) return undefined; const p = periodOf(doc, m, o, s, 6); return p === 'in' ? ok('si', 'Cambio de tratamiento en los últimos 6 meses') : p === 'out' ? rev('Cambio de tratamiento fuera de los últimos 6 meses: no demuestra ausencia de cambios recientes', 'no') : rev('Cambio de tratamiento sin fecha: el modelo evalúa los últimos 6 meses', 'si'); })},
    {id: 'modificacion_regimen.2', ignoreNegation: true, ignoreTemporal: true, description: 'Sin cambios', re: /\bsin (?:cambios|modificaciones) (?:en |de |del )?(?:el |la )?(?:tratamiento|medicacion|terapia|regimen)\b/, value: fn((m, doc, o, s) => /(ultimos (?:6|seis|12|doce) meses|ultimo (?:semestre|ano)|este ano|(?:6|seis|12|doce) meses)/.test(s) ? ok('no', 'Sin cambios en un periodo que cubre los últimos 6 meses') : rev('Sin cambios: periodo no especificado (el modelo evalúa los últimos 6 meses)', 'no'))}],
  medicamento_alto_riesgo: [
    {id: 'medicamento_alto_riesgo.1', description: 'Mención explícita de alto riesgo (ISMP)', whenNegated: 'no', re: /\b(?:medicamentos? de alto riesgo|lista ismp|alto riesgo (?:segun )?ismp|medicamento ismp)\b/, value: 'si'}],
  interacciones: [
    {id: 'interacciones.1', description: 'Interacción relevante mencionada', whenNegated: 'no', re: /\b(?:interaccion(?:es)? (?:clinicamente )?(?:relevantes?|significativas?|importantes?|graves?|medicamentosas? relevantes?)|riesgo de interaccion(?:es)?|interaccion (?:entre|con)\b[^.;]{0,40})\b/, value: 'si'},
    {id: 'interacciones.2', ignoreNegation: true, description: 'Interacción mencionada genéricamente (plan de revisión, no hallazgo)', re: /\binteraccion(?:es)?\b/, reviewOnly: true}],
  reacciones_adversas: [
    {id: 'reacciones_adversas.1', ignoreNegation: true, ignoreTemporal: true, description: 'Reacción/efecto adverso (ventana de 1 año)', re: /\b(?:reaccion(?:es)? advers[ao]s?|efectos? advers[oa]s?|ram|toxicidad|reaccion alergica|intolerancia digestiva|reaccion en el punto de inyeccion|infeccion grave)\b/,
      value: fn((m, doc, o, s) => { if (/\b(?:sin|no (?:ha )?(?:tenido|presentado|referido|refiere)|niega|ningun[oa]?)\b[^.;]{0,30}$/.test(s.slice(0, m.index - doc.sentenceAt(m.index).start))) return undefined; const p = periodOf(doc, m, o, s, 12); return p === 'in' ? ok('si', 'Reacción adversa en el último año') : p === 'out' ? rev('Reacción adversa fuera del último año: no puntúa; confirmar que no hubo otras', 'no') : rev('Reacción adversa sin fecha: el modelo evalúa el último año', 'si'); })},
    {id: 'reacciones_adversas.2', ignoreNegation: true, ignoreTemporal: true, description: 'Sin reacciones adversas', re: /\b(?:sin (?:reacciones|efectos) advers[oa]s?|no (?:ha )?(?:presentado|tenido|referido|refiere) (?:reacciones|efectos) advers[oa]s?|ninguna reaccion adversa|buena tolerancia|bien tolerad[oa]|niega (?:reacciones|efectos) advers[oa]s?)\b/, value: fn((m, doc, o, s) => /(ultimo ano|ultimos (?:12|doce) meses|este ano|(?:12|doce) meses)/.test(s) ? ok('no', 'Sin reacciones adversas en el último año') : rev('Sin reacciones adversas: periodo no especificado (el modelo evalúa el último año)', 'no'))}],
  falta_adherencia: [
    {id: 'falta_adherencia.1', description: 'Falta de adherencia', whenNegated: 'no', re: /\b(?:falta de adherencia|(?:mala|baja|escasa|irregular|deficiente|suboptima|pobre) adherencia|adherencia (?:suboptima|insuficiente|baja|mala|deficiente)|no adherente|incumplimiento(?: terapeutico)?|olvid(?:a|o|os) (?:de )?(?:alguna |varias |frecuentes )?(?:dosis|tomas|inyecciones)|dej(?:o|ado) (?:de tomar )?la medicacion|abandono(?: del| de su)? (?:tratamiento|medicacion)|no toma (?:la medicacion|el tratamiento) segun lo pautado)\b/, value: 'si'},
    {id: 'falta_adherencia.2', description: 'Buena adherencia documentada', whenNegated: 'review', re: /\b(?:(?:buena|correcta|adecuada|optima) adherencia|adherencia (?:buena|correcta|adecuada|optima)|adherente)\b/, value: 'no'}],
  medicamento_reciente: [
    {id: 'medicamento_reciente.1', description: 'Medicamento de comercialización reciente (explícito)', whenNegated: 'no', re: /\b(?:comercializad[oa] hace menos de (?:1|un) ano|medicamento (?:de comercializacion )?reciente|nueva comercializacion|recien comercializado|recien aprobado)\b/, value: 'si'}],
  comorbilidades_cv_diabetes: [
    {id: 'comorbilidades_cv_diabetes.1', ignoreNegation: true, description: 'Niega comorbilidad cardiovascular, metabólica y diabetes', re: /\b(?:sin (?:otras )?comorbilidades (?:cardiovasculares|metabolicas)(?: ni diabetes)?|sin diabetes ni (?:hipertension|enfermedad cardiovascular|dislipemia)(?: ni (?:dislipemia|enfermedad cardiovascular))?|sin factores de riesgo cardiovascular)\b/, value: rev('Ausencia declarada: confirmar que cubre diabetes, hipertensión, dislipemia, síndrome metabólico y enfermedad cardiovascular', 'ninguna')}],
  discapacidad_funcional: [
    {id: 'discapacidad_funcional.1', description: 'Discapacidad o limitación funcional', whenNegated: 'no', re: /\b(?:discapacidad(?: funcional)?|limitacion funcional|capacidad funcional (?:disminuida|reducida|limitada)|incapacidad funcional|impotencia funcional)\b/, value: 'si'},
    {id: 'discapacidad_funcional.2', ignoreNegation: true, description: 'Escala funcional con puntuación: el modelo no da el corte', re: /\b(haq(?:-di)?|basfi)\b[^.;\d]{0,12}(\d(?:[.,]\d{1,2})?)\b/, value: m => rev(`${m[1].toUpperCase()} ${m[2]}: el modelo no define el corte de «disminución de la capacidad funcional» ${PEND_DOC}`)}],
  dolor_presente: [
    {id: 'dolor_presente.1', ignoreNegation: true, description: 'EVA numérica (corte del modelo: ≥7)', re: /\b(?:eva|escala visual analogica|dolor)\b[^.;\d]{0,18}(\d{1,2}(?:[.,]\d)?)\s*(?:\/\s*10|puntos)?(?![\d.]*\s*(?:mg|ml|%|dias|semanas|meses|anos))/, requires: /\beva\b|escala visual analogica|\/\s*10/, value: m => { const n = Number(m[1].replace(',', '.')); if (!Number.isFinite(n) || n < 0 || n > 10) return rev('EVA fuera de rango 0-10'); return ok(n >= 7 ? 'si' : 'no', `EVA ${m[1]} (corte del modelo: ≥7)`); }},
    {id: 'dolor_presente.2', description: 'Dolor intenso descrito', whenNegated: 'no', re: /\b(?:dolor (?:intenso|severo|muy intenso|insoportable|importante|incapacitante))\b/, value: 'si'},
    {id: 'dolor_presente.3', ignoreNegation: true, description: 'Sin dolor', re: /\b(?:sin dolor|no refiere dolor|asintomatic[oa] (?:desde el punto de vista )?(?:articular|osteoarticular)|niega dolor)\b/, value: 'no'}],
  complicaciones_intestinales: [
    {id: 'complicaciones_intestinales.1', description: 'Complicación intestinal (obstrucción, estenosis, fístula, absceso)', whenNegated: 'review', re: /\b(?:fistulas?(?: perianales?| enterocutaneas?| enteroentericas?| rectovaginales?)?|estenosis (?:intestinal|ileal|colonica|cecal|anastomotica|inflamatoria|fibrotica)|obstruccion intestinal|suboclusion(?: intestinal)?|absceso (?:perianal|abdominal|intraabdominal|intestinal))\b/, value: 'si'},
    {id: 'complicaciones_intestinales.2', ignoreNegation: true, description: 'Término sin localización intestinal: puede no estar relacionado con la EI', re: /\b(?:estenosis|obstruccion|absceso(?:s)?)\b/, reviewOnly: true},
    {id: 'complicaciones_intestinales.3', ignoreNegation: true, description: 'Sin complicaciones', re: /\b(?:sin complicaciones (?:intestinales|perianales|fistulizantes|estenosantes|penetrantes)|sin fistulas ni estenosis|fenotipo inflamatorio puro|no (?:presenta|refiere) complicaciones (?:intestinales|perianales))\b/, value: 'no'}],
  problemas_nutricionales: [
    {id: 'problemas_nutricionales.1', description: 'Malabsorción o déficit nutricional relevante', whenNegated: 'no', re: /\b(?:malabsorcion|desnutricion|deficit nutricional|malnutricion|sindrome de intestino corto|hipoalbuminemia)\b/, value: 'si'},
    {id: 'problemas_nutricionales.2', ignoreNegation: true, description: 'Déficit de micronutriente: el modelo exige «relevante»', re: /\b(?:deficit de (?:hierro|vitamina \w+|b12|folato|calcio|zinc)|anemia ferropenica|ferropenia|carencia de (?:hierro|vitamina \w+))\b/, reviewOnly: true}],
  edad: [
    {id: 'edad.1', re: AGE_RE, ignoreNegation: true, description: 'Edad explícita (el grupo de edad se deriva en el motor)', value: m => { const n = ageOf(m); if (n === null || n > 120) return rev('Edad fuera de rango plausible'); return ok(String(n), `Edad ${n} años`); }}],
  tipoEI: [
    {id: 'tipoEI.1', whenNegated: 'review', description: 'Enfermedad dermatológica', re: /\b(?:psoriasis|dermatitis atopica|hidradenitis(?: supurativa)?|vitiligo|alopecia areata|urticaria cronica)\b/, value: 'dermatologica'},
    {id: 'tipoEI.2', whenNegated: 'review', description: 'Enfermedad músculo-esquelética', re: /\b(?:artritis (?:reumatoide|psoriasica|idiopatica juvenil|idiopatica|inflamatoria|gotosa)|espondiloartritis|espondilitis anquilosante|espondiloartropatia|lupus|artritis)\b/, value: 'musculo-esqueletica'},
    {id: 'tipoEI.3', whenNegated: 'review', description: 'Enfermedad gastrointestinal', re: /\b(?:enfermedad de crohn|crohn|colitis ulcerosa|enfermedad inflamatoria intestinal|eii|proctitis ulcerosa)\b/, value: 'gastro-intestinal'}]
};

const MANUAL = new Set(['calidad_vida_baja', 'medicamento_alto_riesgo', 'interacciones', 'situacion_laboral_dificil', 'sin_soporte_social', 'barreras_comunicacion']);
const DERIVABLE = new Set(['comorbilidades_2mas', 'multidisciplinariedad', 'polimedicacion', 'comorbilidades_cv_diabetes', 'peso_obesidad', 'hospitalizaciones_urgencias', 'modificacion_regimen', 'reacciones_adversas', 'actividad_enfermedad', 'dolor_presente']);
const IV = {
  sexo_mujer: ['other', 'Confirme el sexo registrado.', 'Variable demográfica.'],
  peso_obesidad: ['clinical', 'Indique peso y talla o IMC.', 'Corte del modelo: IMC ≥30.'],
  embarazada: ['clinical', '¿Está embarazada actualmente?', 'Fija prioridad 1 automática.'],
  deseo_embarazo: ['clinical', '¿Desea quedarse embarazada próximamente?', 'Fija prioridad 1 automática.'],
  alcoholismo_drogas: ['mentalHealth', '¿Consume alcohol u otras sustancias de forma de riesgo o con dependencia?', 'Solo el consumo de riesgo/abuso/dependencia.'],
  tabaquismo: ['lifestyle', '¿Fuma actualmente?', 'Fumador activo.'],
  barreras_comunicacion: ['healthLiteracy', '¿Hay barreras idiomáticas, culturales o cognitivas para la comunicación?', 'Sin instrumento nombrado en el modelo [PENDIENTE].'],
  sin_soporte_social: ['socialSupport', '¿Cuenta con apoyo familiar o social?', 'Vive solo sin apoyo o carece de soporte.'],
  situacion_laboral_dificil: ['socialSupport', '¿Su trabajo dificulta el tratamiento o las visitas?', 'Incompatibilidad laboral explícita.'],
  calidad_vida_baja: ['wellbeing', 'Valore la calidad de vida (DLQI, SIBDQ, AIMS u otra) [PENDIENTE: cortes de «alterada»].', 'El modelo no da cortes.'],
  problemas_psicologicos: ['mentalHealth', '¿Tiene ansiedad, depresión u otro problema psiquiátrico?', 'Diagnóstico, tratamiento o mención clínica explícita.'],
  deterioro_cognitivo_funcional: ['function', '¿Hay deterioro cognitivo o dependencia funcional? (Pfeiffer, Katz)', 'El modelo no da cortes de las escalas [PENDIENTE].'],
  comorbilidades_2mas: ['clinical', '¿Cuántas enfermedades crónicas complejas tiene además de la EI (≥2)?', 'El modelo no define «complejas» [PENDIENTE].'],
  insuficiencia_renal_hepatica: ['clinical', '¿Tiene insuficiencia renal o hepática diagnosticada?', 'Diagnóstico explícito.'],
  multidisciplinariedad: ['clinical', '¿Lo siguen ≥2 especialistas por afectación de distintos órganos?', 'Especialidades implicadas en el seguimiento.'],
  hospitalizaciones_urgencias: ['clinical', '¿Ha tenido algún ingreso o visita a urgencias en los últimos 2 meses?', 'Ventana del modelo: 2 meses.'],
  actividad_enfermedad: ['clinical', '¿Cuál es la actividad actual de la enfermedad (índice o valoración clínica)?', 'El modelo no da cortes de los índices [PENDIENTE].'],
  naive_terapia: ['clinical', '¿Es la primera vez que recibe terapia de dispensación hospitalaria para la EI?', 'Naïve.'],
  polimedicacion: ['clinical', '¿Cuántos medicamentos toma simultáneamente (≥6)?', 'Recuento de medicamentos.'],
  modificacion_regimen: ['clinical', '¿Se ha modificado el tratamiento en los últimos 6 meses?', 'Ventana del modelo: 6 meses.'],
  medicamento_alto_riesgo: ['clinical', 'Revise si algún medicamento figura en la lista ISMP de alto riesgo [PENDIENTE: lista no incorporada].', 'Lista ISMP vigente.'],
  interacciones: ['clinical', 'Revise las interacciones clínicamente relevantes.', 'Sin criterio operativo en el modelo [PENDIENTE].'],
  reacciones_adversas: ['clinical', '¿Ha presentado alguna reacción adversa en el último año?', 'Ventana del modelo: 1 año.'],
  falta_adherencia: ['adherence', 'Valore la adherencia con el método de su servicio [PENDIENTE: el modelo no nombra instrumento].', 'Dosis olvidadas, incumplimiento o medida objetiva.'],
  medicamento_reciente: ['clinical', '¿Alguno de sus medicamentos se comercializó hace menos de 1 año?', 'Solo consta si el texto lo indica.'],
  comorbilidades_cv_diabetes: ['clinical', '¿Cuántas comorbilidades cardiovasculares, metabólicas o diabetes tiene?', 'Aplica a EI dermatológica.'],
  discapacidad_funcional: ['function', '¿Hay disminución de la capacidad funcional atribuible a la EI?', 'Aplica a EI músculo-esquelética.'],
  dolor_presente: ['clinical', 'Indique el dolor (EVA 0-10).', 'Corte del modelo: EVA ≥7. Aplica a EI músculo-esquelética.'],
  complicaciones_intestinales: ['clinical', '¿Hay obstrucción, estenosis, fístulas o abscesos relacionados con la EI?', 'Aplica a EI gastrointestinal.'],
  problemas_nutricionales: ['clinical', '¿Hay malabsorción o déficit nutricional relevante?', 'Aplica a EI gastrointestinal.'],
  edad: ['other', 'Confirme la edad actual.', 'El grupo de edad (≤12, 13-17, 18-69, ≥70) se deriva en el motor.'],
  tipoEI: ['clinical', 'Confirme el tipo de EI (dermatológica, músculo-esquelética o gastrointestinal).', 'Determina las variables específicas que puntúan.']
};

export const variables = [...FIELD_DEFINITIONS.map(f => ({id: f.id, label: f.label, dimension: f.block, kind: 'select'})), {id: 'edad', label: 'Edad', dimension: 'contexto', kind: 'number'}, {id: 'tipoEI', label: 'Tipo de EI', dimension: 'contexto', kind: 'select'}]
  .map(v => ({...v, resolution: MANUAL.has(v.id) ? 'manual' : DERIVABLE.has(v.id) ? 'derivable' : 'extractable', interview: {category: IV[v.id][0], question: IV[v.id][1], why: IV[v.id][2]},
    windowMonths: {hospitalizaciones_urgencias: 2, modificacion_regimen: 6, reacciones_adversas: 12}[v.id], rules: RULES[v.id] || []}));

// ---- ≥2 comorbilidades crónicas (derivado) ----------------------------------------------------------------------------------
function comorbProposals(doc, api, opts) {
  const seen = new Map();
  for (const m of doc.t.matchAll(new RegExp(COMORB.source, 'g'))) {
    const c = coreContextOf(doc, m.index, m.index + m[0].length, {referenceDate: opts.referenceDate});
    if (c.family || c.negated || c.uncertain || c.noInfo || c.resolved) continue;
    if (/riesgo cardiovascular|factor(?:es)? de riesgo/.test(sentenceText(doc, m.index))) continue;
    seen.set(NORM_C(m[0]), m);
  }
  const list = [...seen.entries()]; if (!list.length) return [];
  const ev = evidenceOf(doc, list[0][1].index, list[0][1].index + list[0][1][0].length, null), sup = list.map(x => ({text: x[0], rule: 'comorbilidad afirmada'}));
  if (list.length >= 2) return [api.derived('comorbilidades_2mas', {rule: 'comorbilidades_2mas.recuento', value: 'si', evidence: ev, supporting: sup, reason: `${list.length} comorbilidades crónicas distintas afirmadas: ${list.map(x => x[0]).join(', ')} (derivado; el modelo no define «complejas» ${PEND_DOC}).`})];
  return [api.derived('comorbilidades_2mas', {rule: 'comorbilidades_2mas.una', value: 'no', review: true, evidence: ev, supporting: sup, reason: `Una sola comorbilidad documentada (${list[0][0]}): otras no mencionadas no se pueden descartar.`})];
}

// ---- Comorbilidades cardiovasculares / metabólicas / diabetes: nº de condiciones afirmadas ---------------------------
const CVD = /\b(?:diabetes(?: mellitus)?(?: tipo (?:1|2|i|ii))?|dm ?2|dm ?1|hipertension(?: arterial)?|hta|dislipemia|dislipidemia|hipercolesterolemia|sindrome metabolico|cardiopatia(?: isquemica)?|infarto|ictus|insuficiencia cardiaca|enfermedad cardiovascular|obesidad)\b/g;
function cvDiabetesProposals(doc, api, opts) {
  const seen = new Map();
  for (const m of doc.t.matchAll(CVD)) {
    const c = coreContextOf(doc, m.index, m.index + m[0].length, {referenceDate: opts.referenceDate});
    if (c.family || c.negated || c.uncertain || c.noInfo || c.resolved) continue;
    if (/riesgo cardiovascular|factor(?:es)? de riesgo/.test(sentenceText(doc, m.index))) continue;
    seen.set(NORM_C(m[0]), m);
  }
  const list = [...seen.entries()]; if (!list.length) return [];
  const ev = evidenceOf(doc, list[0][1].index, list[0][1].index + list[0][1][0].length, null), sup = list.map(x => ({text: x[0], rule: 'condición afirmada'}));
  return [api.derived('comorbilidades_cv_diabetes', {rule: 'comorbilidades_cv_diabetes.recuento', value: list.length >= 2 ? 'mas-una' : 'una', review: list.length < 2, evidence: ev, supporting: sup,
    reason: list.length >= 2 ? `${list.length} condiciones distintas afirmadas (${list.map(x => x[0]).join(', ')}); el modelo no precisa si cuenta cada condición o cada grupo [PENDIENTE] (derivado).` : `Una condición documentada (${list[0][0]}): es el mínimo; otras no mencionadas no se pueden descartar.`})];
}

// ---- ≥2 especialidades en el seguimiento (derivado) ----------------------------------------------------------------------
function specialtyProposals(doc, api, opts) {
  const seen = new Map();
  for (const m of doc.t.matchAll(new RegExp('\\b(' + Object.keys(SPECIALTIES).join('|') + ')\\b', 'g'))) {
    const s = sentenceText(doc, m.index), c = coreContextOf(doc, m.index, m.index + m[0].length, {referenceDate: opts.referenceDate});
    if (c.family || c.negated || c.uncertain || c.noInfo || c.planned) continue;
    if (!/\b(?:seguimiento|seguid[oa]|controlad[oa]|valorad[oa]|revisad[oa]|atendid[oa]|tratad[oa]|acude|consulta|derivad[oa]|remitid[oa]|en (?:el )?servicio)\b/.test(s)) continue;
    if (/\b(?:pendiente|solicitar|se solicita|se deriva|derivar|valorar derivacion|interconsulta pendiente)\b/.test(s)) continue;
    seen.set(SPECIALTIES[m[1]], m);
  }
  const list = [...seen.entries()]; if (list.length < 2) return [];
  return [api.derived('multidisciplinariedad', {rule: 'multidisciplinariedad.recuento', value: 'si', derived: false, evidence: evidenceOf(doc, list[0][1].index, list[0][1].index + list[0][1][0].length, null), supporting: list.map(x => ({text: x[0], rule: 'especialidad en el seguimiento'})),
    reason: `${list.length} especialidades en el seguimiento (${list.map(x => x[0]).join(', ')}); criterio del modelo: ≥2 especialidades mencionadas expresamente en el seguimiento.`})];
}

// ---- Varón ⇒ sin embarazo ni deseo gestacional (derivado) ---------------------------------------------------------------
function maleProposals(doc, api) {
  const m = doc.t.match(/\b(?:varon|hombre|sexo masculino|paciente masculino)\b/);
  if (!m || /\bembarazad|gestante|embarazo|deseo gestacional/.test(doc.t)) return [];
  const ev = evidenceOf(doc, m.index, m.index + m[0].length, null);
  return ['embarazada', 'deseo_embarazo'].map(id => api.derived(id, {rule: `${id}.sexo`, value: 'no', review: false, evidence: ev, reason: 'Sexo masculino registrado: sin embarazo ni deseo gestacional (derivado; confirmar si el registro de sexo y el género difieren).'}));
}

const ISMP_SUBSET = /(anticoagul|antivitamina|ACOD|heparina|insulina|opioid|metotrexato|antiarritmico|glucosido)/i;
export const adapter = {
  id: 'cmo-inmunomediadas', name: 'CMO Inmunomediadas', version: ADAPTER_VERSION,
  vocabulary: ['embarazada', 'psoriasis', 'crohn', 'artritis', 'obesidad', 'adherencia', 'ingreso', 'urgencias', 'hospitalizacion', 'polimedicado', 'tabaquismo', 'depresion', 'ansiedad', 'tratamiento', 'colitis', 'espondiloartritis', 'malabsorcion', 'insuficiencia'],
  variables,
  derive({doc, opts}, api) { return [...comorbProposals(doc, api, opts), ...cvDiabetesProposals(doc, api, opts), ...specialtyProposals(doc, api, opts), ...maleProposals(doc, api)]; },
  fromMeds(meds, api) {
    const out = [], ev = e => evidenceOf(api.doc, e.start, e.end, null);
    const active = meds.entries.filter(e => e.status === 'active'), chronic = active.filter(e => e.regimen !== 'prn');
    const keys = new Set(chronic.map(e => (e.principles || []).slice().sort().join('+')));
    if (keys.size >= 6) out.push(api.derived('polimedicacion', {rule: 'polimedicacion.lista', value: 'si', evidence: ev(chronic[0]), reason: `${keys.size} medicamentos crónicos distintos con estado activo (≥6), contados como medicamentos (una asociación = 1) (derivado).`, supporting: chronic.slice(0, 12).map(e => ({text: e.product, rule: 'medicamento crónico'}))}));
    for (const e of active.filter(e => ISMP_SUBSET.test(e.class || ''))) out.push(api.derived('medicamento_alto_riesgo', {rule: 'medicamento_alto_riesgo.clase', value: 'si', review: true, evidence: ev(e), reason: `${e.product} (${e.class}): posible medicamento de alto riesgo ISMP; la lista vigente no está incorporada [PENDIENTE: verificación].`}));
    return out;
  },
  uncertainty: null
};

/** Incertidumbre con el motor ORIGINAL computeStratification(). Dominio de la edad: un valor por grupo de edad. */
export function withCase(computeStratification) {
  const domain = Object.fromEntries(FIELD_DEFINITIONS.map(f => [f.id, f.options.map(o => o.value)]));
  domain.edad = AGE_GROUPS.map(g => String(g.min)); domain.tipoEI = ['dermatologica', 'musculo-esqueletica', 'gastro-intestinal'];
  return {...adapter, uncertainty: {domain, levelOrder: [3, 2, 1],
    evaluate: values => { const {edad, tipoEI, ...rest} = values; const r = computeStratification(rest, tipoEI, edad); return {score: r.total, level: r.level}; }}};
}
