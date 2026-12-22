import type { Metadata } from "next";
import { cookies } from "next/headers";
import "./globals.css";
import AppShell from "@/components/layout/AppShell";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/session";

export const metadata: Metadata = {
  title: "Fin-Lit | AI-Powered Personal Financial Intelligence Platform",
  description:
    "Understand your money. Control your spending. Build your financial future. Production-grade financial manager, intelligent budgeting, unified passbook, and AI financial assistant tailored for India.",
};

const THEME_INIT_SCRIPT = `
(function() {
  try {
    var saved = localStorage.getItem('finlit-theme');
    var theme = (saved === 'light' || saved === 'dark') ? saved : 'dark';
    var root = document.documentElement;
    root.setAttribute('data-theme', theme);
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  } catch (e) {
    document.documentElement.setAttribute('data-theme', 'dark');
    document.documentElement.classList.add('dark');
  }
})();
`;

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const session = token ? await verifySessionToken(token) : null;

  return (
    <html lang="en" data-theme="dark" className="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-screen bg-canvas text-ink antialiased selection:bg-[var(--accent-major)] selection:text-[var(--accent-major-text)]">
        <AppShell initialAuthenticated={Boolean(session)}>{children}</AppShell>
      </body>
    </html>
  );
}
