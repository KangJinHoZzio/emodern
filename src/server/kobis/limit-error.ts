import { KOBIS_LIMIT_DIGEST, KOBIS_LIMIT_NOTICE } from "@/config/notices";

/** digest는 Next.js가 오류 화면까지 전달하는 값이라 안내 문구를 고르는 데 씁니다. */
export class KobisLimitError extends Error {
  readonly digest = KOBIS_LIMIT_DIGEST;
  constructor(message = KOBIS_LIMIT_NOTICE) {
    super(message);
    this.name = "KobisLimitError";
  }
}
