"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { v4 as uuidv4 } from "uuid";

interface StockLevel {
  id: string;
  warehouseId: string;
  totalUnits: number;
  reserved: number;
  available: number;
  warehouse: {
    id: string;
    name: string;
    location: string;
  };
}

interface Product {
  id: string;
  name: string;
  sku: string;
  description: string | null;
  price: number;
  imageUrl: string | null;
  stockLevels: StockLevel[];
}

function StockBadge({ available }: { available: number }) {
  const color =
    available === 0 ? "var(--danger)" : available <= 5 ? "var(--warning)" : "var(--success)";
  const bg =
    available === 0
      ? "rgba(239,68,68,0.1)"
      : available <= 5
      ? "rgba(245,158,11,0.1)"
      : "rgba(34,197,94,0.1)";
  const label = available === 0 ? "OUT" : available <= 5 ? `${available} left` : `${available}`;

  return (
    <span
      style={{
        fontSize: "10px",
        fontFamily: "'IBM Plex Mono', monospace",
        color,
        background: bg,
        border: `1px solid ${color}`,
        padding: "2px 6px",
        borderRadius: "3px",
        fontWeight: "600",
        letterSpacing: "0.05em",
      }}
    >
      {label}
    </span>
  );
}

function ProductCard({ product }: { product: Product }) {
  const router = useRouter();
  const [loadingWarehouse, setLoadingWarehouse] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const totalAvailable = product.stockLevels.reduce((sum, sl) => sum + sl.available, 0);

  async function handleReserve(warehouseId: string) {
    setLoadingWarehouse(warehouseId);
    setError(null);

    try {
      const idempotencyKey = uuidv4();
      const res = await fetch("/api/reservations", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": idempotencyKey,
        },
        body: JSON.stringify({
          productId: product.id,
          warehouseId,
          quantity: 1,
        }),
      });

      const data = await res.json();

      if (res.status === 201) {
        router.push(`/reservation/${data.id}`);
      } else if (res.status === 409) {
        setError(`Out of stock: ${data.error}. Available: ${data.available ?? 0}`);
      } else {
        setError(data.error ?? "Failed to reserve. Please try again.");
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoadingWarehouse(null);
    }
  }

  return (
    <div
      style={{
        background: "var(--surface)",
        border: "1px solid var(--border)",
        borderRadius: "12px",
        overflow: "hidden",
        transition: "border-color 0.2s, transform 0.2s",
        cursor: "default",
      }}
      onMouseEnter={(e) => {
        (e.currentTarget as HTMLDivElement).style.borderColor = "var(--accent)";
        (e.currentTarget as HTMLDivElement).style.transform = "translateY(-2px)";
      }}
      onMouseLeave={(e) => {
        (e.currentTarget as HTMLDivElement).style.borderColor = "var(--border)";
        (e.currentTarget as HTMLDivElement).style.transform = "translateY(0)";
      }}
    >
      {/* Product header */}
      <div
        style={{
          padding: "20px",
          borderBottom: "1px solid var(--border)",
          background: "var(--surface-2)",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          gap: "12px",
        }}
      >
        <div style={{ flex: 1, minWidth: 0 }}>
          <div
            style={{
              fontSize: "10px",
              fontFamily: "'IBM Plex Mono', monospace",
              color: "var(--accent)",
              letterSpacing: "0.08em",
              marginBottom: "6px",
              textTransform: "uppercase",
            }}
          >
            {product.sku}
          </div>
          <h2
            style={{
              fontFamily: "'Space Grotesk', sans-serif",
              fontSize: "16px",
              fontWeight: "600",
              color: "var(--text)",
              lineHeight: "1.3",
              marginBottom: "6px",
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {product.name}
          </h2>
          {product.description && (
            <p
              style={{
                fontSize: "12px",
                fontFamily: "'IBM Plex Mono', monospace",
                color: "var(--text-muted)",
                lineHeight: "1.5",
                display: "-webkit-box",
                WebkitLineClamp: 2,
                WebkitBoxOrient: "vertical",
                overflow: "hidden",
              }}
            >
              {product.description}
            </p>
          )}
        </div>
        <div style={{ textAlign: "right", flexShrink: 0 }}>
          <div
            style={{
              fontFamily: "'Space Grotesk', sans-serif",
              fontSize: "20px",
              fontWeight: "700",
              color: "var(--text)",
              letterSpacing: "-0.02em",
            }}
          >
            ₹{product.price.toLocaleString("en-IN")}
          </div>
          <div
            style={{
              fontSize: "10px",
              fontFamily: "'IBM Plex Mono', monospace",
              color:
                totalAvailable === 0
                  ? "var(--danger)"
                  : totalAvailable <= 10
                  ? "var(--warning)"
                  : "var(--text-muted)",
              marginTop: "4px",
            }}
          >
            {totalAvailable === 0
              ? "sold out"
              : `${totalAvailable} total available`}
          </div>
        </div>
      </div>

      {/* Warehouse stock list */}
      <div style={{ padding: "16px 20px" }}>
        <div
          style={{
            fontSize: "10px",
            fontFamily: "'IBM Plex Mono', monospace",
            color: "var(--text-muted)",
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            marginBottom: "10px",
          }}
        >
          Warehouse Availability
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
          {product.stockLevels.map((sl) => (
            <div
              key={sl.id}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "8px",
              }}
            >
              <div style={{ flex: 1, minWidth: 0 }}>
                <div
                  style={{
                    fontSize: "13px",
                    fontFamily: "'Space Grotesk', sans-serif",
                    fontWeight: "500",
                    color: "var(--text)",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {sl.warehouse.name}
                </div>
                <div
                  style={{
                    fontSize: "11px",
                    fontFamily: "'IBM Plex Mono', monospace",
                    color: "var(--text-muted)",
                  }}
                >
                  {sl.warehouse.location}
                </div>
              </div>
              <StockBadge available={sl.available} />
              <button
                onClick={() => handleReserve(sl.warehouse.id)}
                disabled={sl.available === 0 || loadingWarehouse !== null}
                style={{
                  padding: "6px 14px",
                  fontSize: "11px",
                  fontFamily: "'IBM Plex Mono', monospace",
                  fontWeight: "600",
                  letterSpacing: "0.04em",
                  background:
                    sl.available === 0
                      ? "transparent"
                      : loadingWarehouse === sl.warehouse.id
                      ? "var(--accent-dim)"
                      : "var(--accent)",
                  color:
                    sl.available === 0
                      ? "var(--text-muted)"
                      : "white",
                  border:
                    sl.available === 0
                      ? "1px solid var(--border)"
                      : "1px solid var(--accent)",
                  borderRadius: "6px",
                  cursor: sl.available === 0 ? "not-allowed" : "pointer",
                  transition: "all 0.15s",
                  whiteSpace: "nowrap",
                  opacity: loadingWarehouse !== null && loadingWarehouse !== sl.warehouse.id ? 0.5 : 1,
                }}
              >
                {loadingWarehouse === sl.warehouse.id
                  ? "..."
                  : sl.available === 0
                  ? "Unavail."
                  : "Reserve"}
              </button>
            </div>
          ))}
        </div>

        {error && (
          <div
            style={{
              marginTop: "12px",
              padding: "10px 14px",
              background: "var(--danger-dim)",
              border: "1px solid var(--danger)",
              borderRadius: "6px",
              fontSize: "12px",
              fontFamily: "'IBM Plex Mono', monospace",
              color: "var(--danger)",
              lineHeight: "1.4",
            }}
          >
            ⚠ {error}
          </div>
        )}
      </div>
    </div>
  );
}

export function ProductGrid() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchProducts = useCallback(async () => {
    try {
      const res = await fetch("/api/products");
      if (!res.ok) throw new Error("Failed to fetch products");
      const data = await res.json();
      setProducts(data);
    } catch {
      setError("Failed to load products. Please refresh.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProducts();
    // Refresh every 30s to get updated stock
    const interval = setInterval(fetchProducts, 30_000);
    return () => clearInterval(interval);
  }, [fetchProducts]);

  if (loading) {
    return (
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))",
          gap: "20px",
          paddingBottom: "60px",
        }}
      >
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            style={{
              background: "var(--surface)",
              border: "1px solid var(--border)",
              borderRadius: "12px",
              height: "220px",
              animation: "pulse 1.5s ease-in-out infinite",
            }}
          />
        ))}
        <style>{`
          @keyframes pulse {
            0%, 100% { opacity: 0.4; }
            50% { opacity: 0.8; }
          }
        `}</style>
      </div>
    );
  }

  if (error) {
    return (
      <div
        style={{
          padding: "40px",
          textAlign: "center",
          color: "var(--danger)",
          fontFamily: "'IBM Plex Mono', monospace",
          fontSize: "14px",
          border: "1px solid var(--danger)",
          borderRadius: "12px",
          background: "var(--danger-dim)",
        }}
      >
        {error}
      </div>
    );
  }

  return (
    <div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))",
          gap: "20px",
          paddingBottom: "60px",
        }}
      >
        {products.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>
    </div>
  );
}
