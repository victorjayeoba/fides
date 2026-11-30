import { SITE_URL } from "@/lib/format";

// Every figure on the landing page's illustrations comes from here (FIDES.md §3: Tunde sells, Ada buys).
// These are drawings of the product, captioned "Illustration" wherever they appear. Live data never comes from here.

export const tunde = {
  name: "tunde.qie",
  address: "0x9f3a2c41b7e0d5a86f1c3e9b20d47a5e1b6c8c21",
  bond6: "100000000",
  locked6: "40000000",
  free6: "60000000",
  since: 1_788_220_800, // Sep 2026
  delivered: 48,
  claimed: 0,
  about: "Sneakers, bags and ankara. Lagos.",
};

/** Sample product photos in public/products (Unsplash License, see CREDITS.md there). */
export const PRODUCT_PHOTOS = [
  { file: "sneakers-white.jpg", label: "White sneakers" },
  { file: "sneakers-canvas.jpg", label: "Canvas sneakers" },
  { file: "leather-handbag.jpg", label: "Leather handbag" },
  { file: "sandals.jpg", label: "Sandals" },
  { file: "ankara-two-piece.jpg", label: "Ankara two-piece" },
  { file: "beaded-kente-bag.jpg", label: "Beaded kente bag" },
  { file: "ankara-dress.jpg", label: "Ankara dress" },
  { file: "ankara-fabric.jpg", label: "Ankara fabric" },
] as const;

export const listings = [
  { id: 7, title: "Air Max 90, size 42", price6: "40000000", window: 7 * 86_400, image: "/products/sneakers-white.jpg" },
  { id: 8, title: "Ankara two-piece", price6: "55000000", window: 7 * 86_400, image: "/products/ankara-two-piece.jpg" },
  { id: 9, title: "Beaded kente bag", price6: "18000000", window: 3 * 86_400, image: "/products/beaded-kente-bag.jpg" },
];

export const order = {
  id: 12,
  title: "Air Max 90, size 42",
  image: "/products/sneakers-white.jpg",
  amount6: "40000000",
  fee6: "400000",
  /** Seconds left in the illustration's countdown. */
  leftSeconds: 4 * 86_400 + 4 * 3_600 + 11 * 60 + 8,
  code: "K7QM-3XRP-W2HD-9FBN",
  qr: `${SITE_URL}/o/12#c=K7QM3XRPW2HD9FBN`,
};

/** "See a live seller →" target. Set NEXT_PUBLIC_DEMO_SELLER to a real seller's .qie name or address. */
export const DEMO_SELLER_HREF = `/s/${process.env.NEXT_PUBLIC_DEMO_SELLER ?? "tunde.qie"}`;
