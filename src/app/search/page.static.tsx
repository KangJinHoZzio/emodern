import type { Metadata } from "next";
import { SearchScreen } from "@/static/screens";

export const metadata: Metadata = { title: "검색" };

export default function StaticSearchPage() {
  return <SearchScreen />;
}
