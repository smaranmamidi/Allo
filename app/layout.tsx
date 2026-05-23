import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Allo Inventory | Real-time Stock Reservation",
  description: "Multi-warehouse inventory and order-fulfillment platform",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600&family=Space+Grotesk:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <header style={{
          borderBottom: "1px solid var(--border)",
          backgroundColor: "var(--surface)",
          position: "sticky",
          top: 0,
          zIndex: 100,
        }}>
          <div style={{
            maxWidth: "1200px",
            margin: "0 auto",
            padding: "0 24px",
            height: "60px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}>
            <a href="/" style={{ textDecoration: "none", display: "flex", alignItems: "center", gap: "10px" }}>
              <div style={{
                width: "28px",
                height: "28px",
                background: "var(--accent)",
                borderRadius: "6px",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "14px",
                fontWeight: "700",
                color: "white",
                fontFamily: "'Space Grotesk', sans-serif",
              }}>A</div>
              <span style={{
                fontFamily: "'Space Grotesk', sans-serif",
                fontWeight: "700",
                fontSize: "18px",
                color: "var(--text)",
                letterSpacing: "-0.03em",
              }}>allo<span style={{ color: "var(--accent)" }}>.</span></span>
            </a>
            <span style={{
              fontSize: "11px",
              color: "var(--text-muted)",
              fontFamily: "'IBM Plex Mono', monospace",
              padding: "4px 10px",
              border: "1px solid var(--border)",
              borderRadius: "4px",
              letterSpacing: "0.05em",
            }}>INVENTORY PLATFORM</span>
          </div>
        </header>
        <main style={{ maxWidth: "1200px", margin: "0 auto", padding: "0 24px" }}>
          {children}
        </main>
        <footer style={{
          borderTop: "1px solid var(--border)",
          marginTop: "80px",
          padding: "24px",
          textAlign: "center",
          color: "var(--text-muted)",
          fontSize: "12px",
          fontFamily: "'IBM Plex Mono', monospace",
        }}>
          allo inventory platform — reservation-based stock management
        </footer>
      </body>
    </html>
  );
}
