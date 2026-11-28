import type { Metadata } from "next";
import "./globals.css";
export const metadata:Metadata={title:"Preflight — Launch day? Check your site first.",description:"Check accessibility, SEO and social previews before launch."};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en"><body>{children}</body></html>}
