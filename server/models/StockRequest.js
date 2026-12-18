const mongoose = require("mongoose");

const stockRequestSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    userName: { type: String, required: true },
    userEmail: { type: String, required: true },
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: true,
      index: true,
    },
    productName: { type: String, required: true },
    unitPrice: { type: Number, required: true, min: 0 },
    requestedQuantity: { type: Number, required: true, min: 1 },
    message: { type: String, default: "", trim: true },
    status: {
      type: String,
      enum: ["pending", "processing", "approved", "rejected"],
      default: "pending",
      index: true,
    },
    approvedQuantity: { type: Number, default: null, min: 0 },
    adminResponse: { type: String, default: "", trim: true },
    processedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    processedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

stockRequestSchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model("StockRequest", stockRequestSchema);
