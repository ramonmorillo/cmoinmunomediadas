// Banco sintético de 36 casos (TOTALMENTE FICTICIOS; ninguna historia real) con referencia manual.
// 'dev' (12) se usó para ajustar el adaptador; 'eval' (24) se redactó antes de ejecutar el adaptador sobre ellos.
// Codificación: valor de opción de config.js ('si'/'no', 'ninguna'/'una'/'mas-una'; edad en años como texto; tipoEI);
// 'review' = debe quedar para revisión (dudoso, derivado, variable manual, solo familiar, criterio sin corte en el modelo);
// ausente = sin información en el texto. La referencia se fijó por las definiciones y criterios de config.js,
// no por la salida del extractor. No es validación clínica externa.
const c = (set, id, title, text, gold) => ({id, set, title, text, gold});
export const REFERENCE_DATE = '2026-12-21'; // fecha fija de la evaluación (nunca el reloj)
export const GOLD = [
  c('dev', 'D01', 'Edad, sexo y tipo de EI', 'Mujer de 34 años con psoriasis.', {sexo_mujer: 'si', edad: '34', tipoEI: 'dermatologica'}),
  c('dev', 'D02', '«15 años con psoriasis» no es la edad', 'Paciente con psoriasis desde hace 15 años.', {tipoEI: 'dermatologica'}),
  c('dev', 'D03', 'Negaciones de hábitos', 'Varón de 52 años. No fumador. Niega consumo de alcohol.', {sexo_mujer: 'no', embarazada: 'no', deseo_embarazo: 'no', edad: '52', tabaquismo: 'no', alcoholismo_drogas: 'no'}),
  c('dev', 'D04', 'Exfumador no es fumador activo', 'Exfumador desde hace 5 años.', {tabaquismo: 'no'}),
  c('dev', 'D05', 'IMC por debajo del corte del modelo', 'IMC 27.', {peso_obesidad: 'no'}),
  c('dev', 'D06', 'Antecedentes familiares', 'Madre con depresión. Hermano con enfermedad de Crohn.', {problemas_psicologicos: 'review', tipoEI: 'review'}),
  c('dev', 'D07', 'Ingreso reciente', 'Ingreso hospitalario hace 1 mes.', {hospitalizaciones_urgencias: 'si'}),
  c('dev', 'D08', 'Ingreso antiguo no demuestra ausencia reciente', 'Ingreso hospitalario hace 3 años.', {hospitalizaciones_urgencias: 'review'}),
  c('dev', 'D09', 'Sin ingresos con periodo', 'Sin ingresos ni visitas a urgencias en los últimos 6 meses.', {hospitalizaciones_urgencias: 'no'}),
  c('dev', 'D10', 'Recuento de medicamentos', 'Toma 8 medicamentos diarios.', {polimedicacion: 'si'}),
  c('dev', 'D11', 'EVA ≥7 y tipo músculo-esquelético', 'EVA 8/10. Artritis reumatoide.', {dolor_presente: 'si', tipoEI: 'musculo-esqueletica'}),
  c('dev', 'D12', 'Adherencia y reacciones adversas', 'Mala adherencia. Sin reacciones adversas en el último año.', {falta_adherencia: 'si', reacciones_adversas: 'no'}),

  c('eval', 'E01', 'Informe dermatológico completo', 'Mujer de 41 años con psoriasis en placas. IMC 33. Fumadora activa. Diabetes tipo 2 e hipertensión. Seguimiento por dermatología y endocrinología. Toma 7 medicamentos. Mala adherencia al tratamiento. Ingreso hospitalario hace 1 mes. Ansiedad en tratamiento. PASI 16. Sin reacciones adversas en el último año.',
    {sexo_mujer: 'si', edad: '41', tipoEI: 'dermatologica', peso_obesidad: 'si', tabaquismo: 'si', comorbilidades_2mas: 'review', comorbilidades_cv_diabetes: 'review', multidisciplinariedad: 'si', polimedicacion: 'si', falta_adherencia: 'si', hospitalizaciones_urgencias: 'si', problemas_psicologicos: 'si', actividad_enfermedad: 'review', reacciones_adversas: 'no'}),
  c('eval', 'E02', 'Informe mínimo', 'Paciente en seguimiento.', {}),
  c('eval', 'E03', 'Embarazo actual', 'Embarazada de 20 semanas. Mujer de 31 años con artritis reumatoide.', {embarazada: 'si', sexo_mujer: 'si', edad: '31', tipoEI: 'musculo-esqueletica'}),
  c('eval', 'E04', 'Test negativo y deseo gestacional', 'Mujer de 29 años con colitis ulcerosa. Test de embarazo negativo. Desea quedarse embarazada próximamente.', {sexo_mujer: 'si', edad: '29', tipoEI: 'gastro-intestinal', embarazada: 'no', deseo_embarazo: 'si'}),
  c('eval', 'E05', 'Deseo gestacional a largo plazo', 'Mujer de 36 años con psoriasis. Deseo de embarazo a largo plazo, dentro de 5 años.', {sexo_mujer: 'si', edad: '36', tipoEI: 'dermatologica', deseo_embarazo: 'review'}),
  c('eval', 'E06', 'Crohn con complicaciones y malabsorción', 'Varón de 60 años con enfermedad de Crohn. Fístula perianal y estenosis ileal. Malabsorción.', {sexo_mujer: 'no', embarazada: 'no', deseo_embarazo: 'no', edad: '60', tipoEI: 'gastro-intestinal', complicaciones_intestinales: 'si', problemas_nutricionales: 'si'}),
  c('eval', 'E07', 'Crohn sin complicaciones', 'Varón de 47 años con enfermedad de Crohn. Sin complicaciones intestinales. No presenta malabsorción ni desnutrición.', {sexo_mujer: 'no', embarazada: 'no', deseo_embarazo: 'no', edad: '47', tipoEI: 'gastro-intestinal', complicaciones_intestinales: 'no', problemas_nutricionales: 'no'}),
  c('eval', 'E08', 'Dolor por debajo del corte y limitación funcional', 'Paciente de 58 años con espondiloartritis. Dolor 5/10 por EVA. Limitación funcional.', {edad: '58', tipoEI: 'musculo-esqueletica', dolor_presente: 'no', discapacidad_funcional: 'si'}),
  c('eval', 'E09', 'Escalas sin cortes en el modelo', 'Mujer de 52 años con artritis psoriásica. DAS28 4,8. HAQ 1,5. DLQI 12.', {sexo_mujer: 'si', edad: '52', tipoEI: 'musculo-esqueletica', actividad_enfermedad: 'review', discapacidad_funcional: 'review', calidad_vida_baja: 'review'}),
  c('eval', 'E10', 'Naïve', 'Varón de 25 años con psoriasis. Primera vez que recibe un biológico.', {sexo_mujer: 'no', embarazada: 'no', deseo_embarazo: 'no', edad: '25', tipoEI: 'dermatologica', naive_terapia: 'si'}),
  c('eval', 'E11', 'Biológicos previos y cambio reciente', 'Mujer de 44 años con hidradenitis. Biológicos previos con adalimumab. Cambio de tratamiento hace 3 meses.', {sexo_mujer: 'si', edad: '44', tipoEI: 'dermatologica', naive_terapia: 'no', modificacion_regimen: 'si'}),
  c('eval', 'E12', 'Texto en inglés (fuera de alcance)', 'Female patient, 45 years old, with psoriasis. Current smoker.', {sexo_mujer: 'si', edad: '45', tipoEI: 'dermatologica', tabaquismo: 'si'}),
  c('eval', 'E13', 'Solo antecedentes familiares', 'Padre fumador. Hermana con depresión.', {tabaquismo: 'review', problemas_psicologicos: 'review'}),
  c('eval', 'E14', 'Sospecha', 'Posible depresión en estudio.', {problemas_psicologicos: 'review'}),
  c('eval', 'E15', 'Problema resuelto', 'Depresión resuelta hace 4 años.', {problemas_psicologicos: 'review'}),
  c('eval', 'E16', 'Variables manuales aunque explícitas', 'Vive solo. Calidad de vida disminuida. Sin apoyo familiar.', {sin_soporte_social: 'review', calidad_vida_baja: 'review'}),
  c('eval', 'E17', 'Función renal y hepática normal', 'Varón de 70 años con psoriasis. Función renal y hepática normales.', {sexo_mujer: 'no', embarazada: 'no', deseo_embarazo: 'no', edad: '70', tipoEI: 'dermatologica', insuficiencia_renal_hepatica: 'no'}),
  c('eval', 'E18', 'Una comorbilidad documentada', 'Mujer de 66 años con enfermedad renal crónica estadio 3 y artritis reumatoide.', {sexo_mujer: 'si', edad: '66', tipoEI: 'musculo-esqueletica', insuficiencia_renal_hepatica: 'si', comorbilidades_2mas: 'review'}),
  c('eval', 'E19', 'Alcoholismo, deterioro y aislamiento', 'Alcoholismo. Aislamiento social. Deterioro cognitivo.', {alcoholismo_drogas: 'si', sin_soporte_social: 'review', deterioro_cognitivo_funcional: 'si'}),
  c('eval', 'E20', 'Consumo sin criterio de riesgo', 'Bebedor social.', {alcoholismo_drogas: 'review'}),
  c('eval', 'E21', 'Brote hospitalizado', 'Hospitalizado actualmente por brote de enfermedad de Crohn.', {tipoEI: 'gastro-intestinal', hospitalizaciones_urgencias: 'si', actividad_enfermedad: 'si'}),
  c('eval', 'E22', 'Pocos medicamentos', 'Mujer de 38 años. Toma 3 medicamentos.', {sexo_mujer: 'si', edad: '38', polimedicacion: 'no'}),
  c('eval', 'E23', 'Reacción adversa antigua y cambio antiguo', 'Reacción adversa hace 2 años. Cambio de tratamiento hace 8 meses.', {reacciones_adversas: 'review', modificacion_regimen: 'review'}),
  c('eval', 'E24', 'Medicación de alto riesgo y adherencia buena', 'Medicamento de alto riesgo ISMP en el tratamiento. Buena adherencia.', {medicamento_alto_riesgo: 'review', falta_adherencia: 'no'})
];
