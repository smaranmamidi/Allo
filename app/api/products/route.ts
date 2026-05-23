import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { releaseExpiredReservations } from "@/lib/expiry";

export async function GET() {
  try {
    // Lazy expiry cleanup on every product list fetch
    await releaseExpiredReservations().catch(console.error);

    const products = await prisma.product.findMany({
      include: {
        stockLevels: {
          include: {
            warehouse: true,
          },
        },
      },
      orderBy: { name: "asc" },
    });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const result = products.map((product: any) => ({
      ...product,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      stockLevels: product.stockLevels.map((sl: any) => ({
        ...sl,
        available: Math.max(0, sl.totalUnits - sl.reserved),
      })),
    }));

    return NextResponse.json(result);
  } catch (error) {
    console.error("[GET /api/products]", error);
    return NextResponse.json(
      { error: "Failed to fetch products" },
      { status: 500 }
    );
  }
}
