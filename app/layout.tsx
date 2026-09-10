import "./globals.css";
import { Toaster } from "react-hot-toast";

export const metadata = {
     title: "Sallty",
     description:
          "Schedule recurring Lightning payments to multiple recipients powered by Nostr Wallet Connect",
};

export default function RootLayout({
     children,
}: {
     children: React.ReactNode;
}) {
     return (
          <html lang="en" data-theme="light">
               <head>
                    <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
                    {/* Theme initialization script - runs before paint */}
                    <script
                         dangerouslySetInnerHTML={{
                              __html: `
                                   (function() {
                                        const theme = localStorage.getItem('theme') || 'light';
                                        document.documentElement.setAttribute('data-theme', theme);
                                   })();
                              `,
                         }}
                    />
               </head>
               <body>
                    <Toaster
                         position="bottom-center"
                         toastOptions={{
                              style: {
                                   background: "#1E293B",
                                   color: "#E2E8F0",
                                   border: "1px solid #334155",
                              },
                         }}
                    />
                    {children}
               </body>
          </html>
     );
}
