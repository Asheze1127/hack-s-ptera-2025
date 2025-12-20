// app/online/result/page.tsx
import Link from "next/link";

export default function OnlineResultPage() {
  return (
    <div>
      <h2>結果（オンライン）</h2>

      <p>You: 28</p>
      <p>Opponent: 31</p>

      <Link href="/online/lobby">
        <button>ロビーへ戻る</button>
      </Link>

      <Link href="/">
        <button>ホームへ</button>
      </Link>
    </div>
  );
}
