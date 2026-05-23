import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { withLock } from "@/lib/lock";
import {
  getIdempotencyKey,
  getIdempotencyRecord,
  setIdempotencyRecord,
} from "@/lib/idempotency";
import { ReserveSchema } from "@/lib/schemas";

const RESERVATION_EXPIRY_MINUTES = parseInt(
  process.env.RESERVATION_EXPIRY_MINUTES ?? "10",
  10
);

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    // Validate input
    const parsed = ReserveSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid request", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { productId, warehouseId, quantity } = parsed.data;

    // Idempotency check
    const idempotencyKey = getIdempotencyKey(request);
    if (idempotencyKey) {
      const cached = await getIdempotencyRecord(
        idempotencyKey,
        "POST:/api/reservations"
      );
      if (cached) {
        return NextResponse.json(cached.body, {
          status: cached.statusCode,
          headers: { "X-Idempotency-Replayed": "true" },
        });
      }
    }

    // Use distributed lock per product+warehouse to prevent race conditions
    const lockKey = `reservation:${productId}:${warehouseId}`;

    const { statusCode, body: responseBody } = await withLock(
      lockKey,
      async () => {
        // Inside lock: re-read stock atomically
        const stockLevel = await prisma.stockLevel.findUnique({
          where: {
            productId_warehouseId: { productId, warehouseId },
          },
        });

        if (!stockLevel) {
          return {
            statusCode: 404,
            body: {
              error: "Product not found in this warehouse",
            },
          };
        }

        const available = stockLevel.totalUnits - stockLevel.reserved;

        if (available < quantity) {
          return {
            statusCode: 409,
            body: {
              error: "Insufficient stock",
              available,
              requested: quantity,
            },
          };
        }

        const expiresAt = new Date(
          Date.now() + RESERVATION_EXPIRY_MINUTES * 60 * 1000
        );

        // Atomically increment reserved + create reservation
        const [reservation] = await prisma.$transaction([
          prisma.reservation.create({
            data: {
              productId,
              warehouseId,
              quantity,
              status: "PENDING",
              expiresAt,
            },
            include: {
              product: {
                select: {
                  id: true,
                  name: true,
                  sku: true,
                  price: true,
                  imageUrl: true,
                },
              },
              warehouse: {
                select: { id: true, name: true, location: true },
              },
            },
          }),
          prisma.stockLevel.update({
            where: {
              productId_warehouseId: { productId, warehouseId },
            },
            data: { reserved: { increment: quantity } },
          }),
        ]);

        return { statusCode: 201, body: reservation };
      },
      { maxRetries: 3, retryDelayMs: 50 }
    );

    // Cache for idempotency
    if (idempotencyKey && statusCode === 201) {
      await setIdempotencyRecord(idempotencyKey, "POST:/api/reservations", {
        statusCode,
        body: responseBody,
      }).catch(console.error);
    }

    return NextResponse.json(responseBody, { status: statusCode });
  } catch (error) {
    console.error("[POST /api/reservations]", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
