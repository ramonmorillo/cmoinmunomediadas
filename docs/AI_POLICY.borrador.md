# BORRADOR de revisión de `AI_POLICY.md` — Inmunomediadas

> **Estado:** borrador técnico para validación del autor (Dr. Ramón Morillo Verdugo). **No sustituye** al `AI_POLICY.md` vigente. `[PENDIENTE: revisión y aprobación del autor]`
> Fecha del borrador: diciembre de 2026. Las afirmaciones del texto propuesto se han contrastado con el código de la rama `claude/clinical-extractor-pilot`; lo que no se pudo contrastar figura en la sección 3.

## 1. Qué está desactualizado en la política vigente (datos objetivos)

| Apartado vigente | Situación actual en el código |
|---|---|
| Título y marco: «la IA lee el texto… y sugiere» | La extracción es por **reglas deterministas locales** (`assets/extractor/adapter.js` + núcleo común del DS). No hay modelo de lenguaje, ni IA generativa, ni claves de API. El término «IA» es impreciso: propongo «extracción asistida por reglas». |
| Cuatro estados `found / uncertain / not_found / contradictory` | El panel común usa cuatro estados de explicabilidad: verde ✔ (propuesta explícita), ámbar ⚠ (a confirmar), rojo ✖ (conflicto o mención no fiable), gris ○ (sin información o no atribuible). Los nombres internos antiguos ya no se muestran. |
| `confidence` (0-1) | El flujo actual **no** muestra ni calcula porcentajes de confianza. |
| `needs_human_confirmation: true` y campos `reasoning_summary` | Sustituidos por evidencia literal resaltada + motivo del estado en el panel. |
| «Confirmar seleccionadas solo opera sobre alta confianza» | Ahora: casilla «He revisado la evidencia…» + botón «Confirmar propuestas explícitas revisadas». Solo incorpora propuestas explícitas sin modificar y sin conflicto con datos ya registrados. |
| «Validación futura»: `buildValidationLog` con confianza | Función retirada (sin consumidores); ver incertidumbre 2. |
| Arquitectura: ya actualizada en la versión vigente | Correcta; se mantiene y se amplía. |

## 2. Texto propuesto

```markdown
# Política de uso de la extracción asistida

## Principio fundamental

La herramienta **no realiza la estratificación de forma automática**. La
extracción asistida lee el texto de la historia clínica pegado por el
farmacéutico y **propone** valores para algunas variables, con la evidencia
textual literal que los justifica. Nada de lo propuesto interviene en el
cálculo hasta que el farmacéutico lo confirma explícitamente. El motor de
estratificación (`assets/modules/cmo-engine.js`) no ha sido modificado y solo
lee variables confirmadas.

## Cómo funciona (diciembre de 2026)

- **Extracción 100 % local en el navegador**, mediante reglas deterministas y
  auditables (`assets/extractor/` y panel común del CMO Design System). No se
  usan modelos de lenguaje ni servicios externos, no hay claves de API y el
  texto no sale del dispositivo. El módulo remoto de extracción y la opción
  `extractionEndpointUrl` se han eliminado.
- El resultado de cada variable se muestra con uno de cuatro estados,
  siempre con icono y texto (no solo color):
  - ✔ **Verde** — propuesta explícita, atribuible al paciente y sin conflicto.
  - ⚠ **Ámbar** — propuesta que requiere revisión (por ejemplo, ambigua,
    derivada de otros datos o con negación sin valor firme).
  - ✖ **Rojo** — información contradictoria o incompatible entre menciones
    del propio texto.
  - ○ **Gris** — sin información, mención no atribuible al paciente, o
    variable que solo puede completarse manualmente.
- No se muestran porcentajes de confianza: el estado es cualitativo y se
  acompaña del motivo.

## Regla anti-alucinaciones

La ausencia de información **no equivale a una respuesta negativa**. Si el
texto no menciona una variable, queda como «sin información» y requiere
decisión del profesional. Una negación solo genera un «No» firme cuando la
regla de la variable así lo define; en caso contrario se propone para revisión.
La aplicación no completa en silencio ningún dato.

## Confirmación humana obligatoria

El farmacéutico puede, para cada variable: **confirmar, corregir, rechazar,
localizar la evidencia en el texto y deshacer**. Un dato ya registrado en el
formulario nunca se sustituye sin confirmación explícita (ventana «Sustituir dato»). La confirmación en bloque está limitada a
propuestas explícitas (verdes) sin modificar y sin conflicto, exige marcar que
se ha revisado la evidencia y nunca incorpora propuestas dudosas,
contradictorias, no atribuibles ni manuales.

## Trazabilidad

Cada variable confirmada conserva su **origen**: extracción confirmada sin
cambios (`ai_confirmed`), corregida por el farmacéutico (`ai_modified`) o
manual (`manual`). El informe de extracción refleja ese origen (corregido en diciembre de 2026).

## Privacidad

Ver `PRIVACY.md`. El texto clínico y las evidencias viven solo en memoria
durante la sesión; no se guardan en el almacenamiento del navegador ni se
envían (comprobado por pruebas automáticas de red y almacenamiento).

## Validación

Las pruebas realizadas son **sintéticas** (banco de casos con separación
desarrollo/evaluación, `docs/EVALUACION_EXTRACTOR.md`) y **no constituyen
validación clínica**. La validación con textos reales anonimizados requiere un
protocolo aprobado. `[PENDIENTE]`

## Limitaciones

Herramienta de apoyo a la decisión. No es un producto sanitario certificado,
no emite diagnósticos y no sustituye el juicio clínico. El profesional es
responsable de la estratificación final y del plan de atención farmacéutica.
```

## 3. Incertidumbres y decisiones que requieren al autor

1. **Terminología («IA» frente a «reglas»).** Mantener «IA» puede inducir a pensar que hay un modelo de lenguaje. Decisión editorial tuya; el borrador usa «extracción asistida por reglas».
2. **Informe de extracción (resuelto).** Con el panel común `state.lastExtraction` nunca se rellenaba y el informe decía siempre «estratificación manual». `buildExtractionReport` ahora se basa en el origen de cada variable (sin confianza ni mención a IA real) y tiene tests propios. `buildValidationLog` y `applyExtractionResult` se retiraron por no tener consumidores.
3. **Rutas de código heredadas.** Parte de `data-layer.js` (carga de resultados con `status/confidence`) puede ser código sin uso tras retirar el paso 3 y el módulo remoto. No he auditado esa limpieza.
4. **Cumplimiento (RGPD/LOPDGDD, producto sanitario).** No he añadido texto legal nuevo; sigue siendo responsabilidad del centro.
5. **Autoría y versión.** No consta fecha ni versión del documento: `[PENDIENTE: decidir cabecera de versión]`.

## 3b. Correcciones tras contrastar con el código (validación)

- El estado rojo del núcleo significa «información contradictoria o incompatible» entre menciones; el choque con un dato ya registrado **no** es rojo, se gestiona con la ventana «Sustituir dato». Texto corregido.
- Se retira «no se incluyen en URLs ni registros» porque solo está comprobado por test que no hay peticiones de red ni almacenamiento del texto; no se ha auditado el contenido de URLs ni de consola. Texto acotado a lo comprobado.
- Se retiran del ámbar los ejemplos «temporal no verificable», no contrastados.

## 4. Siguientes pasos sugeridos

1. Validar o corregir la sección 2.
2. Comprobar la incertidumbre 2 (simple, localizada).
3. Si lo apruebas, reemplazar `AI_POLICY.md` y retirar este borrador.
