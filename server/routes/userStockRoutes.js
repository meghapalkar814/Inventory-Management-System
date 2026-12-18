const express = require("express");
const mongoose = require("mongoose");
const router = express.Router();

const Product = require("../models/product");
const User = require("../models/User");
const UserStock = require("../models/UserStock");
const Notification = require("../models/Notification");
const { requireAuth, requireAdmin } = require("../middleware/auth");

router.get("/", requireAuth, async (req, res) => {
  try {
    const userId = req.authenticatedUser._id;
    const stocks = await UserStock.find({ userId })
      .populate({ path: "productId", select: "name category quantity price sku location isOutOfStock" })
      .sort({ assignedAt: -1 });

    const response = stocks.map((entry) => {
      const product = entry.productId || {};
      return {
        _id: entry._id,
        productId: product._id,
        productName: product.name,
        category: product.category,
        sku: product.sku,
        price: product.price,
        location: product.location,
        isOutOfStock: product.isOutOfStock ?? false,
        quantity: entry.quantity,
        note: entry.note,
        assignedAt: entry.assignedAt,
        status: entry.status,
        currentQuantity: entry.quantity,
        requiredQuantity: entry.quantity,
        availableQuantity: product.quantity ?? 0,
      };
    });

    res.json(response);
  } catch (error) {
    console.error("Get user stock error:", error);
    res.status(500).json({ message: "Failed to fetch assigned products." });
  }
});

router.get("/for-user/:userId", requireAuth, requireAdmin, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.userId)) {
    return res.status(400).json({ message: "Invalid user ID." });
  }

  try {
    const allocations = await UserStock.find({
      userId: req.params.userId,
      status: "assigned",
    })
      .select("productId quantity")
      .lean();
    return res.json(
      allocations.map((entry) => ({
        productId: String(entry.productId),
        quantity: entry.quantity,
      }))
    );
  } catch (error) {
    console.error("Get user allocation summary error:", error);
    return res.status(500).json({ message: "Failed to fetch the user's assigned stock." });
  }
});

router.get("/summary", requireAuth, requireAdmin, async (req, res) => {
  try {
    const allocations = await UserStock.aggregate([
      { $match: { status: "assigned" } },
      {
        $group: {
          _id: "$productId",
          quantity: { $sum: "$quantity" },
        },
      },
    ]);

    res.json(
      allocations.map((allocation) => ({
        productId: String(allocation._id),
        quantity: allocation.quantity,
      }))
    );
  } catch (error) {
    console.error("Get user stock summary error:", error);
    res.status(500).json({ message: "Failed to fetch allocated stock summary." });
  }
});

router.get("/team-summary", requireAuth, requireAdmin, async (req, res) => {
  try {
    const allocations = await UserStock.aggregate([
      { $match: { status: "assigned" } },
      {
        $lookup: {
          from: Product.collection.name,
          localField: "productId",
          foreignField: "_id",
          as: "product",
        },
      },
      {
        $unwind: {
          path: "$product",
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $group: {
          _id: "$userId",
          quantity: { $sum: "$quantity" },
          lowStockProductCount: {
            $sum: {
              $cond: [
                {
                  $lte: [
                    "$quantity",
                    { $ifNull: ["$product.reorderPoint", 5] },
                  ],
                },
                1,
                0,
              ],
            },
          },
        },
      },
    ]);

    return res.json(
      allocations.map((allocation) => ({
        userId: String(allocation._id),
        quantity: allocation.quantity,
        lowStockProductCount: allocation.lowStockProductCount,
      }))
    );
  } catch (error) {
    console.error("Get team stock summary error:", error);
    return res.status(500).json({ message: "Failed to fetch team stock summary." });
  }
});

router.post("/adjust", requireAuth, requireAdmin, async (req, res) => {
  const { userId, productId, delta } = req.body;

  if (!mongoose.isValidObjectId(userId) || !mongoose.isValidObjectId(productId)) {
    return res.status(400).json({ message: "Invalid user or product ID." });
  }
  if (!Number.isInteger(delta) || delta === 0) {
    return res.status(400).json({ message: "Quantity adjustment must be a non-zero integer." });
  }

  let allocationUpdated = false;
  let productQuantityUpdated = false;
  let allocation;
  let product;
  let notificationId;

  try {
    const targetUser = await User.findOne({ _id: userId, role: "user" });
    if (!targetUser) {
      return res.status(404).json({ message: "User not found." });
    }

    if (delta > 0) {
      product = await Product.findOneAndUpdate(
        { _id: productId, isOutOfStock: { $ne: true }, quantity: { $gte: delta } },
        { $inc: { quantity: -delta } },
        { new: true }
      );
      if (!product) {
        const existingProduct = await Product.findById(productId).select("isOutOfStock").lean();
        return res.status(existingProduct ? 400 : 404).json({
          message: !existingProduct
            ? "Product not found."
            : existingProduct.isOutOfStock
              ? "Product is marked out of stock."
              : "Insufficient warehouse stock.",
        });
      }
      productQuantityUpdated = true;

      allocation = await UserStock.findOneAndUpdate(
        { userId, productId },
        {
          $inc: { quantity: delta },
          $set: { status: "assigned", assignedBy: req.authenticatedUser._id },
          $setOnInsert: { userId, productId },
        },
        {
          new: true,
          upsert: true,
          runValidators: true,
          setDefaultsOnInsert: false,
        }
      );
    } else {
      const amount = Math.abs(delta);
      allocation = await UserStock.findOneAndUpdate(
        { userId, productId, status: "assigned", quantity: { $gte: amount } },
        { $inc: { quantity: -amount } },
        { new: true }
      );
      if (!allocation) {
        return res.status(400).json({
          message: "The selected user does not have enough assigned stock to remove.",
        });
      }
      allocationUpdated = true;

      product = await Product.findByIdAndUpdate(
        productId,
        { $inc: { quantity: amount } },
        { new: true }
      );
      if (!product) {
        throw new Error("PRODUCT_NOT_FOUND");
      }
      productQuantityUpdated = true;
    }

    allocationUpdated = true;
    const amount = Math.abs(delta);
    const notification = await Notification.create({
      type: delta > 0 ? "product-assigned" : "product-returned",
      title: delta > 0 ? "Additional Stock Assigned" : "Stock Returned",
      message: delta > 0
        ? `${req.authenticatedUser.name} assigned ${amount} additional unit(s) of ${product.name} to you.`
        : `${req.authenticatedUser.name} returned ${amount} unit(s) of ${product.name} from your assigned stock.`,
      userName: targetUser.name,
      userEmail: targetUser.email,
      recipientRole: "user",
      recipientUserId: targetUser._id,
      read: false,
    });
    notificationId = notification._id;

    if (allocation.quantity === 0) {
      await UserStock.deleteOne({ _id: allocation._id, quantity: 0 });
    }

    return res.json({
      message: delta > 0 ? "Stock assigned to user." : "Assigned stock returned to warehouse.",
      assignedQuantity: Math.max(allocation.quantity, 0),
      warehouseQuantity: product.quantity,
    });
  } catch (error) {
    console.error("Adjust user stock error:", error);
    const rollbackErrors = [];

    if (notificationId) {
      try {
        await Notification.deleteOne({ _id: notificationId });
      } catch (rollbackError) {
        rollbackErrors.push(rollbackError);
      }
    }

    if (allocationUpdated && allocation) {
      try {
        if (delta > 0) {
          const reversed = await UserStock.findOneAndUpdate(
            { userId, productId, quantity: { $gte: delta } },
            { $inc: { quantity: -delta } },
            { new: true }
          );
          if (!reversed) {
            throw new Error("Could not reverse the assigned quantity.");
          }
          if (reversed.quantity === 0) {
            await UserStock.deleteOne({ _id: reversed._id, quantity: 0 });
          }
        } else {
          await UserStock.findOneAndUpdate(
            { userId, productId },
            {
              $inc: { quantity: Math.abs(delta) },
              $set: { status: "assigned" },
              $setOnInsert: { userId, productId, assignedBy: req.authenticatedUser._id },
            },
            { upsert: true, runValidators: true, setDefaultsOnInsert: false }
          );
        }
      } catch (rollbackError) {
        rollbackErrors.push(rollbackError);
      }
    }

    if (productQuantityUpdated) {
      try {
        await Product.updateOne({ _id: productId }, { $inc: { quantity: delta } });
      } catch (rollbackError) {
        rollbackErrors.push(rollbackError);
      }
    }

    if (rollbackErrors.length) {
      rollbackErrors.forEach((rollbackError) =>
        console.error("User stock adjustment rollback failed:", rollbackError)
      );
      return res.status(500).json({
        message: "Stock adjustment failed and rollback was incomplete. Admin intervention may be required.",
      });
    }
    if (error.message === "PRODUCT_NOT_FOUND") {
      return res.status(404).json({ message: "Product not found." });
    }
    return res.status(500).json({ message: "Failed to adjust assigned stock." });
  }
});

router.post("/assign", requireAuth, requireAdmin, async (req, res) => {
  let productDeducted = false;
  let assignment;
  let notificationId;

  try {
    const { userId, productId, quantity, note } = req.body;

    if (!mongoose.isValidObjectId(userId) || !mongoose.isValidObjectId(productId)) {
      return res.status(400).json({ message: "Invalid user or product ID." });
    }

    if (!Number.isInteger(quantity) || quantity <= 0) {
      return res.status(400).json({ message: "Quantity must be a positive integer." });
    }

    const targetUser = await User.findById(userId);
    if (!targetUser || targetUser.role !== "user") {
      return res.status(400).json({ message: "Target user is not eligible." });
    }

    const existingProduct = await Product.findById(productId).lean();
    if (!existingProduct) {
      return res.status(404).json({ message: "Product not found." });
    }

    const product = await Product.findOneAndUpdate(
      { _id: productId, isOutOfStock: { $ne: true }, quantity: { $gte: quantity } },
      { $inc: { quantity: -quantity } },
      { new: true }
    );
    if (!product) {
      const currentProduct = await Product.findById(productId).select("isOutOfStock").lean();
      return res.status(currentProduct ? 400 : 404).json({
        message: !currentProduct
          ? "Product not found."
          : currentProduct.isOutOfStock
            ? "Product is marked out of stock."
            : "Insufficient stock available for this assignment.",
      });
    }
    productDeducted = true;

    assignment = await UserStock.findOneAndUpdate(
      { userId, productId },
      {
        $inc: { quantity },
        $set: {
          status: "assigned",
          assignedBy: req.authenticatedUser._id,
          assignedAt: new Date(),
          ...(typeof note === "string" && note.trim() ? { note: note.trim() } : {}),
        },
        $setOnInsert: { userId, productId },
      },
      {
        new: true,
        upsert: true,
        runValidators: true,
        setDefaultsOnInsert: false,
      }
    );

    const notification = await Notification.create({
      type: "product-assigned",
      title: "Product Assigned",
      message: `${req.authenticatedUser.name} assigned ${quantity} unit(s) of ${product.name} to you.`,
      userName: targetUser.name,
      userEmail: targetUser.email,
      recipientRole: "user",
      recipientUserId: targetUser._id,
      read: false,
    });
    notificationId = notification._id;

    return res.status(201).json({
      message: `Assigned ${quantity} unit(s) of ${product.name} to ${targetUser.name}.`,
      assignment,
    });
  } catch (error) {
    console.error("Assign product error:", error);

    const rollbackErrors = [];
    if (notificationId) {
      try {
        await Notification.deleteOne({ _id: notificationId });
      } catch (rollbackError) {
        rollbackErrors.push(rollbackError);
      }
    }
    if (assignment) {
      try {
        const reversed = await UserStock.findOneAndUpdate(
          {
            _id: assignment._id,
            quantity: { $gte: req.body.quantity },
          },
          { $inc: { quantity: -req.body.quantity } },
          { new: true }
        );
        if (!reversed) {
          throw new Error("Could not reverse the assigned stock quantity.");
        }
        if (reversed.quantity === 0) {
          await UserStock.deleteOne({ _id: reversed._id, quantity: 0 });
        }
      } catch (rollbackError) {
        rollbackErrors.push(rollbackError);
      }
    }
    if (productDeducted) {
      try {
        await Product.updateOne({ _id: req.body.productId }, { $inc: { quantity: req.body.quantity } });
      } catch (rollbackError) {
        rollbackErrors.push(rollbackError);
      }
    }
    if (rollbackErrors.length) {
      rollbackErrors.forEach((rollbackError) =>
        console.error("Product assignment rollback failed:", rollbackError)
      );
      return res.status(500).json({
        message: "Assignment failed and rollback was incomplete. Admin intervention may be required.",
      });
    }
    return res.status(500).json({ message: "Failed to assign the product." });
  }
});

module.exports = router;
