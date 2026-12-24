"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import logo from "../../public/emodern-logo-dark.png";

const MENU = [
  { href: "/", label: "박스오피스" },
  { href: "/search", label: "검색" },
  { href: "/about", label: "서비스 정보" },
];

export function SiteHeader() {
  // 정적 사이트의 주소는 /search/처럼 끝에 빗금이 붙습니다.
  const pathname = usePathname().replace(/(.)\/$/, "$1");
  return (
    <header className="site-header">
      <div className="shell">
        <Link href="/" className="brand">
          <Image src={logo} alt="emodern 첫 화면" sizes="168px" preload />
        </Link>
        <nav aria-label="주 메뉴">
          {MENU.map(({ href, label }) => (
            <Link key={href} href={href} aria-current={pathname === href ? "page" : undefined}>
              {label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
