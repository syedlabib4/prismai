import "./globals.css";
import "./product.css";
export const metadata = {
  title: "PrismAI · Your intelligence workspace",
  description:
    "A multi-model AI workspace for research, documents, analytics, and browser Linux desktops.",
  icons: {
    icon: [
      { url: "/favicon.svg?v=prism-01", type: "image/svg+xml" },
      { url: "/favicon-32.png?v=prism-01", sizes: "32x32", type: "image/png" },
    ],
    apple: "/apple-touch-icon.png?v=prism-01",
  },
};
const themeBootstrap = `try{var m=localStorage.getItem('prism-theme')||'system';var d=m==='dark'||m==='system'&&matchMedia('(prefers-color-scheme:dark)').matches;document.documentElement.dataset.theme=d?'dark':'light';document.documentElement.style.colorScheme=d?'dark':'light'}catch{}`;
export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootstrap }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
