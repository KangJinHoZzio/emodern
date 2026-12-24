import { useState } from "react";
import { loadBoxOffice, loadBoxOfficePosters } from "@/server/movies";
import { BoxOfficeView } from "@/views/BoxOfficeView";

export default function BoxOfficeScreen() {
  const [data] = useState(() => {
    const boxOffice = loadBoxOffice();
    return { boxOffice, list: boxOffice.then((found) => loadBoxOfficePosters(found.data)) };
  });
  return <BoxOfficeView {...data} isSample />;
}
