import Image from "next/image";
import { asset } from "@/lib/asset";
import type { TmdbPerson } from "@/types/movie";

/** TMDB 인물 사진과 이름. 사진이 없으면 이름의 첫 글자를 표시합니다. */
export function People({
  title,
  people,
  isSample,
}: {
  title: string;
  people: TmdbPerson[];
  isSample: boolean;
}) {
  if (people.length === 0) return null;
  return (
    <div>
      <h3>{title}</h3>
      <ul className="people">
        {people.map(({ id, name, photoPath }) => (
          <li key={id}>
            {photoPath ? (
              <Image
                className="person-photo"
                src={isSample ? asset(photoPath) : `https://image.tmdb.org/t/p/w185${photoPath}`}
                alt=""
                width={80}
                height={80}
                unoptimized={isSample}
              />
            ) : (
              <span className="person-photo" aria-hidden="true">
                {[...name][0]}
              </span>
            )}
            {name}
          </li>
        ))}
      </ul>
    </div>
  );
}
