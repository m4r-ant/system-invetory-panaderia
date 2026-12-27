import type {Metadata} from 'next';
import './globals.css';
import './inventory-light.css';
import './owner-simple.css';
import './worker.css';
import './brand.css';
export const metadata:Metadata={title:'Universal Panadería',description:'Gestión interna de inventario y operaciones'};
// Browser extensions add attributes to <body> before React loads; this ignores only that element.
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="es"><body suppressHydrationWarning>{children}</body></html>;}
