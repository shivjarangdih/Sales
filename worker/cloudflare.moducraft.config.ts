import { bindings, defineConfig } from "cf/config";
import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };

export default defineConfig({
  worker: {
    name: "moducraft-modern-api",
    entrypoint,
    compatibilityDate: "2026-12-26",
    observability: {
      enabled: true,
      headSamplingRate: 1,
      traces: {
        enabled: true
      }
    },
    env: {
      DB: bindings.d1({
        name: "moducraft-modern-db",
        id: "7987dd61-bc46-47d4-aad2-7c6155043f03"
      })
    }
  }
});
