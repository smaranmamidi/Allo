import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { lazilyReleaseIfExpired } from "@/lib/expiry";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  try {
    // Lazily release if expired before returning
    await lazilyReleaseIfExpired(id).catch(console.error);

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

    return NextResponse.json(reservation);
  } catch (error) {
    console.error(`[GET /api/reservations/${id}]`, error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
