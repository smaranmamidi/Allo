import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("🌱 Seeding database...");

  // Create warehouses
  const warehouses = await Promise.all([
    prisma.warehouse.upsert({
      where: { id: "wh-mumbai-001" },
      update: {},
      create: {
        id: "wh-mumbai-001",
        name: "Mumbai Central",
        location: "Andheri East, Mumbai",
      },
    }),
    prisma.warehouse.upsert({
      where: { id: "wh-delhi-001" },
      update: {},
      create: {
        id: "wh-delhi-001",
        name: "Delhi NCR Hub",
        location: "Gurugram, Haryana",
      },
    }),
    prisma.warehouse.upsert({
      where: { id: "wh-bangalore-001" },
      update: {},
      create: {
        id: "wh-bangalore-001",
        name: "Bangalore South",
        location: "Electronic City, Bangalore",
      },
    }),
  ]);

  console.log(`✅ Created ${warehouses.length} warehouses`);

  // Create products
  const products = await Promise.all([
    prisma.product.upsert({
      where: { sku: "TSHIRT-BLK-M" },
      update: {},
      create: {
        id: "prod-001",
        name: "Classic Black T-Shirt",
        sku: "TSHIRT-BLK-M",
        description:
          "100% organic cotton, unisex fit. A wardrobe essential that never goes out of style.",
        price: 899,
        imageUrl: null,
      },
    }),
    prisma.product.upsert({
      where: { sku: "SNEAKER-WHT-42" },
      update: {},
      create: {
        id: "prod-002",
        name: "Urban Runner Sneakers",
        sku: "SNEAKER-WHT-42",
        description:
          "Lightweight mesh upper with responsive foam sole. Perfect for city streets.",
        price: 3499,
        imageUrl: null,
      },
    }),
    prisma.product.upsert({
      where: { sku: "BACKPACK-GRY-L" },
      update: {},
      create: {
        id: "prod-003",
        name: "Commuter Backpack",
        sku: "BACKPACK-GRY-L",
        description:
          "30L capacity with laptop compartment and USB charging port. Water-resistant.",
        price: 2299,
        imageUrl: null,
      },
    }),
    prisma.product.upsert({
      where: { sku: "WATCH-SMRTV2" },
      update: {},
      create: {
        id: "prod-004",
        name: "SmartWatch Pro V2",
        sku: "WATCH-SMRTV2",
        description:
          "Health tracking, GPS, 5-day battery. Works with Android and iOS.",
        price: 8999,
        imageUrl: null,
      },
    }),
    prisma.product.upsert({
      where: { sku: "HEADPHONE-WL" },
      update: {},
      create: {
        id: "prod-005",
        name: "Wireless Noise-Cancelling Headphones",
        sku: "HEADPHONE-WL",
        description:
          "40hr battery, 30dB ANC, foldable design. Premium sound at every frequency.",
        price: 5999,
        imageUrl: null,
      },
    }),
    prisma.product.upsert({
      where: { sku: "BOTTLE-SS-750" },
      update: {},
      create: {
        id: "prod-006",
        name: "Insulated Steel Bottle",
        sku: "BOTTLE-SS-750",
        description:
          "750ml double-wall vacuum insulated. Keeps hot 12hr, cold 24hr.",
        price: 699,
        imageUrl: null,
      },
    }),
  ]);

  console.log(`✅ Created ${products.length} products`);

  // Create stock levels per product per warehouse
  const stockData = [
    // Classic Black T-Shirt — high availability everywhere
    { productId: "prod-001", warehouseId: "wh-mumbai-001", totalUnits: 50, reserved: 2 },
    { productId: "prod-001", warehouseId: "wh-delhi-001", totalUnits: 35, reserved: 0 },
    { productId: "prod-001", warehouseId: "wh-bangalore-001", totalUnits: 40, reserved: 1 },

    // Urban Runner Sneakers — limited stock to showcase scarcity
    { productId: "prod-002", warehouseId: "wh-mumbai-001", totalUnits: 8, reserved: 0 },
    { productId: "prod-002", warehouseId: "wh-delhi-001", totalUnits: 3, reserved: 0 },
    { productId: "prod-002", warehouseId: "wh-bangalore-001", totalUnits: 12, reserved: 0 },

    // Commuter Backpack
    { productId: "prod-003", warehouseId: "wh-mumbai-001", totalUnits: 20, reserved: 0 },
    { productId: "prod-003", warehouseId: "wh-delhi-001", totalUnits: 15, reserved: 0 },
    { productId: "prod-003", warehouseId: "wh-bangalore-001", totalUnits: 5, reserved: 0 },

    // SmartWatch — very limited, perfect for race condition demo
    { productId: "prod-004", warehouseId: "wh-mumbai-001", totalUnits: 2, reserved: 0 },
    { productId: "prod-004", warehouseId: "wh-delhi-001", totalUnits: 1, reserved: 0 },
    { productId: "prod-004", warehouseId: "wh-bangalore-001", totalUnits: 4, reserved: 0 },

    // Headphones
    { productId: "prod-005", warehouseId: "wh-mumbai-001", totalUnits: 10, reserved: 0 },
    { productId: "prod-005", warehouseId: "wh-delhi-001", totalUnits: 7, reserved: 0 },
    { productId: "prod-005", warehouseId: "wh-bangalore-001", totalUnits: 6, reserved: 0 },

    // Steel Bottle — high stock
    { productId: "prod-006", warehouseId: "wh-mumbai-001", totalUnits: 100, reserved: 0 },
    { productId: "prod-006", warehouseId: "wh-delhi-001", totalUnits: 80, reserved: 0 },
    { productId: "prod-006", warehouseId: "wh-bangalore-001", totalUnits: 90, reserved: 0 },
  ];

  for (const sl of stockData) {
    await prisma.stockLevel.upsert({
      where: {
        productId_warehouseId: {
          productId: sl.productId,
          warehouseId: sl.warehouseId,
        },
      },
      update: { totalUnits: sl.totalUnits, reserved: sl.reserved },
      create: sl,
    });
  }

  console.log(`✅ Created ${stockData.length} stock levels`);
  console.log("🎉 Database seeded successfully!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
