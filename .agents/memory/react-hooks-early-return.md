---
name: React hooks before early return
description: Avoid the "Rendered more hooks than during the previous render" crash.
---

# Hooks must run before any conditional return

Never call a hook (e.g. `useSensors`/`useSensor`, `useMemo`, etc.) inline inside JSX that is rendered *after* an early `return` (such as a loading skeleton). On the loading render the early return fires before the JSX, so the hook is skipped; on the loaded render it runs — different hook counts → React throws "Rendered more hooks than during the previous render."

**Fix:** hoist the hook to a `const` at the top of the component, before any conditional/early return, then reference the variable in JSX.

**How to apply:** when a component has both a loading early return and any hook usage inside its main JSX, audit that every hook is declared above the early return.
