/**
 * Generación real de piezas de Marketing con el modelo ya configurado.
 * Si el modelo no responde, el caller usa el borrador de respaldo.
 */
import { callDeskChatLlmJson } from "./desk-chat/openai.mjs";

const SYSTEM = [
  "Sos el agente de marketing de logística de TransitOne.",
  "Escribís en español rioplatense, claro, concreto y usable en una demo comercial.",
  "Usá solo los datos del brief: catálogo, concepto, criterio, público, campaña, consulta o medio.",
  "No inventes precios, descuentos, plazos, clientes, testimonios, métricas ni coberturas.",
  "Si un dato no está en el brief, no lo afirmes.",
  "No hables de finanzas, cobranzas ni de asignar choferes.",
  "Respondé únicamente un objeto JSON.",
].join(" ");

function clean(value) {
  return String(value || "").trim();
}

function pick(parsed, key, min, fallback) {
  const value = clean(parsed?.[key]);
  return value.length >= min ? value : fallback;
}

async function ask(userContent, maxTokens) {
  const out = await callDeskChatLlmJson({
    system: SYSTEM,
    userContent,
    temperature: 0.55,
    maxTokens,
    timeoutMs: 28000,
  });
  if (!out?.ok || !out.parsed || typeof out.parsed !== "object") return null;
  return out.parsed;
}

function briefLines(input) {
  return [
    input.workspaceName ? `Marca: ${input.workspaceName}` : null,
    input.concept ? `Concepto: ${input.concept}` : null,
    input.criteria ? `Criterio: ${input.criteria}` : null,
    input.audience ? `Público: ${input.audience}` : null,
    input.product
      ? `Servicio: ${input.product.name}. ${input.product.description || ""} ${
          input.product.priceText ? `Precio de catálogo: ${input.product.priceText}.` : "Sin precio de catálogo."
        }`
      : null,
    input.campaign ? `Campaña: ${input.campaign.title}. ${input.campaign.objective || ""}` : null,
    input.question ? `Consulta real: ${input.question}` : null,
    input.opportunity?.keyword ? `Oportunidad: ${input.opportunity.keyword}` : null,
    input.requestText ? `Pedido del cliente: ${input.requestText}` : null,
    input.contactName ? `Contacto: ${input.contactName}` : null,
    input.channel ? `Canal: ${input.channel}` : null,
  ]
    .filter(Boolean)
    .join("\n");
}

export async function generateContentDraft(input, fallback) {
  const type = input.type || fallback.type || "article";
  const lengthHint =
    type === "social"
      ? "Un post para redes de 60 a 120 palabras, con gancho, 2 o 3 ideas y un cierre para consultar."
      : type === "landing"
        ? "Una landing breve: titular, bajada, 3 beneficios concretos y un llamado a consultar."
        : type === "case_study"
          ? "Un caso breve sin inventar un cliente real: situación, qué se ordena y resultado operativo esperable, dejando claro que es un ejemplo."
          : type === "news"
            ? "Una nota corta de 180 a 280 palabras."
            : "Un artículo de 280 a 450 palabras, con subtítulos cortos.";

  const parsed = await ask(
    [
      "Armá una pieza de contenido lista para revisar.",
      lengthHint,
      briefLines(input),
      `Formato: ${type}. Objetivo: ${input.goal || ""}. Tono: ${input.tone || ""}.`,
      "Además armá el texto corto del post visual: kicker de 3 a 6 palabras, titular de 4 a 10 palabras, bajada de una línea y un llamado a la acción corto.",
      'JSON: {"title":"...","body":"...","excerpt":"...","kicker":"...","headline":"...","subtitle":"...","cta":"..."}',
    ].join("\n"),
    type === "social" ? 700 : 1600,
  );
  if (!parsed) return fallback;
  const body = pick(parsed, "body", type === "social" ? 40 : 120, "");
  if (!body) return fallback;
  const title = pick(parsed, "title", 8, fallback.title);
  return {
    ...fallback,
    title,
    body,
    excerpt: pick(parsed, "excerpt", 20, body.replace(/\s+/g, " ").slice(0, 180)),
    kicker: pick(parsed, "kicker", 4, "Logística para tu negocio"),
    headline: pick(parsed, "headline", 8, title),
    subtitle: pick(parsed, "subtitle", 8, body.replace(/\s+/g, " ").slice(0, 90)),
    cta: pick(parsed, "cta", 4, "Hablemos de tus envíos"),
    source: "llm",
  };
}

export async function generateCampaignCopy(input, fallback) {
  const parsed = await ask(
    [
      "Armá una campaña de marketing de logística lista para aprobar.",
      "El título tiene que sonar a campaña, no a plantilla.",
      "El objetivo tiene que decir a quién le habla, qué promete y qué piezas conviene crear después: contenido, email y promoción si aplica.",
      briefLines(input),
      input.goalLabel ? `Objetivo pedido: ${input.goalLabel}` : null,
      input.notes ? `Notas: ${input.notes}` : null,
      input.obtained ? `Datos obtenidos: ${JSON.stringify(input.obtained).slice(0, 1200)}` : null,
      'JSON: {"title":"...","objective":"...","audience":"..."}',
    ]
      .filter(Boolean)
      .join("\n"),
    900,
  );
  if (!parsed) return fallback;
  const title = pick(parsed, "title", 8, "");
  const objective = pick(parsed, "objective", 40, "");
  if (!title || !objective) return fallback;
  return {
    ...fallback,
    title,
    objective,
    audience: pick(parsed, "audience", 4, fallback.audience),
    source: "llm",
  };
}

export async function generateEmailDraft(input, fallback) {
  const parsed = await ask(
    [
      input.kind === "reply"
        ? "Armá un correo de respuesta para alguien que pidió contacto. Tiene que contestar lo que preguntó, sin inventar plazos ni precios, e invitar a seguir la conversación."
        : "Armá un correo de campaña listo para revisar. Asunto concreto, cuerpo breve y un llamado a la acción.",
      briefLines(input),
      input.campaignTitle ? `Campaña: ${input.campaignTitle}` : null,
      input.objective ? `Objetivo: ${input.objective}` : null,
      input.offer
        ? `Oferta vigente: ${input.offer.title}. ${input.offer.description || ""} ${
            input.offer.priceText ? `Precio: ${input.offer.priceText}` : ""
          }`
        : null,
      'JSON: {"subject":"...","preheader":"...","body":"...","ctaText":"..."}',
    ]
      .filter(Boolean)
      .join("\n"),
    1100,
  );
  if (!parsed) return fallback;
  const body = pick(parsed, "body", 40, "");
  const subject = pick(parsed, "subject", 6, "");
  if (!body || !subject) return fallback;
  return {
    ...fallback,
    subject,
    preheader: pick(parsed, "preheader", 8, fallback.preheader),
    body,
    ctaText: pick(parsed, "ctaText", 3, fallback.ctaText),
    source: "llm",
  };
}

export async function generateOfferDraft(input, fallback) {
  const parsed = await ask(
    [
      "Armá una promoción comercial lista para revisar.",
      "No inventes un precio ni un porcentaje. Si el brief no trae precio, dejá el beneficio sin cifra.",
      briefLines(input),
      input.priceText ? `Precio informado: ${input.priceText}` : "No hay precio informado.",
      Array.isArray(input.channels) ? `Canales: ${input.channels.join(", ")}` : null,
      'JSON: {"title":"...","description":"...","discountText":"...","terms":"..."}',
    ]
      .filter(Boolean)
      .join("\n"),
    800,
  );
  if (!parsed) return fallback;
  const title = pick(parsed, "title", 8, "");
  const description = pick(parsed, "description", 20, "");
  if (!title || !description) return fallback;
  return {
    ...fallback,
    title,
    description,
    discountText: pick(parsed, "discountText", 4, fallback.discountText),
    terms: pick(parsed, "terms", 8, fallback.terms),
    priceText: input.priceText || fallback.priceText || null,
    source: "llm",
  };
}

export async function generateMentionPitch(input, fallback) {
  const parsed = await ask(
    [
      "Armá una propuesta de contacto para un medio, blog o directorio.",
      "Tiene que sonar a un mail real: saludo, por qué les escribimos, qué pueden publicar y un cierre simple.",
      briefLines(input),
      'JSON: {"subject":"...","body":"..."}',
    ].join("\n"),
    900,
  );
  if (!parsed) return fallback;
  const body = pick(parsed, "body", 40, "");
  const subject = pick(parsed, "subject", 6, "");
  if (!body || !subject) return fallback;
  return {
    ...fallback,
    subject,
    body,
    source: "llm",
  };
}
