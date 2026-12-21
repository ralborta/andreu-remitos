# Empliados Commander v1

Ver diseño: [`docs/EMPLIADOS-COMMANDER-V1-DESIGN.md`](../../docs/EMPLIADOS-COMMANDER-V1-DESIGN.md)  
Constitución: [`docs/EMPLIADOS-AI-OS-CONSTITUCION.md`](../../docs/EMPLIADOS-AI-OS-CONSTITUCION.md)

## Flags

- `EMPLIADOS_COMMANDER_V1=true` — webhook usa `decide()` + executor
- `EMPLIADOS_COMMANDER_SHADOW=true` — decide en paralelo (log), ejecuta legacy

## Layout

```
lib/commander/
  index.mjs
  decide.mjs
  flags.mjs
  intent/route-by-intent.mjs
  policy/legacy-process-policy.mjs
  registry/
  trace/
```

Default: flag OFF (parity / rollback).
