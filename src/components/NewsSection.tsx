import { SourceSection } from "@/components/SourceSection";
import { LOAD_FAILED } from "@/config/notices";
import { ROW_NEWS_COUNT } from "@/config/search";
import { formatCount } from "@/lib/format";
import { splitHighlights } from "@/lib/highlight";
import { loadNews } from "@/server/movies";
import { getSampleNews } from "@/server/sample/client";
import type { NewsItem } from "@/types/movie";

function Highlighted({ html }: { html: string }) {
  return splitHighlights(html).map(({ text, isMatch }, index) =>
    isMatch ? <b key={index}>{text}</b> : <span key={index}>{text}</span>,
  );
}

function NewsEntry({ item, isBrief = false }: { item: NewsItem; isBrief?: boolean }) {
  const hostname = URL.canParse(item.url) ? new URL(item.url).hostname : "";
  const isLinked = /^https?:\/\//i.test(item.url);
  return (
    <li>
      <a
        className={isLinked ? "movie-link" : undefined}
        href={isLinked ? item.url : undefined}
        target="_blank"
        rel="noopener"
      >
        <Highlighted html={item.titleHtml} />
      </a>
      {!isBrief && (
        <p>
          <Highlighted html={item.descriptionHtml} />
        </p>
      )}
      <p className="credit">
        {hostname && `${hostname} · `}
        {item.publishedDate}
      </p>
    </li>
  );
}

/** 요약을 뺀 짧은 목록. 받은 순서대로 앞의 몇 건만 보여주고, 더 있으면 끝에 남은 건수를 적습니다. */
export function NewsTitles({ items, total }: { items: NewsItem[]; total: number }) {
  return (
    <>
      <ul className="news">
        {items.slice(0, ROW_NEWS_COUNT).map((item, index) => (
          <NewsEntry key={index} item={item} isBrief />
        ))}
      </ul>
      {total > ROW_NEWS_COUNT && (
        <p className="news-more">외 {formatCount(total - ROW_NEWS_COUNT)}건</p>
      )}
    </>
  );
}

/** 네이버 검색결과를 받은 순서 그대로 보여줍니다. 결과 사이나 앞뒤에 다른 내용을 넣지 마세요. */
export async function NewsSection({
  movieTitle,
  isSample,
}: {
  movieTitle: string;
  isSample: boolean;
}) {
  const news = isSample ? getSampleNews(movieTitle, new Date()) : await loadNews(movieTitle);
  if (news.status === "hidden") return null;
  return (
    <SourceSection source="naver" isSample={isSample}>
      {news.status === "failed" ? (
        <p>{LOAD_FAILED}</p>
      ) : news.items.length === 0 ? (
        <p>검색된 뉴스가 없습니다.</p>
      ) : (
        <ul className="news">
          {news.items.map((item, index) => (
            <NewsEntry key={index} item={item} />
          ))}
        </ul>
      )}
    </SourceSection>
  );
}
