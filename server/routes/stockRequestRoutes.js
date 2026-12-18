const express = require("express");
const mongoose = require("mongoose");
const router = express.Router();

const Notification = require("../models/Notification");
const Product = require("../models/product");
const StockRequest = require("../models/StockRequest");
const User = require("../models/User");
const UserStock = require("../models/UserStock");
const { requireAuth, requireAdmin } = require("../middleware/auth");

router.post("/", requireAuth, async (req, res) => {
  if (req.authenticatedUser.role !== "user") {
    return res.status(403).json({ message: "Only user accounts can request stock." });
  }

  const { productId, quantity, message = "" } = req.body;
  if (!mongoose.isValidObjectId(productId)) {
    return res.status(400).json({ message: "Invalid product ID." });
  }
  if (!Number.isInteger(quantity) || quantity <= 0) {
    return res.status(400).json({ message: "Quantity must be a positive integer." });
  }
  if (typeof message !== "string") {
    return res.status(400).json({ message: "Request reason must be text." });
  }

  let createdRequest;
  try {
    const product = await Product.findById(productId).lean();
    if (!product) {
      return res.status(404).json({ message: "Warehouse product not found." });
    }
    if (product.isOutOfStock || product.quantity <= 0) {
      return res.status(400).json({ message: "This product is currently out of stock." });
    }

    const user = req.authenticatedUser;
    createdRequest = await StockRequest.create({
      userId: user._id,
      userName: user.name,
      userEmail: user.email,
      productId: product._id,
      productName: product.name,
      unitPrice: Number(product.price) || 0,
      requestedQuantity: quantity,
      message: message.trim(),
      status: "pending",
    });

    try {
      await Notification.create({
        type: "stock-request",
        title: "New Stock Request",
        message: `${user.name} requested ${quantity} unit(s) of ${product.name}.`,
        userName: user.name,
        userEmail: user.email,
        recipientRole: "admin",
        read: false,
      });
    } catch (notificationError) {
      await StockRequest.deleteOne({ _id: createdRequest._id });
      throw notificationError;
    }

    return res.status(201).json({
      message: "Stock request submitted for admin review.",
      request: createdRequest,
    });
  } catch (error) {
    console.error("Create stock request error:", error);
    if (error.message === "PRODUCT_NOT_FOUND") {
      return res.status(404).json({ message: "Warehouse product not found." });
    }
    return res.status(500).json({ message: "Failed to submit stock request." });
  }
});

router.get("/mine", requireAuth, async (req, res) => {
  try {
    const requests = await StockRequest.find({ userId: req.authenticatedUser._id })
      .populate({ path: "productId", select: "price" })
      .sort({ createdAt: -1 })
      .lean();
    return res.json(
      requests.map((request) => ({
        ...request,
        unitPrice: request.unitPrice ?? request.productId?.price ?? 0,
        productId: request.productId?._id ?? request.productId,
      }))
    );
  } catch (error) {
    console.error("Get user stock requests error:", error);
    return res.status(500).json({ message: "Failed to fetch your stock requests." });
  }
});

router.get("/", requireAuth, requireAdmin, async (req, res) => {
  try {
    const requests = await StockRequest.find()
      .sort({ createdAt: -1 })
      .lean();
    return res.json(requests);
  } catch (error) {
    console.error("Get admin stock requests error:", error);
    return res.status(500).json({ message: "Failed to fetch stock requests." });
  }
});

router.patch("/:id/approve", requireAuth, requireAdmin, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid request ID." });
  }

  let claimedRequest;
  let productQuantityDeducted = false;
  let allocationUpdated = false;
  let notificationId = null;
  try {
    claimedRequest = await StockRequest.findOneAndUpdate(
      { _id: req.params.id, status: "pending" },
      { $set: { status: "processing", processedBy: req.authenticatedUser._id } },
      { new: true }
    );

    if (!claimedRequest) {
      const exists = await StockRequest.exists({ _id: req.params.id });
      return res.status(exists ? 409 : 404).json({
        message: exists ? "This request is already being processed or has been processed." : "Stock request not found.",
      });
    }

    const targetUser = await User.findById(claimedRequest.userId);
    if (!targetUser) {
      throw new Error("REQUEST_USER_NOT_FOUND");
    }

    const product = await Product.findOneAndUpdate(
      {
        _id: claimedRequest.productId,
        isOutOfStock: { $ne: true },
        quantity: { $gte: claimedRequest.requestedQuantity },
      },
      { $inc: { quantity: -claimedRequest.requestedQuantity } },
      { new: true }
    );

    if (!product) {
      const exists = await Product.exists({ _id: claimedRequest.productId });
      if (exists) {
        const currentProduct = await Product.findById(claimedRequest.productId)
          .select("isOutOfStock")
          .lean();
        throw new Error(currentProduct?.isOutOfStock ? "OUT_OF_STOCK" : "INSUFFICIENT_STOCK");
      }
      throw new Error("PRODUCT_NOT_FOUND");
    }
    productQuantityDeducted = true;

    const allocation = await UserStock.findOneAndUpdate(
      { userId: claimedRequest.userId, productId: claimedRequest.productId },
      {
        $inc: { quantity: claimedRequest.requestedQuantity },
        $set: { status: "assigned" },
        $setOnInsert: {
          userId: claimedRequest.userId,
          productId: claimedRequest.productId,
          assignedBy: req.authenticatedUser._id,
          assignedAt: new Date(),
          note: "",
        },
      },
      { new: true, upsert: true, runValidators: true }
    );
    allocationUpdated = true;

    const [notification] = await Notification.create([{
      type: "stock-request-approved",
      title: "Stock Request Approved",
      message: `Your request for ${claimedRequest.requestedQuantity} unit(s) of ${product.name} was approved.`,
      userName: targetUser.name,
      userEmail: targetUser.email,
      recipientRole: "user",
      recipientUserId: targetUser._id,
      read: false,
    }]);
    notificationId = notification._id;

    const approvedRequest = await StockRequest.findOneAndUpdate(
      { _id: claimedRequest._id, status: "processing" },
      {
        $set: {
          status: "approved",
          approvedQuantity: claimedRequest.requestedQuantity,
          processedAt: new Date(),
        },
      },
      { new: true }
    );
    if (!approvedRequest) {
      throw new Error("REQUEST_FINALIZE_FAILED");
    }

    return res.json({
      message: "Stock request approved.",
      request: approvedRequest,
      allocation,
      warehouseQuantity: product.quantity,
    });
  } catch (error) {
    console.error("Approve stock request error:", error);

    const rollbackErrors = [];
    if (notificationId) {
      try {
        await Notification.deleteOne({ _id: notificationId });
      } catch (rollbackError) {
        rollbackErrors.push(rollbackError);
      }
    }
    if (allocationUpdated) {
      try {
        const revertedAllocation = await UserStock.findOneAndUpdate(
          {
            userId: claimedRequest.userId,
            productId: claimedRequest.productId,
            quantity: { $gte: claimedRequest.requestedQuantity },
          },
          { $inc: { quantity: -claimedRequest.requestedQuantity } },
          { new: true }
        );
        if (!revertedAllocation) {
          throw new Error("Could not reverse the user stock allocation.");
        }
        if (revertedAllocation.quantity === 0) {
          await UserStock.deleteOne({ _id: revertedAllocation._id, quantity: 0 });
        }
      } catch (rollbackError) {
        rollbackErrors.push(rollbackError);
      }
    }
    if (productQuantityDeducted) {
      try {
        await Product.updateOne(
          { _id: claimedRequest.productId },
          { $inc: { quantity: claimedRequest.requestedQuantity } }
        );
      } catch (rollbackError) {
        rollbackErrors.push(rollbackError);
      }
    }
    if (claimedRequest) {
      try {
        await StockRequest.updateOne(
          { _id: claimedRequest._id, status: "processing" },
          { $set: { status: "pending", processedBy: null, processedAt: null } }
        );
      } catch (rollbackError) {
        rollbackErrors.push(rollbackError);
      }
    }

    if (rollbackErrors.length) {
      rollbackErrors.forEach((rollbackError) =>
        console.error("Stock approval rollback failed:", rollbackError)
      );
      return res.status(500).json({
        message: "Approval failed and rollback was incomplete. Admin intervention may be required.",
      });
    }
    if (error.message === "INSUFFICIENT_STOCK") {
      return res.status(400).json({ message: "Insufficient warehouse stock to approve this request." });
    }
    if (error.message === "OUT_OF_STOCK") {
      return res.status(400).json({ message: "This product is marked out of stock and cannot be approved." });
    }
    if (error.message === "PRODUCT_NOT_FOUND") {
      return res.status(404).json({ message: "The requested product no longer exists." });
    }
    if (error.message === "REQUEST_USER_NOT_FOUND") {
      return res.status(404).json({ message: "The requesting user no longer exists." });
    }
    return res.status(500).json({ message: "Failed to approve stock request." });
  }
});

router.patch("/:id/reject", requireAuth, requireAdmin, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid request ID." });
  }
  if (req.body.reason !== undefined && typeof req.body.reason !== "string") {
    return res.status(400).json({ message: "Rejection reason must be text." });
  }

  let claimedRequest;
  let notificationId = null;
  try {
    claimedRequest = await StockRequest.findOneAndUpdate(
      { _id: req.params.id, status: "pending" },
      {
        $set: {
          status: "processing",
          processedBy: req.authenticatedUser._id,
        },
      },
      { new: true }
    );

    if (!claimedRequest) {
      const exists = await StockRequest.exists({ _id: req.params.id });
      return res.status(exists ? 409 : 404).json({
        message: exists ? "This request is already being processed or has been processed." : "Stock request not found.",
      });
    }

    const user = await User.findById(claimedRequest.userId);
    if (!user) {
      throw new Error("REQUEST_USER_NOT_FOUND");
    }

    const [notification] = await Notification.create([{
      type: "stock-request-rejected",
      title: "Stock Request Rejected",
      message: req.body.reason?.trim()
        ? `Your request for ${claimedRequest.requestedQuantity} unit(s) of ${claimedRequest.productName} was rejected: ${req.body.reason.trim()}`
        : `Your request for ${claimedRequest.requestedQuantity} unit(s) of ${claimedRequest.productName} was rejected.`,
      userName: user.name,
      userEmail: user.email,
      recipientRole: "user",
      recipientUserId: user._id,
      read: false,
    }]);
    notificationId = notification._id;

    const rejectedRequest = await StockRequest.findOneAndUpdate(
      { _id: claimedRequest._id, status: "processing" },
      {
        $set: {
          status: "rejected",
          adminResponse: (req.body.reason || "").trim(),
          processedAt: new Date(),
        },
      },
      { new: true }
    );
    if (!rejectedRequest) {
      throw new Error("REQUEST_FINALIZE_FAILED");
    }

    return res.json({ message: "Stock request rejected.", request: rejectedRequest });
  } catch (error) {
    console.error("Reject stock request error:", error);
    const rollbackErrors = [];
    if (notificationId) {
      try {
        await Notification.deleteOne({ _id: notificationId });
      } catch (rollbackError) {
        rollbackErrors.push(rollbackError);
      }
    }
    if (claimedRequest) {
      try {
        await StockRequest.updateOne(
          { _id: claimedRequest._id, status: "processing" },
          { $set: { status: "pending", processedBy: null, processedAt: null } }
        );
      } catch (rollbackError) {
        rollbackErrors.push(rollbackError);
      }
    }
    if (rollbackErrors.length) {
      rollbackErrors.forEach((rollbackError) =>
        console.error("Stock rejection rollback failed:", rollbackError)
      );
      return res.status(500).json({
        message: "Rejection failed and rollback was incomplete. Admin intervention may be required.",
      });
    }
    if (error.message === "REQUEST_USER_NOT_FOUND") {
      return res.status(404).json({ message: "The requesting user no longer exists." });
    }
    return res.status(500).json({ message: "Failed to reject stock request." });
  }
});

module.exports = router;
