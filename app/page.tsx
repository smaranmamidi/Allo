import { ProductGrid } from "@/components/ProductGrid";

export default function HomePage() {
  return (
    <div>
      <div style={{
        padding: "48px 0 32px",
        borderBottom: "1px solid var(--border)",
        marginBottom: "40px",
      }}>
        <div style={{
          fontSize: "11px",
          fontFamily: "'IBM Plex Mono', monospace",
          color: "var(--accent)",
          letterSpacing: "0.12em",
          marginBottom: "12px",
          textTransform: "uppercase",
        }}>
          Live Inventory · Multi-Warehouse
        </div>
        <h1 style={{
          fontFamily: "'Space Grotesk', sans-serif",
          fontSize: "clamp(28px, 4vw, 48px)",
          fontWeight: "700",
          color: "var(--text)",
          letterSpacing: "-0.03em",
          lineHeight: "1.1",
          marginBottom: "12px",
        }}>
          Products &amp; Stock Levels
        </h1>
        <p style={{
          color: "var(--text-muted)",
          fontSize: "14px",
          fontFamily: "'IBM Plex Mono', monospace",
          maxWidth: "520px",
          lineHeight: "1.6",
        }}>
          Real-time availability across all warehouses. Reservations hold stock for 10 minutes while you complete checkout.
        </p>
      </div>
      <ProductGrid />
    </div>
  );
}
