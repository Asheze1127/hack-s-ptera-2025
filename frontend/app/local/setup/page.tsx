// app/local/setup/page.tsx
import Link from "next/link";

export default function LocalSetupPage() {
  return (
    <div>
      <h2>PC1台モード 準備</h2>

      <p>プレイヤー設定（MVPでは省略）</p>

      <Link href="/local/game">
        <button>ゲーム開始</button>
      </Link>
    </div>
  );
}
