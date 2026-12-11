import type {Metadata, Viewport} from "next";
import "./globals.css";
import "./immersive.css";
import "./orgs-access.css";
import "./staff.css";
import {headers} from "next/headers";
const title = "Malta Roleplay | Agenda da Cidade",
  description = "Eventos, festas e assaltos da Malta Roleplay. Cronograma diário em hora de Portugal.";
// Pré-visualização de links (Discord, WhatsApp): o og:image tem de ser absoluto; o domínio final ainda não está decidido, por isso vem do pedido.
export async function generateMetadata(): Promise<Metadata> {
  const host = (await headers()).get("host") || "localhost:3000";
  const base = new URL((/^(localhost|127.0.0.1)(:|$)/.test(host) ? "http://" : "https://") + host);
  const image = {url: "/og.jpg", width: 1200, height: 630, alt: "Malta Roleplay — Agenda da cidade"};
  return {
    metadataBase: base,
    title,
    description,
    icons: {icon: "/icon-48.png", apple: "/apple-touch-icon.png"},
    openGraph: {
      type: "website",
      locale: "pt_PT",
      siteName: "Malta Roleplay",
      title,
      description,
      images: [image],
    },
    twitter: {card: "summary_large_image", title, description, images: [image.url]},
  };
}
export const viewport: Viewport = {themeColor: "#0b0b10"};
export default function RootLayout({children}: Readonly<{children: React.ReactNode}>) {
  return (
    <html lang="pt-PT">
      <head>
        <link
          rel="preload"
          href="/fonts/malta-font-1.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        <link
          rel="preload"
          href="/fonts/malta-font-5.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        <link rel="stylesheet" href="/fonts/fonts.css" />
      </head>
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
