// app/page.tsx
import Link from "next/link";

export default function HomePage() {

  return (
    <div>
      <h1>宇宙のナベアツバトル</h1>

      <ul>
        <li>
          <Link href="/local/setup">▶ PC一台で始める</Link>
        </li>
        <li>
          <Link href="/online/lobby">▶ オンライン対戦</Link>
        </li>
        <li>
          <Link href="/replay">▶ リプレーを見る（準備中）</Link>
        </li>
      </ul>
    </div>
  );
}
