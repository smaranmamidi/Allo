import { z } from "zod";

export const ReserveSchema = z.object({
  productId: z.string().uuid("Invalid product ID"),
  warehouseId: z.string().uuid("Invalid warehouse ID"),
  quantity: z.number().int().positive("Quantity must be a positive integer"),
});

export type ReserveInput = z.infer<typeof ReserveSchema>;

export const ReservationStatusSchema = z.enum([
  "PENDING",
  "CONFIRMED",
  "RELEASED",
]);

export type ReservationStatus = z.infer<typeof ReservationStatusSchema>;

export const ProductSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  sku: z.string(),
  description: z.string().nullable(),
  price: z.number(),
  imageUrl: z.string().nullable(),
  stockLevels: z.array(
    z.object({
      id: z.string(),
      warehouseId: z.string(),
      totalUnits: z.number(),
      reserved: z.number(),
      available: z.number(),
      warehouse: z.object({
        id: z.string(),
        name: z.string(),
        location: z.string(),
      }),
    })
  ),
});

export type ProductWithStock = z.infer<typeof ProductSchema>;

export const ReservationSchema = z.object({
  id: z.string().uuid(),
  productId: z.string().uuid(),
  warehouseId: z.string().uuid(),
  quantity: z.number(),
  status: ReservationStatusSchema,
  expiresAt: z.string(),
  createdAt: z.string(),
  product: z.object({
    id: z.string(),
    name: z.string(),
    sku: z.string(),
    price: z.number(),
    imageUrl: z.string().nullable(),
  }),
  warehouse: z.object({
    id: z.string(),
    name: z.string(),
    location: z.string(),
  }),
});

export type ReservationWithDetails = z.infer<typeof ReservationSchema>;
