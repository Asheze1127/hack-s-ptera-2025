// app/online/lobby/page.tsx
import Link from "next/link";

export default function OnlineLobbyPage() {
  return (
    <div>
      <h2>オンライン対戦 ロビー</h2>

      <div>
        <Link href="/online/room/test-room">
          <button>ルームを作る</button>
        </Link>
      </div>

      <div>
        <p>ルームIDで参加（MVPでは固定）</p>
        <Link href="/online/room/test-room">
          <button>参加</button>
        </Link>
      </div>
    </div>
  );
}
