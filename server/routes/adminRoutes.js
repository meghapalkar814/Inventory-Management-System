const express = require("express");
const router = express.Router();
const User = require("../models/User");
const UserStock = require("../models/UserStock");
const { requireAuth, requireAdmin } = require("../middleware/auth");

router.get("/overview", requireAuth, requireAdmin, async (req, res) => {
  try {
    const [totalUsers, activeUsers, activeSessions, stockAssignments] = await Promise.all([
      User.countDocuments({ role: "user" }),
      User.countDocuments({ role: "user", isActive: true }),
      User.find({ role: "user", isActive: true })
        .select("_id name email role isActive lastLogin")
        .sort({ lastLogin: -1, createdAt: -1 })
        .lean(),
      UserStock.find()
        .populate({ path: "userId", select: "name email role" })
        .populate({ path: "productId", select: "name sku quantity" })
        .sort({ assignedAt: -1 })
        .lean(),
    ]);

    res.json({
      totalUsers,
      activeUsers,
      stocks: stockAssignments.map((entry) => ({
        _id: entry._id,
        owner: entry.userId,
        productName: entry.productId?.name,
        sku: entry.productId?.sku || "",
        availableQuantity: entry.productId?.quantity ?? 0,
        currentQuantity: entry.quantity,
        requiredQuantity: entry.quantity,
      })),
      activeSessions: activeSessions.map((user) => ({
        _id: user._id,
        user: {
          _id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
        },
        loginAt: user.lastLogin || new Date(),
      })),
    });
  } catch (error) {
    console.error("Get admin overview error:", error);
    res.status(500).json({ message: "Failed to fetch admin overview." });
  }
});

module.exports = router;
