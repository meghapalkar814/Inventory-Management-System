const express = require("express");
const mongoose = require("mongoose");
const router = express.Router();
const Product = require("../models/product");
const { requireAuth, requireAdmin } = require("../middleware/auth");

router.get("/", requireAuth, async (req, res) => {
  try {
    const products = await Product.find().sort({ createdAt: -1 });
    res.json(products);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/", requireAuth, requireAdmin, async (req, res) => {
  try {
    const { name, category, quantity, price, sku, reorderPoint, location } = req.body;

    if (!name || !category || quantity === undefined || price === undefined) {
      return res.status(400).json({ message: "Name, category, quantity, and price are required." });
    }

    const product = new Product({
      name: String(name).trim(),
      category: String(category).trim(),
      quantity: Number(quantity),
      price: Number(price),
      sku: sku ? String(sku).trim() : undefined,
      reorderPoint: reorderPoint !== undefined ? Number(reorderPoint) : 5,
      location: location ? String(location).trim() : "Main Store",
    });

    await product.save();
    res.status(201).json(product);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.patch("/:id", requireAuth, requireAdmin, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid product ID." });
  }

  const { name, category, quantity, price, sku } = req.body;
  if (
    typeof name !== "string" ||
    !name.trim() ||
    typeof category !== "string" ||
    !category.trim() ||
    !Number.isFinite(quantity) ||
    quantity < 0 ||
    !Number.isFinite(price) ||
    price < 0 ||
    (sku !== undefined && typeof sku !== "string")
  ) {
    return res.status(400).json({ message: "Valid name, category, quantity, and price are required." });
  }

  try {
    const product = await Product.findByIdAndUpdate(
      req.params.id,
      {
        $set: {
          name: name.trim(),
          category: category.trim(),
          quantity,
          price,
          sku: sku?.trim() || "",
        },
      },
      { new: true, runValidators: true }
    );
    if (!product) {
      return res.status(404).json({ message: "Product not found." });
    }

    return res.json(product);
  } catch (error) {
    console.error("Update warehouse product error:", error);
    return res.status(500).json({ message: "Failed to update warehouse product." });
  }
});

router.patch("/:id/out-of-stock", requireAuth, requireAdmin, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid product ID." });
  }
  if (typeof req.body.isOutOfStock !== "boolean") {
    return res.status(400).json({ message: "Out-of-stock status must be true or false." });
  }

  try {
    const product = await Product.findByIdAndUpdate(
      req.params.id,
      { $set: { isOutOfStock: req.body.isOutOfStock } },
      { new: true, runValidators: true }
    );
    if (!product) {
      return res.status(404).json({ message: "Product not found." });
    }

    return res.json(product);
  } catch (error) {
    console.error("Update product stock status error:", error);
    return res.status(500).json({ message: "Failed to update product stock status." });
  }
});

router.delete("/:id", requireAuth, requireAdmin, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid product ID." });
    }

    const deleted = await Product.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ message: "Product not found." });
    }

    res.json({ message: "Deleted successfully" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;