import type {Metadata} from "next";
import "./globals.css";
export const metadata:Metadata={title:"Malta Roleplay | Agenda da Cidade",icons:{icon:"/malta-symbol.png",apple:"/malta-symbol.png"},description:"Eventos e assaltos da Malta Roleplay. Cronograma diário em hora de Portugal."};
export default function RootLayout({children}:Readonly<{children:React.ReactNode}>){return <html lang="pt-PT"><head><link rel="stylesheet" href="/fonts/fonts.css"/></head><body suppressHydrationWarning>{children}</body></html>}
