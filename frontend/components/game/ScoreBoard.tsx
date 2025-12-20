// app/components/game/ScoreBoard.tsx
type Props = {
  currentCount: number;
  scores: {
    p1: number;
    p2: number;
  };
};

export default function ScoreBoard({ currentCount, scores }: Props) {
  return (
    <div>
      <h3>現在のカウント：{currentCount}</h3>
      <p>Player1：{scores.p1} 点</p>
      <p>Player2：{scores.p2} 点</p>
    </div>
  );
}
