// app/components/game/ResultPanel.tsx
type Props = {
  resultText?: string;
};

export default function ResultPanel({ resultText }: Props) {
  if (!resultText) return null;

  return (
    <div style={{ marginTop: 16, borderTop: "1px solid #ccc" }}>
      <h4>ターン結果</h4>
      <p>{resultText}</p>
    </div>
  );
}
