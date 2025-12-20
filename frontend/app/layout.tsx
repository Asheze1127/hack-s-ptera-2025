// app/layout.tsx
import Link from "next/link";
import Script from "next/script";
import "./globals.css";

export default function RootLayout({ children }: { children: React.ReactNode }) {
    return (
        <html lang="ja">
            <head>
                {/* Load TensorFlow.js first */}
                <Script
                    src="https://cdn.jsdelivr.net/npm/@tensorflow/tfjs-core"
                    strategy="beforeInteractive"
                />
                <Script
                    src="https://cdn.jsdelivr.net/npm/@tensorflow/tfjs-backend-webgl"
                    strategy="beforeInteractive"
                />
                {/* Then load MediaPipe Face Detection */}
                <Script
                    src="https://cdn.jsdelivr.net/npm/@tensorflow-models/face-detection"
                    strategy="beforeInteractive"
                />
            </head>
            <body className="antialiased selection:bg-black selection:text-white">
                <header className="fixed top-0 left-0 right-0 z-50 border-b-4 border-black bg-white">
                    <div className="w-full px-4 h-16 flex items-center justify-between">
                        <Link
                            href="/"
                            className="text-2xl font-black uppercase tracking-tighter italic text-black hover:text-primary transition-colors transform hover:-rotate-2"
                        >
                            🚀 宇宙のナベアツバトル
                        </Link>
                        <nav className="flex gap-4 text-sm font-medium text-gray-700">
                            {/* Future nav items can go here */}
                        </nav>
                    </div>
                </header>
                <main className="max-w-4xl mx-auto px-4 pt-20 pb-4 min-h-screen flex flex-col items-center justify-start">
                    {children}
                </main>
            </body>
        </html>
    );
}
