import type { Metadata } from "next";
import "./globals.css";

import MovingBackground from "@/components/MovingBackground";
import FloatingChatbot from "@/components/FloatingChatbot";

export const metadata: Metadata = {
    title: `${process.env.NEXT_PUBLIC_APP_NAME || 'Nexus ATS'} - Recruitment Management System`,
    description: "Advanced Recruitment Management with Google Calendar Integration",
};

export default function RootLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    return (
        <html lang="ja">
            <body className="antialiased">
                {children}
                <MovingBackground opacity={0.04} />
                <FloatingChatbot />
            </body>
        </html>
    );
}
