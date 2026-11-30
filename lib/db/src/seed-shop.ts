import { db, productsTable } from "./index";

async function seedShop() {
  // Mark all existing products as non-shop (large projects)
  await db.update(productsTable).set({ isShopItem: false });

  const items = [
    {
      name: "Iron Door Knocker — Fleur de Lis",
      sku: "IT-SHOP-KNOCKER-FLEUR",
      category: "Decorative",
      material: "Solid Iron",
      finish: "Powder Coated Black",
      style: "Classic Ornamental",
      price: 65,
      description: "Hand-forged fleur de lis door knocker. Heavy cast iron, powder coated black. Universal fit for wood or steel doors.",
      specs: '8" H x 4" W · 2.5 lbs',
      imageUrls: ["/images/railing-classic-01.webp"],
      isCustom: false,
      isFeatured: false,
      isShopItem: true,
    },
    {
      name: "Wrought Iron Wall Hook Set (3-Pack)",
      sku: "IT-SHOP-WALL-HOOK-3PK",
      category: "Decorative",
      material: "Solid Iron",
      finish: "Matte Bronze",
      style: "Industrial",
      price: 45,
      description: "Set of 3 hand-forged wall hooks with a natural matte bronze finish. Perfect for entryways, mudrooms, or outdoor use.",
      specs: '5" projection · rated 25 lbs each',
      imageUrls: ["/images/railing-exterior-aluminum.jpg"],
      isCustom: false,
      isFeatured: false,
      isShopItem: true,
    },
    {
      name: "Iron Candle Holder — Taper Pair",
      sku: "IT-SHOP-CANDLE-TAPER-PAIR",
      category: "Decorative",
      material: "Solid Iron",
      finish: "Raw / Clear Coat",
      style: "Mediterranean",
      price: 55,
      description: "Pair of hand-hammered iron taper candle holders. Sold as a set. Each holds a standard 7/8\" taper candle.",
      specs: '12" H · Fits 7/8" tapers',
      imageUrls: ["/images/railing-ornamental-01.jpg"],
      isCustom: false,
      isFeatured: false,
      isShopItem: true,
    },
    {
      name: "Iron Shelf Bracket Pair — Scroll Design",
      sku: "IT-SHOP-SHELF-BRACKET-SCROLL",
      category: "Decorative",
      material: "Solid Iron",
      finish: "Powder Coated Black",
      style: "Classic Ornamental",
      price: 38,
      description: "Decorative scroll shelf brackets, sold as a pair. Fits 8–10\" deep shelves. Each bracket includes mounting hardware.",
      specs: '8" L x 6" H · rated 75 lbs/pair',
      imageUrls: ["/images/railing-classic-01.webp"],
      isCustom: false,
      isFeatured: false,
      isShopItem: true,
    },
    {
      name: "Iron Address Number — Per Digit",
      sku: "IT-SHOP-ADDRESS-NUMBER",
      category: "Decorative",
      material: "Solid Iron",
      finish: "Powder Coated Black",
      style: "Modern Minimalist",
      price: 18,
      description: "Bold hand-forged iron address number, sold individually. Available in 0-9. Easy mount with included lag screw.",
      specs: '4" H · ½" projection',
      imageUrls: ["/images/railing-exterior-aluminum.jpg"],
      isCustom: false,
      isFeatured: false,
      isShopItem: true,
    },
    {
      name: "Iron Boot Scraper — Classic Scroll",
      sku: "IT-SHOP-BOOT-SCRAPER",
      category: "Decorative",
      material: "Solid Iron",
      finish: "Raw / Clear Coat",
      style: "Classic Ornamental",
      price: 72,
      description: "Heavy duty cast iron boot scraper with traditional scroll base. Stake directly into ground or mount to concrete pad.",
      specs: '11" W x 9" H · 4.5 lbs',
      imageUrls: ["/images/railing-ornamental-01.jpg"],
      isCustom: false,
      isFeatured: false,
      isShopItem: true,
    },
    {
      name: "Iron Plant Hanger — Wall Bracket",
      sku: "IT-SHOP-PLANT-HANGER",
      category: "Decorative",
      material: "Solid Iron",
      finish: "Powder Coated Black",
      style: "Mediterranean",
      price: 42,
      description: "Single arm wall-mounted iron plant hanger with decorative curl. Holds up to 30 lbs. Includes wall anchors.",
      specs: '10" arm · max 10" pot diameter',
      imageUrls: ["/images/railing-classic-01.webp"],
      isCustom: false,
      isFeatured: false,
      isShopItem: true,
    },
    {
      name: "Iron Towel Ring — Industrial Style",
      sku: "IT-SHOP-TOWEL-RING",
      category: "Decorative",
      material: "Solid Iron",
      finish: "Matte Bronze",
      style: "Industrial",
      price: 35,
      description: "Sturdy hand-forged iron towel ring with an exposed-weld industrial finish. Standard wall mount, includes hardware.",
      specs: '6" ring diameter · 3" projection',
      imageUrls: ["/images/railing-exterior-aluminum.jpg"],
      isCustom: false,
      isFeatured: false,
      isShopItem: true,
    },
  ];

  for (const item of items) {
    await db.insert(productsTable).values(item).onConflictDoNothing();
  }

  const all = await db.select().from(productsTable);
  console.log(`Total products: ${all.length}, shop items: ${all.filter((p) => p.isShopItem).length}`);
  process.exit(0);
}

seedShop().catch((e) => { console.error(e); process.exit(1); });
