import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      // 테스트에서는 Next.js 없이 서버 모듈을 불러옵니다.
      "server-only": fileURLToPath(new URL("./node_modules/server-only/empty.js", import.meta.url)),
      "@data": fileURLToPath(new URL("./data", import.meta.url)),
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    include: ["tests/**/*.test.ts"],
    // 테스트가 실제 호출 횟수 파일을 건드리지 않게 하고, 화면에서 부른 것으로 셉니다.
    env: { KOBIS_USAGE_DIR: "", NEXT_RUNTIME: "nodejs" },
  },
});
