import "./globals.css";
import {Inter} from "next/font/google";

const inter = Inter({subsets: ["latin"]});

export const metadata = {
    title: "4の支配 - The Universe of Four",
    description: "正解のないバカを競え",
};

export default function RootLayout({children}: {children: React.ReactNode}) {
    return (
        <html lang="ja">
            <body className={inter.className}>{children}</body>
        </html>
    );
}
