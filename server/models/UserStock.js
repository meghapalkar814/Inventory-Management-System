const mongoose = require("mongoose");

const userStockSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: true,
      index: true,
    },
    quantity: {
      type: Number,
      required: true,
      min: 1,
      default: 1,
    },
    note: {
      type: String,
      default: "",
      trim: true,
    },
    assignedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    assignedAt: {
      type: Date,
      default: Date.now,
    },
    status: {
      type: String,
      enum: ["assigned", "fulfilled", "cancelled"],
      default: "assigned",
    },
  },
  { timestamps: true }
);

userStockSchema.index({ userId: 1, productId: 1 }, { unique: true });

module.exports = mongoose.model("UserStock", userStockSchema);
