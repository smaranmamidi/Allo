import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  try {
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

    // Already released or confirmed — idempotent
    if (reservation.status === "RELEASED" || reservation.status === "CONFIRMED") {
      return NextResponse.json(reservation);
    }

    const [released] = await prisma.$transaction([
      prisma.reservation.update({
        where: { id, status: "PENDING" },
        data: { status: "RELEASED" },
        include: {
          product: {
            select: { id: true, name: true, sku: true, price: true, imageUrl: true },
          },
          warehouse: { select: { id: true, name: true, location: true } },
        },
      }),
      prisma.stockLevel.updateMany({
        where: {
          productId: reservation.productId,
          warehouseId: reservation.warehouseId,
        },
        data: { reserved: { decrement: reservation.quantity } },
      }),
    ]);

    return NextResponse.json(released);
  } catch (error) {
    console.error(`[POST /api/reservations/${id}/release]`, error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
