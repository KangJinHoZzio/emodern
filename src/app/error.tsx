"use client";

import { KOBIS_LIMIT_DIGEST, KOBIS_LIMIT_NOTICE, LOAD_FAILED } from "@/config/notices";

export default function ErrorPage({ error }: { error: Error & { digest?: string } }) {
  if (error.digest === KOBIS_LIMIT_DIGEST) {
    return (
      <div role="alert">
        <h1>{KOBIS_LIMIT_NOTICE}</h1>
      </div>
    );
  }
  return (
    <div role="alert">
      <h1>{LOAD_FAILED}</h1>
      <button type="button" onClick={() => window.location.reload()}>
        다시 시도
      </button>
    </div>
  );
}
