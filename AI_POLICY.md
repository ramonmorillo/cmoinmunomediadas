# Política de uso de la extracción asistida

> Versión de diciembre de 2026. `[PENDIENTE: revisión del autor; texto legal (RGPD/LOPDGDD, producto sanitario) y cabecera de versión]`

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
