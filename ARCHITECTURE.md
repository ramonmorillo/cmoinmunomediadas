# Arquitectura

Aplicación estática (HTML/CSS/JS, módulos ES nativos, sin build step) apta
para GitHub Pages. Sin frameworks de UI ni dependencias de CDN de terceros.

```
index.html
assets/
  styles.css
  app.js                       orquestación del wizard de 6 pasos, eventos
  modules/
    config.js                  variables clínicas, pesos, bloques, umbrales,
                                definiciones/criterios (fuente de verdad)
    cmo-engine.js               cálculo determinista de puntuación/nivel
      needs-mapper.js             variables confirmadas -> necesidades C/M/O
    interventions-catalog.js    catálogo de intervenciones seleccionables
    data-layer.js                estado central, trazabilidad, autosave, reset
    export-layer.js              informe final, informe de extracción, resúmenes, copiar/imprimir
    ui.js                        renderizado de cada paso del wizard
CLINICAL_MODEL.md
ARCHITECTURE.md
ANALYSIS.md
AI_POLICY.md
PRIVACY.md
README.md
CHANGELOG.md
```

## Principio de separación

`config.js` es la única fuente de verdad clínica (qué variables existen, qué
puntúan, qué reglas especiales hay). Ningún otro módulo contiene un peso o un
umbral hardcodeado — todos leen de `config.js`. Esto permite que el modelo
clínico se actualice en el futuro sin tocar el motor de cálculo, la
extracción asistida ni la interfaz.

`cmo-engine.js` es una función pura: `computeStratification(variables,
tipoEI) -> { total, breakdown, level, pregnancyTrigger, contributingFactors }`.
No conoce la extracción, no conoce el DOM, no conoce almacenamiento. Se puede probar de
forma aislada (y de hecho se prueba con los 6 casos clínicos ficticios del
control de calidad).

## Flujo de 6 pasos (`app.js` + `ui.js`)

1. **Nueva estratificación** — datos del profesional/centro/paciente
   (contextuales, no puntúan) + botón "Nueva estratificación / Reiniciar"
   siempre visible en la cabecera.
2. **Historia clínica / extracción asistida** — panel común del CMO Design System: «Analizar localmente»; tabla de propuestas con evidencia, y aceptar / corregir / rechazar / deshacer por variable (la revisión de las propuestas se hace aquí; el antiguo paso «Revisión de variables» se retiró en diciembre de 2026). Nunca bloquea: se puede continuar de forma manual.
3. **Completar información pendiente** — solo variables sin confirmar
   ("Se han identificado automáticamente X de Y variables. Quedan Z por
   completar"), con opción de revisar también las ya confirmadas.
4. **Resultado de estratificación** — nivel, puntuación, desglose por
   bloque, factores determinantes, regla especial de embarazo si aplica.
5. **Plan de intervenciones** — necesidades C/M/O + catálogo de
   intervenciones seleccionables (recomendadas vs. seleccionadas,
   básica/avanzada/dependiente del centro), personalización, intervención
   manual.
6. **Informe final** — resumen inteligente, informe clínico completo,
   informe de extracción (trazabilidad por origen), exportar/copiar/imprimir,
   "Copiar resumen para historia clínica".

## Estado y trazabilidad (`data-layer.js`)

Estado único en memoria (objeto JS), con un `origin` por variable:
`ai_confirmed | manual | ai_modified | unknown`. El texto narrativo pegado en
el paso 2 **no se persiste** en `localStorage` (solo vive en memoria durante
la sesión, por privacidad — sección 21). El guardado opcional de "casos"
guarda únicamente variables estructuradas + resultado, nunca el texto libre
de la HCE.

El origen de cada variable (`ai_confirmed`, `ai_modified`, `manual`, `unknown`) alimenta el informe de extracción (`buildExtractionReport`). El registro de validación `buildValidationLog` se retiró en diciembre de 2026 (sin consumidores). `[PENDIENTE: revisión del autor]` Un protocolo de validación futuro deberá definir qué se registra.

## Extracción

Exclusivamente local (`assets/extractor/` + panel común). El antiguo `clinical-extraction-service.js` (ruta remota opcional) se retiró en diciembre de 2026; no hay endpoint ni claves de proveedor. `[PENDIENTE: revisión del autor]`

## Catálogo de intervenciones y necesidades

`needs-mapper.js` traduce variables confirmadas a necesidades agrupadas en
Capacidad/Motivación/Oportunidad, cada una con las variables que la
justifican (trazabilidad dato → necesidad).

`interventions-catalog.js` contiene intervenciones basadas en los textos ya
validados del plan SEFH-MAPEX original (ver `ANALYSIS.md`), reorganizadas
como tarjetas seleccionables con: necesidad relacionada, dimensión CMO,
disponibilidad (`basica|avanzada|centro`), niveles para los que está
recomendada. El farmacéutico decide qué ejecuta; el catálogo solo sugiere.

## Modo manual

La estratificación manual (paso 3 en adelante sin haber usado el paso 2) funciona de
forma completa e idéntica. La extracción asistida es una aceleración opcional, nunca un
requisito.
