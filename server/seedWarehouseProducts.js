require("dotenv").config();
const mongoose = require("mongoose");
const Product = require("./models/product");

const warehouseProducts = [
  {
    name: "Wireless Mouse",
    category: "Electronics",
    quantity: 48,
    price: 24.99,
    sku: "MOU-2031",
    reorderPoint: 10,
    location: "Main Store",
  },
  {
    name: "USB-C Charging Cable",
    category: "Electronics",
    quantity: 95,
    price: 12.5,
    sku: "CAB-4082",
    reorderPoint: 20,
    location: "Main Store",
  },
  {
    name: "Noise-Cancelling Headset",
    category: "Electronics",
    quantity: 22,
    price: 79.99,
    sku: "HED-6150",
    reorderPoint: 8,
    location: "Electronics Shelf",
  },
  {
    name: "A4 Notebooks",
    category: "Office supplies",
    quantity: 140,
    price: 3.49,
    sku: "OFF-7724",
    reorderPoint: 25,
    location: "Supply Room",
  },
  {
    name: "Bubble Wrap Roll",
    category: "Packaging",
    quantity: 36,
    price: 18.75,
    sku: "PKG-8841",
    reorderPoint: 10,
    location: "Packing Area",
  },
];

async function seedWarehouseProducts() {
  if (!process.env.MONGO_URI) {
    throw new Error("MONGO_URI is not configured.");
  }

  await mongoose.connect(process.env.MONGO_URI);
  const results = await Promise.all(
    warehouseProducts.map((product) =>
      Product.updateOne(
        { sku: product.sku },
        { $setOnInsert: product },
        { upsert: true }
      )
    )
  );
  const addedCount = results.filter((result) => result.upsertedCount > 0).length;

  console.log(
    `Warehouse product seeding complete: added ${addedCount} new products.`
  );
}

seedWarehouseProducts()
  .catch((error) => {
    console.error("Could not seed warehouse products:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
