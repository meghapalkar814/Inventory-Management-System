const mongoose = require("mongoose");

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    category: { type: String, required: true },
    quantity: { type: Number, required: true },
    price: { type: Number, required: true },
    sku: { type: String, default: "" },
    reorderPoint: { type: Number, default: 5 },
    location: { type: String, default: "Main Store" },
    isOutOfStock: { type: Boolean, default: false },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Product", productSchema);