// app/components/game/AdvanceSelector.tsx
type Props = {
  value: number;
  onChange: (value: number) => void;
  disabled?: boolean;
};

export default function AdvanceSelector({ value, onChange, disabled }: Props) {
  const increment = () => {
    if (value < 5) onChange(value + 1);
  };

  const decrement = () => {
    if (value > 1) onChange(value - 1);
  };

  return (
    <div>
      <button onClick={decrement} disabled={disabled}>-</button>
      <span style={{ margin: "0 8px" }}>advance：{value}</span>
      <button onClick={increment} disabled={disabled}>+</button>
    </div>
  );
}
