import { prisma } from "./prisma";

/**
 * Release all expired pending reservations and return freed stock.
 * Called by: cron job, or lazily on reads.
 */
export async function releaseExpiredReservations(): Promise<number> {
  const now = new Date();

  // Find all expired pending reservations
  const expired = await prisma.reservation.findMany({
    where: {
      status: "PENDING",
      expiresAt: { lt: now },
    },
  });

  if (expired.length === 0) return 0;

  // Process in a transaction: update statuses + decrement reserved counts
  await prisma.$transaction(async (tx) => {
    // Mark all as RELEASED
    await tx.reservation.updateMany({
      where: {
        id: { in: expired.map((r) => r.id) },
        status: "PENDING",
        expiresAt: { lt: now },
      },
      data: { status: "RELEASED" },
    });

    // Group by product+warehouse to batch the stock updates
    const stockUpdates = new Map<
      string,
      { productId: string; warehouseId: string; quantity: number }
    >();

    for (const r of expired) {
      const key = `${r.productId}:${r.warehouseId}`;
      const existing = stockUpdates.get(key);
      if (existing) {
        existing.quantity += r.quantity;
      } else {
        stockUpdates.set(key, {
          productId: r.productId,
          warehouseId: r.warehouseId,
          quantity: r.quantity,
        });
      }
    }

    // Decrement reserved for each affected stock level
    for (const update of stockUpdates.values()) {
      await tx.stockLevel.updateMany({
        where: {
          productId: update.productId,
          warehouseId: update.warehouseId,
        },
        data: {
          reserved: { decrement: update.quantity },
        },
      });
    }
  });

  return expired.length;
}

/**
 * Check if a specific reservation is expired and release it lazily.
 */
export async function lazilyReleaseIfExpired(
  reservationId: string
): Promise<boolean> {
  const reservation = await prisma.reservation.findUnique({
    where: { id: reservationId },
  });

  if (
    !reservation ||
    reservation.status !== "PENDING" ||
    reservation.expiresAt > new Date()
  ) {
    return false;
  }

  // Release it
  await prisma.$transaction(async (tx) => {
    await tx.reservation.update({
      where: { id: reservationId, status: "PENDING" },
      data: { status: "RELEASED" },
    });

    await tx.stockLevel.updateMany({
      where: {
        productId: reservation.productId,
        warehouseId: reservation.warehouseId,
      },
      data: { reserved: { decrement: reservation.quantity } },
    });
  });

  return true;
}
