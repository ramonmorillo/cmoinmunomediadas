# Política de uso de inteligencia artificial

## Principio fundamental

La IA **no realiza la estratificación**. La IA puede leer el texto de la
historia clínica pegado por el farmacéutico y **sugerir** qué variables
parecen presentes, señalar información contradictoria e identificar datos
ausentes. Nada de lo que propone la IA se usa en el cálculo hasta que el
farmacéutico lo confirma explícitamente.

En todo momento la aplicación distingue entre **dato extraído por IA** y
**dato clínico confirmado por el profesional**. La puntuación de
estratificación (`assets/modules/cmo-engine.js`) solo lee variables
confirmadas.

## Regla anti-alucinaciones

La ausencia de información en el texto **no equivale a una respuesta
negativa**. Si la historia clínica no menciona algo, el estado de esa
variable es "No encontrada" (`not_found`), nunca "No". La aplicación nunca
completa silenciosamente un dato no presente en el texto.

Cada resultado de extracción usa uno de estos cuatro estados:

- **found** — mención clara y explícita.
- **uncertain** — mención ambigua, incompleta o con lenguaje dubitativo.
- **not_found** — no hay ninguna mención relacionada.
- **contradictory** — hay menciones que se contradicen entre sí.

Y siempre incluye: `value`, `confidence` (0-1), `evidence` (fragmento
textual literal), `reasoning_summary` (explicación breve y verificable) y
`needs_human_confirmation: true`.

## Arquitectura (extracción exclusivamente local)

Desde diciembre de 2026 la extracción se realiza íntegramente en el navegador
(`assets/extractor/` y el panel común del CMO Design System): reglas
deterministas y auditables, sin modelos de lenguaje, sin claves de API y sin
envío de texto a ningún servicio. El módulo remoto
`clinical-extraction-service.js` y la opción `extractionEndpointUrl` se han
eliminado. Los estados de extracción y la confirmación humana siguen las
reglas descritas en este documento. `[PENDIENTE: revisión del autor]`

## Confirmación humana obligatoria

Tras la extracción, el farmacéutico revisa cada variable agrupada por nivel
de confianza (alta / dudosa / no encontrada / contradictoria), puede ver la
evidencia textual que justifica cada propuesta, y debe **aceptar, corregir o
marcar como desconocida** cada una. No existe ningún botón que confirme en
bloque información dudosa, incompleta o contradictoria — el "Confirmar
seleccionadas" solo opera sobre el grupo de alta confianza, y siempre de
forma explícita.

## Validación futura

`assets/modules/data-layer.js` (`buildValidationLog`) registra, por
variable, el valor propuesto por la IA, su confianza, el valor finalmente
confirmado, si coinciden y si fue corregido por el farmacéutico. Esto
permite en el futuro evaluar la precisión real de la extracción automática
sin necesitar base de datos por ahora (ver `ARCHITECTURE.md`).

## Limitaciones

Esta es una herramienta de apoyo a la decisión. No constituye un dispositivo
médico certificado, no emite diagnósticos y no sustituye el juicio clínico
del farmacéutico. El profesional es responsable de la estratificación final
y del plan de atención farmacéutica.
