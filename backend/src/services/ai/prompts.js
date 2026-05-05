/**
 * Prompts optimizados para análisis de negocios y generación de mensajes outreach.
 * Separados del cliente para poder iterar sin tocar la capa de transporte.
 */

export function buildAnalysisPrompt(lead) {
  return `Eres un consultor de negocios experto en estrategia digital y marketing B2B.

Analiza el siguiente negocio y proporciona un análisis estructurado en JSON.

## Datos del negocio
- Nombre: ${lead.name}
- Rubro: ${lead.category}
- Ciudad: ${lead.city}
- Website: ${lead.website ?? 'No disponible'}
- Descripción: ${lead.description ?? 'No disponible'}
- Rating Google: ${lead.rating ?? 'No disponible'} (${lead.reviewCount ?? 0} reseñas)
- Dirección: ${lead.address ?? 'No disponible'}

## Instrucciones
Responde ÚNICAMENTE con un objeto JSON válido con esta estructura exacta:
{
  "summary": "Resumen ejecutivo del negocio en 2-3 oraciones",
  "painPoints": ["problema 1", "problema 2", "problema 3"],
  "opportunities": ["oportunidad 1", "oportunidad 2", "oportunidad 3"],
  "digitalPresenceScore": <número del 1 al 10>,
  "targetAudience": "Descripción del cliente ideal del negocio"
}

No incluyas texto fuera del JSON. No uses markdown. Solo el objeto JSON.`;
}

export function buildOutreachPrompt(lead, analysis) {
  return `Eres un experto en ventas consultivas B2B y copywriting de alto impacto.

## Tu objetivo
Escribir un email de contacto inicial (outreach) personalizado, que NO suene a spam y que genere genuina curiosidad en el receptor.

## Datos del negocio objetivo
- Nombre del negocio: ${lead.name}
- Rubro: ${lead.category}
- Ciudad: ${lead.city}
- Website: ${lead.website ?? 'No disponible'}
- Rating: ${lead.rating ?? 'N/A'} estrellas

## Análisis previo del negocio
- Resumen: ${analysis.summary}
- Problemas identificados: ${analysis.painPoints?.join(', ')}
- Oportunidades: ${analysis.opportunities?.join(', ')}

## Reglas del mensaje
1. Máximo 150 palabras
2. Asunto del email atractivo y personalizado (no genérico)
3. Primera frase: algo específico del negocio que demuestre que investigaste
4. Propuesta de valor clara en UNA oración
5. Llamado a la acción suave (no agresivo)
6. Tono: profesional pero cercano, en español rioplatense
7. Firma: "Agustín" (sin apellido)

## Formato de respuesta (solo JSON):
{
  "subject": "Asunto del email",
  "body": "Cuerpo completo del email",
  "tone": "descripción del tono usado",
  "wordCount": <número>
}

No incluyas texto fuera del JSON.`;
}
