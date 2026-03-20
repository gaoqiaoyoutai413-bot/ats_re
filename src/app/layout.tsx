import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

import MovingBackground from "@/components/MovingBackground";
import FloatingChatbot from "@/components/FloatingChatbot";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
    title: "ATS - Recruitment Management System",
    description: "Advanced Recruitment Management with Google Calendar Integration",
};

export default function RootLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    return (
        <html lang="ja">
            <body className={inter.className}>
                {children}
                <MovingBackground opacity={0.04} />
                <FloatingChatbot />
            </body>
        </html>
    );
}
