"use client";

import dynamic from "next/dynamic";
import { Skeleton } from "@/components/Skeleton";

/**
 * GitHub Pages에는 서버가 없어 화면을 브라우저에서 만듭니다.
 * 빌드한 날이 아니라 보는 날을 기준으로 날짜를 계산하려고 미리 그리지 않습니다.
 */
const loading = () => <Skeleton lines={10} />;

export const BoxOfficeScreen = dynamic(() => import("@/static/BoxOfficeScreen"), { ssr: false, loading });
export const SearchScreen = dynamic(() => import("@/static/SearchScreen"), { ssr: false, loading });
export const MovieScreen = dynamic(() => import("@/static/MovieScreen"), { ssr: false, loading });
