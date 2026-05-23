import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  getIdempotencyKey,
  getIdempotencyRecord,
  setIdempotencyRecord,
} from "@/lib/idempotency";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  try {
    // Idempotency check
    const idempotencyKey = getIdempotencyKey(request);
    if (idempotencyKey) {
      const cached = await getIdempotencyRecord(
        idempotencyKey,
        `POST:/api/reservations/${id}/confirm`
      );
      if (cached) {
        return NextResponse.json(cached.body, {
          status: cached.statusCode,
          headers: { "X-Idempotency-Replayed": "true" },
        });
      }
    }

    const reservation = await prisma.reservation.findUnique({
      where: { id },
      include: {
        product: {
          select: { id: true, name: true, sku: true, price: true, imageUrl: true },
        },
        warehouse: { select: { id: true, name: true, location: true } },
      },
    });

    if (!reservation) {
      return NextResponse.json(
        { error: "Reservation not found" },
        { status: 404 }
      );
    }

    // Already confirmed — idempotent return
    if (reservation.status === "CONFIRMED") {
      return NextResponse.json(reservation, { status: 200 });
    }

    if (reservation.status === "RELEASED") {
      return NextResponse.json(
        { error: "Reservation has already been released" },
        { status: 410 }
      );
    }

    // Check expiry
    if (reservation.expiresAt < new Date()) {
      // Release stock lazily
      await prisma.$transaction([
        prisma.reservation.update({
          where: { id, status: "PENDING" },
          data: { status: "RELEASED" },
        }),
        prisma.stockLevel.updateMany({
          where: {
            productId: reservation.productId,
            warehouseId: reservation.warehouseId,
          },
          data: { reserved: { decrement: reservation.quantity } },
        }),
      ]);

      const responseBody = { error: "Reservation has expired" };

      if (idempotencyKey) {
        await setIdempotencyRecord(
          idempotencyKey,
          `POST:/api/reservations/${id}/confirm`,
          { statusCode: 410, body: responseBody }
        ).catch(console.error);
      }

      return NextResponse.json(responseBody, { status: 410 });
    }

    // Confirm: mark CONFIRMED and decrement total stock (reserved was already decremented from available)
    const [confirmed] = await prisma.$transaction([
      prisma.reservation.update({
        where: { id, status: "PENDING" },
        data: { status: "CONFIRMED" },
        include: {
          product: {
            select: { id: true, name: true, sku: true, price: true, imageUrl: true },
          },
          warehouse: { select: { id: true, name: true, location: true } },
        },
      }),
      // Permanently remove the units: decrement both totalUnits and reserved
      prisma.stockLevel.updateMany({
        where: {
          productId: reservation.productId,
          warehouseId: reservation.warehouseId,
        },
        data: {
          totalUnits: { decrement: reservation.quantity },
          reserved: { decrement: reservation.quantity },
        },
      }),
    ]);

    if (idempotencyKey) {
      await setIdempotencyRecord(
        idempotencyKey,
        `POST:/api/reservations/${id}/confirm`,
        { statusCode: 200, body: confirmed }
      ).catch(console.error);
    }

    return NextResponse.json(confirmed);
  } catch (error) {
    console.error(`[POST /api/reservations/${id}/confirm]`, error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
