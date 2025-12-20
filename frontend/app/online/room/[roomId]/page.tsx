// app/online/room/[roomId]/page.tsx
import Link from "next/link";

export default function OnlineRoomPage({
  params,
}: {
  params: { roomId: string };
}) {
  return (
    <div>
      <h2>待機部屋</h2>
      <p>Room ID: {params.roomId}</p>
      <p>参加人数: 1 / 2</p>

      <Link href={`/online/room/${params.roomId}/game`}>
        <button>ゲーム開始</button>
      </Link>
    </div>
  );
}
