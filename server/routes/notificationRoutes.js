const express = require("express");
const router = express.Router();

const Notification = require("../models/Notification");
const { requireAuth, requireAdmin } = require("../middleware/auth");

router.get("/", requireAuth, async (req, res) => {
  try {
    const query = req.authenticatedUser.role === "admin"
      ? {
          $or: [
            { recipientRole: "admin" },
            { recipientRole: { $exists: false } },
          ],
        }
      : {
          recipientRole: "user",
          recipientUserId: req.authenticatedUser._id,
        };
    const notifications = await Notification.find(query).sort({ createdAt: -1 });

    res.json(notifications);
  } catch (error) {
    console.log("Error fetching notifications:", error.message);
    res.status(500).json({
      message: "Failed to fetch notifications",
    });
  }
});

router.post("/", requireAuth, requireAdmin, async (req, res) => {
  try {
    const notification = new Notification({
      type: req.body.type || "new-user",
      title: req.body.title,
      message: req.body.message,
      userName: req.body.userName,
      userEmail: req.body.userEmail,
      recipientRole: req.body.recipientRole || "admin",
      recipientUserId: req.body.recipientUserId || null,
      read: false,
    });

    const savedNotification = await notification.save();

    res.status(201).json(savedNotification);
  } catch (error) {
    console.log("Error creating notification:", error.message);

    res.status(500).json({
      message: "Failed to create notification",
    });
  }
});

// Mark notification as read
router.put("/:id/read", requireAuth, async (req, res) => {
  try {
    const filter = req.authenticatedUser.role === "admin"
      ? {
          _id: req.params.id,
          $or: [
            { recipientRole: "admin" },
            { recipientRole: { $exists: false } },
          ],
        }
      : {
          _id: req.params.id,
          recipientRole: "user",
          recipientUserId: req.authenticatedUser._id,
        };
    const notification = await Notification.findOneAndUpdate(
      filter,
      { read: true },
      { new: true }
    );

    if (!notification) {
      return res.status(404).json({
        message: "Notification not found",
      });
    }

    res.json(notification);
  } catch (error) {
    console.log(
      "Error marking notification as read:",
      error.message
    );

    res.status(500).json({
      message: "Failed to update notification",
    });
  }
});

// Delete all notifications
router.delete("/", requireAuth, requireAdmin, async (req, res) => {
  try {
    await Notification.deleteMany({
      $or: [
        { recipientRole: "admin" },
        { recipientRole: { $exists: false } },
      ],
    });

    res.json({
      message: "All notifications deleted",
    });
  } catch (error) {
    console.log(
      "Error deleting notifications:",
      error.message
    );

    res.status(500).json({
      message: "Failed to delete notifications",
    });
  }
});

module.exports = router;