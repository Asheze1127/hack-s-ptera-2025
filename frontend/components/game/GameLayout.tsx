// app/components/game/GameLayout.tsx
export default function GameLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div style={{ maxWidth: 600, margin: "0 auto" }}>
      {children}
    </div>
  );
}
