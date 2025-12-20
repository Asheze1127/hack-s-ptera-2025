// app/components/game/GameLayout.tsx
export default function GameLayout({children}: {children: React.ReactNode}) {
    return (
        <div className="w-full max-w-2xl mx-auto flex flex-col gap-6 p-4">
            {children}
        </div>
    );
}
