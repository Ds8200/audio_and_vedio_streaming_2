import type { Metadata } from "next";
import styles from "./globals.module.scss";

export const metadata: Metadata = {
    title: "Zoom app",
    description: "",
};

export default function RootLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    return (
        <html lang="en">
            <body
                className={styles.bodyStyle}
            >
                {children}
            </body>
        </html>
    );
}
