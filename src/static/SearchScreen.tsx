import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { todayInKorea } from "@/lib/dates";
import { parseSearchQuery } from "@/lib/search";
import { loadSearchScreen } from "@/server/movies";
import { SearchView } from "@/views/SearchView";

function Results({ params }: { params: URLSearchParams }) {
  const [data] = useState(() => {
    const currentYear = Number(todayInKorea(new Date()).slice(0, 4));
    const query = parseSearchQuery(Object.fromEntries(params), currentYear);
    return { query, currentYear, ...loadSearchScreen(query) };
  });
  return <SearchView {...data} isSample />;
}

export default function SearchScreen() {
  const params = useSearchParams();
  // 조건이 바뀌면 처음부터 다시 찾습니다.
  return <Results key={params.toString()} params={params} />;
}
