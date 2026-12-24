# data

| 파일 | 내용 |
| --- | --- |
| `map/korea.json` | 지역별 관객수 지도의 시·도 윤곽. 저작권이 없는 Natural Earth 자료 |
| `matching/movie-links.json` | 직접 확인한 KOBIS 영화코드와 TMDB ID 연결. 형식은 `src/types/matching.ts`의 `MovieLink` |
| `sample/movies.json` | 캡처와 시연에 쓰는 가상의 영화 데이터 |
| `validation/results.json` | 검증 결과. ID, 점수, 판정과 자동 연결이 맞는지 대조한 값(`correct`) |
| `validation/targets.json` | 매칭을 시험할 KOBIS 영화코드 100개. `korean` 40, `foreign` 40, `special`(재개봉·동명·애니메이션) 20 |

KOBIS 응답(제목, 관객수, 순위 등)은 이 폴더에 저장하지 않습니다. 검증 기록에도 ID, 점수, 판정만 남깁니다.

`matching/movie-links.json`과 `validation/`에는 KOBIS 영화코드가 있어 저장소에 올리지 않습니다. 형식은 `matching/movie-links.example.json`에 있습니다.
