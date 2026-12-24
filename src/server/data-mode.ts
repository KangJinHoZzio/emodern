export type DataMode = "sample" | "live";

/** 값이 없거나 잘못되면 실제 API를 호출하지 않도록 sample로 둡니다. */
export function getDataMode(): DataMode {
  return process.env.DATA_MODE === "live" ? "live" : "sample";
}
