// app/online/room/[roomId]/game/page.tsx
import Link from "next/link";

export default function OnlineGamePage({
  params,
}: {
  params: { roomId: string };
}) {
  return (
    <div>
      <h2>ゲーム画面（オンライン）</h2>
      <p>Room ID: {params.roomId}</p>

      <p>現在のカウント: 0</p>
      <p>今の番: 相手</p>

      <p>相手のターンです。待機中…</p>

      <hr />

      <Link href="/online/result">強制終了（結果へ）</Link>
    </div>
  );
}
