import { bindings, defineConfig } from "cf/config";
import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };

export default defineConfig({
  worker: {
    name: "aditya-decor-api",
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
        name: "aditya-decor-db",
        id: "3d751241-cded-4b3a-b136-86c82a39262f"
      })
    }
  }
});
