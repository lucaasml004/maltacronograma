import type {Metadata} from "next";
import "./globals.css";
export const metadata:Metadata={title:"Malta Roleplay | Agenda da Cidade",description:"Eventos e assaltos da Malta Roleplay. Cronograma diário em hora de Portugal."};
export default function RootLayout({children}:Readonly<{children:React.ReactNode}>){return <html lang="pt-PT"><body>{children}</body></html>}
