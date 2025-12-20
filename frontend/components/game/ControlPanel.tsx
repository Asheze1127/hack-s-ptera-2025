// app/components/game/ControlPanel.tsx
type Props = {
  onSubmit: () => void;
};

export default function ControlPanel({ onSubmit }: Props) {
  return (
    <div style={{ marginTop: 16 }}>
      <button onClick={onSubmit}>ターン確定</button>
    </div>
  );
}
