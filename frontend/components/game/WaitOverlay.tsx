// app/components/game/WaitOverlay.tsx
type Props = {
  visible: boolean;
};

export default function WaitOverlay({ visible }: Props) {
  if (!visible) return null;

  return (
    <div>
      <p>相手のターンです。待機中…</p>
    </div>
  );
}
