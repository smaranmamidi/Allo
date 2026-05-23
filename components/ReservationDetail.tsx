"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { v4 as uuidv4 } from "uuid";

interface ReservationData {
  id: string;
  productId: string;
  warehouseId: string;
  quantity: number;
  status: "PENDING" | "CONFIRMED" | "RELEASED";
  expiresAt: string;
  createdAt: string;
  product: {
    id: string;
    name: string;
    sku: string;
    price: number;
    imageUrl: string | null;
  };
  warehouse: {
    id: string;
    name: string;
    location: string;
  };
}

function Countdown({ expiresAt, onExpired }: { expiresAt: string; onExpired: () => void }) {
  const [secondsLeft, setSecondsLeft] = useState<number>(() => {
    return Math.max(0, Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000));
  });
  const expiredRef = useRef(false);

  useEffect(() => {
    if (secondsLeft <= 0) {
      if (!expiredRef.current) {
        expiredRef.current = true;
        onExpired();
      }
      return;
    }

    const interval = setInterval(() => {
      const remaining = Math.max(
        0,
        Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000)
      );
      setSecondsLeft(remaining);

      if (remaining <= 0 && !expiredRef.current) {
        expiredRef.current = true;
        clearInterval(interval);
        onExpired();
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [expiresAt, onExpired]);

  const minutes = Math.floor(secondsLeft / 60);
  const seconds = secondsLeft % 60;
  const pct = Math.max(
    0,
    (secondsLeft / Math.max(1, Math.floor((new Date(expiresAt).getTime() - Date.now() + secondsLeft * 1000) / 1000))) * 100
  );
  const totalSeconds = 10 * 60;
  const progress = (secondsLeft / totalSeconds) * 100;

  const color =
    secondsLeft <= 60
      ? "var(--danger)"
      : secondsLeft <= 180
      ? "var(--warning)"
      : "var(--accent)";

  return (
    <div style={{ textAlign: "center" }}>
      <div
        style={{
          fontSize: "52px",
          fontFamily: "'IBM Plex Mono', monospace",
          fontWeight: "600",
          color,
          letterSpacing: "-0.02em",
          lineHeight: "1",
          marginBottom: "12px",
          transition: "color 0.5s",
        }}
      >
        {String(minutes).padStart(2, "0")}:{String(seconds).padStart(2, "0")}
      </div>
      <div
        style={{
          height: "4px",
          background: "var(--surface-2)",
          borderRadius: "2px",
          overflow: "hidden",
          marginBottom: "8px",
        }}
      >
        <div
          style={{
            height: "100%",
            width: `${progress}%`,
            background: color,
            transition: "width 1s linear, background 0.5s",
            borderRadius: "2px",
          }}
        />
      </div>
      <div
        style={{
          fontSize: "11px",
          fontFamily: "'IBM Plex Mono', monospace",
          color: "var(--text-muted)",
          letterSpacing: "0.06em",
          textTransform: "uppercase",
        }}
      >
        {secondsLeft <= 0
          ? "RESERVATION EXPIRED"
          : "HOLD EXPIRES IN"}
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: ReservationData["status"] }) {
  const config = {
    PENDING: { label: "PENDING", color: "var(--accent)", bg: "var(--accent-dim)" },
    CONFIRMED: { label: "CONFIRMED", color: "var(--success)", bg: "rgba(34,197,94,0.1)" },
    RELEASED: { label: "RELEASED", color: "var(--danger)", bg: "var(--danger-dim)" },
  };
  const { label, color, bg } = config[status];

  return (
    <span
      style={{
        fontSize: "11px",
        fontFamily: "'IBM Plex Mono', monospace",
        fontWeight: "600",
        letterSpacing: "0.08em",
        color,
        background: bg,
        border: `1px solid ${color}`,
        padding: "3px 10px",
        borderRadius: "4px",
      }}
    >
      {label}
    </span>
  );
}

export function ReservationDetail({ reservationId }: { reservationId: string }) {
  const router = useRouter();
  const [reservation, setReservation] = useState<ReservationData | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<"confirm" | "release" | null>(null);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const fetchReservation = useCallback(async () => {
    try {
      const res = await fetch(`/api/reservations/${reservationId}`);
      if (!res.ok) {
        if (res.status === 404) {
          setFetchError("Reservation not found.");
        } else {
          setFetchError("Failed to load reservation.");
        }
        return;
      }
      const data = await res.json();
      setReservation(data);
      setFetchError(null);
    } catch {
      setFetchError("Network error. Please refresh.");
    } finally {
      setLoading(false);
    }
  }, [reservationId]);

  useEffect(() => {
    fetchReservation();
  }, [fetchReservation]);

  const handleConfirm = async () => {
    setActionLoading("confirm");
    setActionError(null);
    try {
      const idempotencyKey = uuidv4();
      const res = await fetch(`/api/reservations/${reservationId}/confirm`, {
        method: "POST",
        headers: { "Idempotency-Key": idempotencyKey },
      });
      const data = await res.json();

      if (res.ok) {
        setReservation(data);
      } else if (res.status === 410) {
        setActionError("⏱ This reservation expired before payment was completed. Your hold has been released.");
        await fetchReservation();
      } else {
        setActionError(data.error ?? "Failed to confirm. Please try again.");
      }
    } catch {
      setActionError("Network error. Please try again.");
    } finally {
      setActionLoading(null);
    }
  };

  const handleRelease = async () => {
    setActionLoading("release");
    setActionError(null);
    try {
      const res = await fetch(`/api/reservations/${reservationId}/release`, {
        method: "POST",
      });
      const data = await res.json();

      if (res.ok) {
        setReservation(data);
      } else {
        setActionError(data.error ?? "Failed to cancel. Please try again.");
      }
    } catch {
      setActionError("Network error. Please try again.");
    } finally {
      setActionLoading(null);
    }
  };

  const handleExpired = useCallback(async () => {
    await fetchReservation();
  }, [fetchReservation]);

  if (loading) {
    return (
      <div style={{ padding: "80px 0", textAlign: "center", color: "var(--text-muted)", fontFamily: "'IBM Plex Mono', monospace", fontSize: "13px" }}>
        Loading reservation...
      </div>
    );
  }

  if (fetchError || !reservation) {
    return (
      <div style={{ padding: "60px 0" }}>
        <div style={{
          padding: "24px",
          background: "var(--danger-dim)",
          border: "1px solid var(--danger)",
          borderRadius: "12px",
          color: "var(--danger)",
          fontFamily: "'IBM Plex Mono', monospace",
          fontSize: "13px",
          textAlign: "center",
          marginBottom: "20px",
        }}>
          {fetchError ?? "Reservation not found."}
        </div>
        <div style={{ textAlign: "center" }}>
          <button onClick={() => router.push("/")} style={{
            padding: "10px 24px",
            background: "var(--accent)",
            color: "white",
            border: "none",
            borderRadius: "8px",
            fontFamily: "'IBM Plex Mono', monospace",
            fontSize: "13px",
            cursor: "pointer",
          }}>
            ← Back to Products
          </button>
        </div>
      </div>
    );
  }

  const isPending = reservation.status === "PENDING";
  const isExpired = isPending && new Date(reservation.expiresAt) < new Date();

  return (
    <div style={{ padding: "40px 0 60px", maxWidth: "600px", margin: "0 auto" }}>
      {/* Breadcrumb */}
      <div style={{ marginBottom: "32px" }}>
        <button
          onClick={() => router.push("/")}
          style={{
            background: "none",
            border: "none",
            color: "var(--text-muted)",
            fontFamily: "'IBM Plex Mono', monospace",
            fontSize: "12px",
            cursor: "pointer",
            padding: 0,
            display: "flex",
            alignItems: "center",
            gap: "6px",
            letterSpacing: "0.04em",
          }}
        >
          ← Products
        </button>
      </div>

      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "32px", flexWrap: "wrap", gap: "12px" }}>
        <div>
          <div style={{
            fontSize: "10px",
            fontFamily: "'IBM Plex Mono', monospace",
            color: "var(--text-muted)",
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            marginBottom: "6px",
          }}>
            Reservation #{reservation.id.slice(0, 8).toUpperCase()}
          </div>
          <h1 style={{
            fontFamily: "'Space Grotesk', sans-serif",
            fontSize: "26px",
            fontWeight: "700",
            color: "var(--text)",
            letterSpacing: "-0.03em",
          }}>
            Checkout
          </h1>
        </div>
        <StatusBadge status={reservation.status} />
      </div>

      {/* Countdown — only for pending reservations */}
      {isPending && !isExpired && (
        <div style={{
          padding: "28px",
          background: "var(--surface)",
          border: "1px solid var(--border)",
          borderRadius: "12px",
          marginBottom: "24px",
        }}>
          <Countdown expiresAt={reservation.expiresAt} onExpired={handleExpired} />
        </div>
      )}

      {/* Expired warning */}
      {(reservation.status === "RELEASED" || isExpired) && (
        <div style={{
          padding: "16px",
          background: "var(--danger-dim)",
          border: "1px solid var(--danger)",
          borderRadius: "8px",
          marginBottom: "24px",
          fontFamily: "'IBM Plex Mono', monospace",
          fontSize: "13px",
          color: "var(--danger)",
          lineHeight: "1.5",
        }}>
          {reservation.status === "CONFIRMED"
            ? "✓ Payment confirmed and stock permanently decremented."
            : "⏱ This reservation has been released. The stock is available again for other customers."}
        </div>
      )}

      {/* Confirmed banner */}
      {reservation.status === "CONFIRMED" && (
        <div style={{
          padding: "16px",
          background: "rgba(34,197,94,0.1)",
          border: "1px solid var(--success)",
          borderRadius: "8px",
          marginBottom: "24px",
          fontFamily: "'IBM Plex Mono', monospace",
          fontSize: "13px",
          color: "var(--success)",
          lineHeight: "1.5",
        }}>
          ✓ Order confirmed. Stock permanently decremented from {reservation.warehouse.name}.
        </div>
      )}

      {/* Product details */}
      <div style={{
        background: "var(--surface)",
        border: "1px solid var(--border)",
        borderRadius: "12px",
        overflow: "hidden",
        marginBottom: "24px",
      }}>
        <div style={{ padding: "20px", borderBottom: "1px solid var(--border)", background: "var(--surface-2)" }}>
          <div style={{
            fontSize: "10px",
            fontFamily: "'IBM Plex Mono', monospace",
            color: "var(--text-muted)",
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            marginBottom: "12px",
          }}>
            Order Summary
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
            <div>
              <div style={{
                fontFamily: "'Space Grotesk', sans-serif",
                fontSize: "18px",
                fontWeight: "600",
                color: "var(--text)",
                letterSpacing: "-0.02em",
                marginBottom: "4px",
              }}>
                {reservation.product.name}
              </div>
              <div style={{
                fontSize: "11px",
                fontFamily: "'IBM Plex Mono', monospace",
                color: "var(--accent)",
                letterSpacing: "0.06em",
              }}>
                SKU: {reservation.product.sku}
              </div>
            </div>
            <div style={{
              fontFamily: "'Space Grotesk', sans-serif",
              fontSize: "22px",
              fontWeight: "700",
              color: "var(--text)",
              letterSpacing: "-0.02em",
            }}>
              ₹{reservation.product.price.toLocaleString("en-IN")}
            </div>
          </div>
        </div>
        <div style={{ padding: "16px 20px", display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
          <div>
            <div style={{
              fontSize: "10px",
              fontFamily: "'IBM Plex Mono', monospace",
              color: "var(--text-muted)",
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              marginBottom: "4px",
            }}>Warehouse</div>
            <div style={{
              fontSize: "13px",
              fontFamily: "'Space Grotesk', sans-serif",
              fontWeight: "500",
              color: "var(--text)",
            }}>{reservation.warehouse.name}</div>
            <div style={{
              fontSize: "11px",
              fontFamily: "'IBM Plex Mono', monospace",
              color: "var(--text-muted)",
            }}>{reservation.warehouse.location}</div>
          </div>
          <div>
            <div style={{
              fontSize: "10px",
              fontFamily: "'IBM Plex Mono', monospace",
              color: "var(--text-muted)",
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              marginBottom: "4px",
            }}>Quantity</div>
            <div style={{
              fontSize: "13px",
              fontFamily: "'Space Grotesk', sans-serif",
              fontWeight: "500",
              color: "var(--text)",
            }}>{reservation.quantity} unit{reservation.quantity > 1 ? "s" : ""}</div>
          </div>
          <div>
            <div style={{
              fontSize: "10px",
              fontFamily: "'IBM Plex Mono', monospace",
              color: "var(--text-muted)",
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              marginBottom: "4px",
            }}>Reserved at</div>
            <div style={{
              fontSize: "12px",
              fontFamily: "'IBM Plex Mono', monospace",
              color: "var(--text)",
            }}>{new Date(reservation.createdAt).toLocaleTimeString()}</div>
          </div>
          <div>
            <div style={{
              fontSize: "10px",
              fontFamily: "'IBM Plex Mono', monospace",
              color: "var(--text-muted)",
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              marginBottom: "4px",
            }}>Expires at</div>
            <div style={{
              fontSize: "12px",
              fontFamily: "'IBM Plex Mono', monospace",
              color: "var(--text)",
            }}>{new Date(reservation.expiresAt).toLocaleTimeString()}</div>
          </div>
        </div>
        <div style={{ padding: "12px 20px", borderTop: "1px solid var(--border)", background: "var(--surface-2)", display: "flex", justifyContent: "space-between" }}>
          <span style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: "12px", color: "var(--text-muted)" }}>Total</span>
          <span style={{
            fontFamily: "'Space Grotesk', sans-serif",
            fontSize: "18px",
            fontWeight: "700",
            color: "var(--text)",
            letterSpacing: "-0.02em",
          }}>₹{(reservation.product.price * reservation.quantity).toLocaleString("en-IN")}</span>
        </div>
      </div>

      {/* Action error */}
      {actionError && (
        <div style={{
          padding: "14px",
          background: "var(--danger-dim)",
          border: "1px solid var(--danger)",
          borderRadius: "8px",
          marginBottom: "16px",
          fontFamily: "'IBM Plex Mono', monospace",
          fontSize: "12px",
          color: "var(--danger)",
          lineHeight: "1.5",
        }}>
          {actionError}
        </div>
      )}

      {/* CTA buttons */}
      {isPending && !isExpired && (
        <div style={{ display: "flex", gap: "12px" }}>
          <button
            onClick={handleConfirm}
            disabled={actionLoading !== null}
            style={{
              flex: 1,
              padding: "14px 24px",
              background: actionLoading === "confirm" ? "var(--accent-dim)" : "var(--accent)",
              color: "white",
              border: "1px solid var(--accent)",
              borderRadius: "8px",
              fontFamily: "'Space Grotesk', sans-serif",
              fontWeight: "600",
              fontSize: "15px",
              cursor: actionLoading !== null ? "not-allowed" : "pointer",
              transition: "all 0.15s",
              letterSpacing: "-0.01em",
            }}
          >
            {actionLoading === "confirm" ? "Processing..." : "✓ Confirm Purchase"}
          </button>
          <button
            onClick={handleRelease}
            disabled={actionLoading !== null}
            style={{
              padding: "14px 20px",
              background: "transparent",
              color: "var(--text-muted)",
              border: "1px solid var(--border)",
              borderRadius: "8px",
              fontFamily: "'IBM Plex Mono', monospace",
              fontSize: "13px",
              cursor: actionLoading !== null ? "not-allowed" : "pointer",
              transition: "all 0.15s",
              whiteSpace: "nowrap",
            }}
            onMouseEnter={(e) => {
              (e.currentTarget as HTMLButtonElement).style.borderColor = "var(--danger)";
              (e.currentTarget as HTMLButtonElement).style.color = "var(--danger)";
            }}
            onMouseLeave={(e) => {
              (e.currentTarget as HTMLButtonElement).style.borderColor = "var(--border)";
              (e.currentTarget as HTMLButtonElement).style.color = "var(--text-muted)";
            }}
          >
            {actionLoading === "release" ? "..." : "Cancel"}
          </button>
        </div>
      )}

      {/* Back to products when done */}
      {(reservation.status === "CONFIRMED" || reservation.status === "RELEASED") && (
        <button
          onClick={() => router.push("/")}
          style={{
            width: "100%",
            padding: "14px 24px",
            background: "transparent",
            color: "var(--accent)",
            border: "1px solid var(--accent)",
            borderRadius: "8px",
            fontFamily: "'IBM Plex Mono', monospace",
            fontSize: "13px",
            cursor: "pointer",
            letterSpacing: "0.04em",
            transition: "all 0.15s",
          }}
        >
          ← Back to Products
        </button>
      )}
    </div>
  );
}
