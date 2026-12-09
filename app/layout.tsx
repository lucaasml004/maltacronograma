import type {Metadata} from "next";
import "./globals.css";
export const metadata:Metadata={title:"Malta Roleplay | Agenda da Cidade",icons:{icon:"/icon-48.png",apple:"/apple-touch-icon.png"},description:"Eventos e assaltos da Malta Roleplay. Cronograma diário em hora de Portugal."};
export default function RootLayout({children}:Readonly<{children:React.ReactNode}>){return <html lang="pt-PT"><head><link rel="preload" href="/fonts/malta-font-1.woff2" as="font" type="font/woff2" crossOrigin="anonymous"/><link rel="preload" href="/fonts/malta-font-5.woff2" as="font" type="font/woff2" crossOrigin="anonymous"/><link rel="stylesheet" href="/fonts/fonts.css"/></head><body suppressHydrationWarning>{children}</body></html>}
