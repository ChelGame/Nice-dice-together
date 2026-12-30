import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
    title: "Nice Dice Together — игровой монитор для кубов",
    description: "Демо-интерфейс Nice Dice Together: код комнаты, локальная тестовая комната и броски кубов от d2 до d100 и d∞.",
    applicationName: "Nice Dice Together",
    keywords: ["Nice Dice Together", "игровая консоль", "код комнаты", "играть вместе"],
    openGraph: {
        title: "Nice Dice Together — игровой монитор для кубов",
        description: "Код комнаты, локальная тестовая комната и броски кубов в Nice Dice Together.",
        siteName: "Nice Dice Together",
        locale: "ru_RU",
        type: "website",
    },
    twitter: {
        card: "summary",
        title: "Nice Dice Together — игровой монитор для кубов",
        description: "Демо-комната и броски кубов от d2 до d100 и d∞.",
    },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
    return (
        <html lang="ru">
            <body>{children}</body>
        </html>
    );
}
