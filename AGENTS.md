# Empliados Logística — reglas para agentes

## Marca del producto (obligatorio)

El producto se llama **Empliados Logística** / **Empliados Logistics Cloud** (o **Empliados** en textos cortos).

**Prohibido** usar la marca antigua "SOL" / "Sol" como nombre de producto, plataforma, agente, módulo, modo, ejemplo, título, reporte, prompt, mensaje de bot, plantilla o texto visible.

- No escribir esa marca en pantallas, reportes PDF/Excel/HTML, demos, mocks, prompts de IA, WhatsApp, `<title>`, meta tags, comentarios de UI ni documentación de producto.
- No crear variables, componentes, IDs DOM, globals JS (`window.*`), rutas de demo ni archivos nuevos con prefijo/sufijo de esa marca (`SOL`, `Sol`, `sol-`) salvo excepciones técnicas de compatibilidad listadas abajo.
- Palabras normales del español/inglés que contienen la subcadena `sol` están permitidas: `solo`, `solicitud`, `solución`, `consolidado`, `console`, `resolve`, `absolute`, `solid`, `Autopistas del Sol` (nombre propio ajeno), etc.
- Esta regla puede mencionar la marca prohibida solo para documentar la restricción.

### Excepciones técnicas (infra / compat Easypanel)

Pueden permanecer **solo** como fallback de lectura o saltos criptográficos, nunca expuestos al usuario final:

- Env vars legacy `SOL_*` / `DEMO_SOL_*` leídas detrás de `EMPLIADOS_*` / `DEMO_EMPLIADOS_*` (`lib/env-compat.mjs`).
- Dominio infra `sol.nivel41.com` / host `vincular-sol.nivel41.com` hasta migrar DNS en Easypanel.
- Salt criptográfico `sol-tracking-token-v1` (cambiarlo invalidaría tokens sellados).
- Nombre de rama git `sol-borrador` (referencia de control de versiones, no marca de producto).

Al agregar features nuevas: usar siempre **Empliados** / `EMPLIADOS_*` / `emp-` / `empliados`.
