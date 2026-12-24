/**
 * GitHub Pages에 올릴 정적 사이트를 out 폴더에 만듭니다. 언제나 샘플 데이터만 씁니다.
 * .next 폴더를 함께 쓰므로 PC에서 서버를 켜 둔 채 실행하지 마세요.
 */
import { spawnSync } from "node:child_process";

const { status } = spawnSync(process.execPath, ["node_modules/next/dist/bin/next", "build"], {
  stdio: "inherit",
  env: { ...process.env, PAGES_BUILD: "1", DATA_MODE: "sample" },
});
process.exit(status ?? 1);
