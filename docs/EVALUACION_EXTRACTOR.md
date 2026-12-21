# Evaluación del CMO Clinical Extractor en CMO-Inmunomediadas (diciembre de 2026)

> **Aviso.** Banco **sintético** redactado por el equipo de desarrollo (36 casos ficticios; ninguna historia real). Mide la mecánica del extractor, **no** su validez clínica. La validación clínica con casos reales desidentificados está **[PENDIENTE: protocolo y revisión por farmacéutico y especialistas implicados]**.

## Alcance y garantías
- Se añade `assets/extractor/adapter.js` (28 variables puntuadas + edad y tipo de EI como contexto, declarativo) sobre el núcleo común DS 0.4.0 (`assets/cmo-ds/`).
- **No se modifican** `config.js` (pesos y automatismos), `cmo-engine.js` (cortes 31/18, prioridad 1 automática por embarazo o deseo gestacional), `needs-mapper.js`, `interventions-catalog.js` ni `heuristic-extraction.js` (extractor anterior, conservado como línea base): siguen fijados por hash (`tests/fixtures/clinical-files.sha256.json`).
- Toda extracción es una **propuesta pendiente de validación profesional**; solo lo verde con evidencia explícita es confirmable en bloque. Derivadas y manuales nunca son verdes.
- Local, sin red ni almacenamiento persistente; la fecha de referencia se pasa como parámetro.
- Solo se aplican los cortes que define el propio modelo (IMC ≥30, EVA ≥7, ≥6 medicamentos, ventanas de 2 meses, 6 meses y 1 año). Índices de actividad, calidad de vida, escalas cognitivas/funcionales y lista ISMP: solo evidencia y revisión.

## Cobertura por variable
| Resolución | Variables |
|---|---|
| Extraíble (verde si es explícito) | sexo, IMC/obesidad, embarazo, deseo gestacional, alcohol/drogas, tabaquismo, problemas psicológicos, deterioro cognitivo/funcional, insuficiencia renal/hepática, ingresos/urgencias (2 meses), naïve, polimedicación (recuento), cambio de régimen (6 meses), reacciones adversas (1 año), adherencia, medicamento reciente, dolor (EVA ≥7), discapacidad funcional, complicaciones intestinales, problemas nutricionales, edad, tipo de EI |
| Derivable (ámbar) | ≥2 comorbilidades, nº de comorbilidades CV/metabólicas/diabetes, polimedicación por lista de medicamentos, ausencia de embarazo en varones. Actividad de la enfermedad: verde solo ante descripción explícita de brote/actividad |
| Manual / entrevista (nunca verde) | calidad de vida, soporte social, barreras de comunicación, situación laboral, medicamento de alto riesgo (ISMP), interacciones |
| Multidisciplinariedad | el criterio del modelo es «≥2 especialidades mencionadas expresamente en el seguimiento»: se propone en verde con evidencia |

## Resultados (`npm run eval:extractor`)
| Conjunto | Versión | Sensibilidad | VPP | F1 | FN | FP | Firmes correctas/esperadas | Firmes indebidas | Valor erróneo | Errores puntuación | Prioridad sobreestimada | ms/caso |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Dev (12) | extractor anterior (heuristic-extraction) | 72,7 % (16/22) | 84,2 % | 78,0 | 6 | 3 | 8/19 | 2 | 0 | 2 | 0 | 0,84 |
| Dev (12) | CMO Clinical Extractor | 100,0 % (22/22) | 100,0 % | 100,0 | 0 | 0 | 16/19 | 0 | 0 | 0 | 0 | 5,67 |
| Eval (24) | extractor anterior (heuristic-extraction) | 73,2 % (71/97) | 97,3 % | 83,5 | 26 | 2 | 28/78 | 13 | 1 | 14 | 1 | 0,12 |
| Eval (24) | CMO Clinical Extractor | 96,9 % (94/97) | 100,0 % | 98,4 | 3 | 0 | 65/78 | 0 | 0 | 0 | 0 | 1,23 |
| Total (36) | extractor anterior (heuristic-extraction) | 73,1 % (87/119) | 94,6 % | 82,5 | 32 | 5 | 36/97 | 15 | 1 | 16 | 1 | 0,10 |
| Total (36) | CMO Clinical Extractor | 97,5 % (116/119) | 100,0 % | 98,7 | 3 | 0 | 81/97 | 0 | 0 | 0 | 0 | 0,95 |

Definiciones: la referencia codifica cada variable como valor de opción, `review` (dudoso, derivado, manual, solo familiar, escala sin corte en el modelo) o sin información. «Firme» = verde con valor; ámbar/rojo = revisión; gris = sin información. Para el extractor anterior, `uncertain`/`contradictory` o sin valor = revisión; `found` = firme. Los ms/caso incluyen la compilación inicial de expresiones y no miden rendimiento. El motor de puntuación es siempre `computeStratification` original; la edad se pasa como contexto.

## Lectura crítica (interpretación, no dato)
1. **Lo robusto:** 0 propuestas firmes indebidas, 0 errores de valor/puntuación y 0 sobreestimación de prioridad en este banco, frente a 15 firmes indebidas, 16 errores de puntuación y 1 sobreestimación del extractor anterior (p. ej. «no fumador» leído como tabaquismo, consumo de alcohol sin criterio de riesgo, ≥2 comorbilidades por menciones negadas, «urgencias» sin ventana temporal, cualquier «brote»).
2. **Sesgo de la referencia:** la escribió el mismo equipo que el adaptador; el conjunto de evaluación no es ciego. Sensibilidad 97,5 % / VPP 100 % no debe leerse como rendimiento esperado en práctica real.
3. **Correcciones posteriores a la primera ejecución (transparencia):**
   - Adaptador: tras ejecutar el banco, «No presenta malabsorción ni desnutrición» generaba una propuesta de peso (caso E07, conjunto de evaluación; FP). Se retiró «desnutrición» de la regla de peso en revisión. Por ello el conjunto *eval* no es estrictamente ciego.
   - Antes de ejecutar el banco, durante el desarrollo: se añadió la regla de recuento de medicamentos, el verbo «seguida» y la plural «ingresos» tras las pruebas de humo; se hizo que la regla de «brote» sin precisar no compita con las explícitas.
4. **Límite de idioma:** el caso E12 (inglés) no se detecta salvo el tipo de EI (3 FN). El léxico del núcleo es español; no se propone nada en otros idiomas.
5. **Coste de la prudencia:** 81/97 variables con valor firme esperado se proponen en verde; el resto queda en ámbar y requiere confirmación (p. ej. sexo masculino ⇒ sin embarazo/deseo gestacional, derivado, siempre ámbar aunque la referencia lo codifique firme).

## Supuestos a validar clínicamente
- **Embarazo y deseo gestacional** (fijan prioridad 1): solo firmes con mención actual explícita (semanas, trimestre…) o «desea quedarse embarazada próximamente»; antecedentes y plazos lejanos quedan en revisión.
- **≥2 comorbilidades:** el modelo no define «enfermedades crónicas complejas» **[PENDIENTE: lista de comorbilidades]**; se cuentan comorbilidades comunes distintas afirmadas, siempre ámbar.
- **Comorbilidad CV/diabetes** (`ninguna`/`una`/`mas-una`): el modelo no precisa si cuenta cada condición o cada grupo **[PENDIENTE]**; siempre ámbar.
- **Actividad de la enfermedad:** los índices (DAS28, PASI, CDAI, Mayo…) no tienen cortes en el modelo **[PENDIENTE]**; solo se propone en firme ante «actividad moderada/alta», «en brote» o «enfermedad activa/no controlada» explícitos.
- **Ingresos/urgencias:** ventana de 2 meses; sin fecha ⇒ revisión; «sin ingresos» solo es firme si el periodo cubre ≥2 meses.
- **Calidad de vida, soporte social, barreras, situación laboral, ISMP e interacciones:** sin criterio operativo en el modelo ⇒ nunca verdes **[PENDIENTE: instrumento/criterio y lista ISMP vigente]**.
- Diccionario de fármacos: **[PENDIENTE: revisión por farmacéutico de hospital]**.

## Limitaciones
- Sin integración aún en la interfaz: el panel «Extracción asistida de información clínica» queda **[PENDIENTE]**.
- El extractor anterior devuelve un campo `confidence` numérico (0,35–0,65) sin base empírica; no se modifica (fijado por hash) y no debe mostrarse como probabilidad. El adaptador nuevo no emite porcentajes.
- `clinical-extraction-service.js` conserva una ruta opcional `extractionEndpointUrl` (vacía por defecto) que enviaría texto a un servicio remoto: no se ha tocado; **[PENDIENTE: decisión del responsable sobre mantenerla]**.
- Texto libre en español; no se evalúan tablas pegadas ni OCR.
- Pruebas: `npm test` (46/46: 29 previas + 17 nuevas). Sin validación clínica externa.

## Reproducir
```bash
npm test
npm run eval:extractor      # añadir -v para ver los errores por caso
node scripts/make-snapshot.mjs   # solo si cambia el banco de referencia
```

## Interfaz: panel «Extracción asistida de información clínica»
Integrado con el componente común del DS (`src/cmo-ds/cmo-extractor-panel.js` + `.css`, clases `.cmo-xp*`, sin `!important`) sobre el adaptador de esta herramienta. Se integra en el paso 2; las decisiones se escriben con `confirmVariable` (origen `ai_confirmed`/`ai_modified` según confirmar o corregir; el motor `computeStratification` no cambia). El panel solo ofrece las variables que puntúan para el tipo de EI elegido en el paso 1 (edad y tipo se toman del paso 1) y se vuelve a montar si cambia el tipo. El paso 3 (revisión por estados de IA) deja de ser necesario con este flujo y el botón «Volver» del paso 4 apunta ahora al paso 2; el servicio opcional de extracción remota (`clinical-extraction-service.js`) ya no se invoca desde la interfaz y queda sin tocar. **[PENDIENTE]** decidir si se retira el paso 3 y ese servicio.
- Confirmar / corregir / rechazar / deshacer / limpiar; icono + texto de estado (✔ ⚠ ✖ ○, sin porcentajes); evidencia con la expresión localizada; «Pregunta sugerida» por variable no firme; entrevista farmacéutica sugerida (reglas locales); análisis de incertidumbre con el algoritmo ORIGINAL (si no es fiable, lo dice).
- Nunca sobrescribe un dato manual sin confirmación explícita; la confirmación en bloque solo incorpora propuestas explícitas ya revisadas; manuales y derivadas nunca son confirmables en bloque.
- El texto pegado se borra al analizar y no se guarda; el contenido dinámico se escapa. **[PENDIENTE]** evaluación de usabilidad con farmacéuticos.

## Servicio remoto de extracción (auditoría de diciembre de 2026)
- Hallazgo (objetivo): `assets/modules/clinical-extraction-service.js` ya no es importado por ninguna pieza de la aplicación desde la integración del panel común; el `extractionEndpointUrl` está vacío por defecto. La ruta remota es, por tanto, **código heredado inalcanzable** desde la interfaz actual.
- Prueba de regresión añadida (`tests/privacidad-red.test.js`): ninguna pieza importa el servicio, el código propio no usa fetch/XHR/sendBeacon/WebSocket/EventSource y el endpoint está vacío en `index.html`.
- No se ha modificado ni eliminado el módulo ni la documentación de privacidad/política de IA del repositorio: retirarlo o rehabilitarlo es una decisión de política. `[PENDIENTE: decisión del responsable]`
