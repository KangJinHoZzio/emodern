import { SEARCH_START_YEAR } from "@/config/search";
import { SEARCH_ACTION } from "@/lib/asset";
import { isAllYears } from "@/lib/search";
import type { SearchQuery } from "@/types/movie";

export function SearchForm({
  by,
  text,
  years,
  currentYear,
}: Omit<SearchQuery, "starts"> & { currentYear: number }) {
  const yearOptions = Array.from(
    { length: currentYear - SEARCH_START_YEAR + 1 },
    (_, index) => currentYear - index,
  );
  return (
    <form className="search-form" action={SEARCH_ACTION} role="search">
      <select name="year" defaultValue={String(years)} aria-label="개봉연도">
        <option value="recent">{isAllYears({ text, years: "recent" }) ? "전체 기간" : "최근 개봉작"}</option>
        <option value="upcoming">개봉 예정</option>
        {yearOptions.map((year) => (
          <option key={year} value={year}>
            {year}년
          </option>
        ))}
      </select>
      <select name="by" defaultValue={by} aria-label="검색 기준">
        <option value="title">영화명</option>
        <option value="director">감독명</option>
      </select>
      <input
        name="q"
        type="search"
        defaultValue={text}
        aria-label="검색어"
        placeholder="연도를 안 고르면 전체 기간에서 찾습니다"
      />
      <button type="submit">검색</button>
    </form>
  );
}
