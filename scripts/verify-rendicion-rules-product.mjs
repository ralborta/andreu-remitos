/**
 * Verifica: Empliados no exige viaje Delfos; Andreu sí.
 */
import assert from "node:assert/strict";

process.env.PRODUCT_PROFILE = "empliados";
const rules = await import("../lib/rendicion-rules.mjs");
assert.equal(rules.getProductId(), "empliados");
assert.equal(rules.getRendicionRules().requireNroViajeDelfosOnApprove, false);

// Compat legacy PRODUCT_PROFILE=sol → empliados
process.env.PRODUCT_PROFILE = "sol";
assert.equal(rules.getProductId(), "empliados");
assert.equal(rules.getRendicionRules().requireNroViajeDelfosOnApprove, false);

process.env.PRODUCT_PROFILE = "andreu";
assert.equal(rules.getProductId(), "andreu");
assert.equal(rules.getRendicionRules().requireNroViajeDelfosOnApprove, true);

console.log("OK verify-rendicion-rules-product");
