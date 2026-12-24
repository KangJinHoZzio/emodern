/** 불러오는 동안 자리를 유지합니다. */
export function Skeleton({ lines }: { lines: number }) {
  return (
    <section className="source" aria-busy="true">
      <h2>데이터를 불러오는 중입니다</h2>
      {Array.from({ length: lines }, (_, index) => (
        <div key={index} className="skeleton" />
      ))}
    </section>
  );
}
