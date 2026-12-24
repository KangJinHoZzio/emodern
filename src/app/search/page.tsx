import type { Metadata } from "next";
import { todayInKorea } from "@/lib/dates";
import { parseSearchQuery } from "@/lib/search";
import { getDataMode } from "@/server/data-mode";
import { loadSearchScreen } from "@/server/movies";
import { SearchView } from "@/views/SearchView";

export const metadata: Metadata = { title: "검색" };

export default async function SearchPage({ searchParams }: PageProps<"/search">) {
  const currentYear = Number(todayInKorea(new Date()).slice(0, 4));
  const query = parseSearchQuery(await searchParams, currentYear);
  return (
    <SearchView
      query={query}
      {...loadSearchScreen(query)}
      currentYear={currentYear}
      isSample={getDataMode() === "sample"}
    />
  );
}
