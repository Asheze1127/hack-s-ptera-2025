// app/local/result/page.tsx
import Link from "next/link";

export default function LocalResultPage() {
  return (
    <div>
      <h2>結果（PC1台）</h2>

      <p>Player 1: 30</p>
      <p>Player 2: 25</p>

      <Link href="/local/game">
        <button>もう一回</button>
      </Link>

      <Link href="/">
        <button>ホームへ</button>
      </Link>
    </div>
  );
}
