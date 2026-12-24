import Link from "next/link";

export default function NotFoundPage() {
  return (
    <>
      <h1>찾는 페이지가 없습니다</h1>
      <p>
        <Link href="/">박스오피스로 돌아가기</Link>
      </p>
    </>
  );
}
