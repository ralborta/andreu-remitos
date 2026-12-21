/**
 * Bootstrap desk-chat capabilities (idempotente).
 */
import { registerPodCapabilities } from "./capabilities/pod.mjs";
import { registerEvidenceCapabilities } from "./capabilities/evidence.mjs";
import { registerViajesCapabilities } from "./capabilities/viajes.mjs";
import { registerIncidenciasCapabilities } from "./capabilities/incidencias.mjs";
import { registerRendicionCapabilities } from "./capabilities/rendicion.mjs";
import { registerEtaCapabilities } from "./capabilities/eta.mjs";
import { registerRemitosCapabilities } from "./capabilities/remitos.mjs";
import { registerDestinosCapabilities } from "./capabilities/destinos.mjs";
import { registerCommanderCapabilities } from "./capabilities/commander.mjs";
import { registerFinanzasCapabilities } from "./capabilities/finanzas.mjs";
import { registerTrackingCapabilities } from "./capabilities/tracking.mjs";
import { registerMarketingCapabilities } from "./capabilities/marketing.mjs";
import { listCapabilities } from "./capability-registry.mjs";

let booted = false;

export function ensureDeskChatCapabilities() {
  if (booted && listCapabilities().some((c) => c.name.startsWith("pod."))) return;
  registerPodCapabilities();
  registerEvidenceCapabilities();
  registerViajesCapabilities();
  registerIncidenciasCapabilities();
  registerRendicionCapabilities();
  registerEtaCapabilities();
  registerRemitosCapabilities();
  registerDestinosCapabilities();
  registerCommanderCapabilities();
  registerFinanzasCapabilities();
  registerTrackingCapabilities();
  registerMarketingCapabilities();
  booted = true;
}

export function resetDeskChatBootstrapForTests() {
  booted = false;
}
