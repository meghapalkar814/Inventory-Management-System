const express = require("express");
const mongoose = require("mongoose");
const router = express.Router();
const User = require("../models/User");
const Notification = require("../models/Notification");
const bcrypt = require("bcryptjs");
const { issueSession, requireAuth, requireAdmin } = require("../middleware/auth");

// =========================
// REGISTER NEW USER
// =========================

router.post("/register", async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (
      typeof name !== "string" ||
      typeof email !== "string" ||
      typeof password !== "string" ||
      !name.trim() ||
      !email.trim() ||
      !password
    ) {
      return res.status(400).json({
        message: "All fields are required",
      });
    }

    const cleanEmail = email.trim().toLowerCase();

    const existingUser = await User.findOne({
      email: cleanEmail,
    });

    if (existingUser) {
      return res.status(400).json({
        message: "An account with this email already exists.",
      });
    }

    const newUser = new User({
      name: name.trim(),
      email: cleanEmail,
      password: await bcrypt.hash(password, 10),
      role: "user",
      isActive: true,
    });

    await newUser.save();
    await Notification.create({
      type: "new-user",
      title: "New user registered",
      message: `${newUser.name} has registered for the Inventory Management System.`,
      userName: newUser.name,
      userEmail: newUser.email,
      recipientRole: "admin",
      read: false,
    });

    res.status(201).json({
      message: "Registration successful",
      user: {
        id: newUser._id,
        name: newUser.name,
        email: newUser.email,
        role: newUser.role,
      },
    });
  } catch (error) {
    console.log("Registration error:", error);

    res.status(500).json({
      message: "Server error during registration",
    });
  }
});

// =========================
// USER LOGIN
// =========================

router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (typeof email !== "string" || typeof password !== "string") {
      return res.status(400).json({
        message: "Email and password are required.",
      });
    }

    const cleanEmail = email.trim().toLowerCase();

    const user = await User.findOne({
      email: cleanEmail,
    });

    const storedPassword = user?.password ?? "";
    const isBcryptHash = typeof storedPassword === "string" && storedPassword.startsWith("$2");
    const passwordMatches = user
      ? isBcryptHash
        ? await bcrypt.compare(password, storedPassword)
        : storedPassword === password
      : false;

    if (!user || !passwordMatches) {
      return res.status(401).json({
        message: "Incorrect email or password",
      });
    }

    if (!isBcryptHash) {
      user.password = await bcrypt.hash(password, 10);
    }

    user.lastLogin = new Date();
    user.isActive = true;
    await user.save();

    const token = issueSession(user._id);

    res.json({
      message: "Login successful",
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    console.log("Login error:", error);

    res.status(500).json({
      message: "Server error during login",
    });
  }
});

router.get("/me", requireAuth, async (req, res) => {
  res.json({
    id: req.authenticatedUser._id,
    name: req.authenticatedUser.name,
    email: req.authenticatedUser.email,
    role: req.authenticatedUser.role,
  });
});

router.patch("/me/password", requireAuth, async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  if (typeof currentPassword !== "string" || typeof newPassword !== "string") {
    return res.status(400).json({ message: "Current and new passwords are required." });
  }

  if (newPassword.length < 6) {
    return res.status(400).json({ message: "New password must contain at least 6 characters." });
  }

  try {
    const storedPassword = req.authenticatedUser.password;
    const isBcryptHash = storedPassword.startsWith("$2");
    const passwordMatches = isBcryptHash
      ? await bcrypt.compare(currentPassword, storedPassword)
      : storedPassword === currentPassword;

    if (!passwordMatches) {
      return res.status(400).json({ message: "Current password is incorrect." });
    }

    req.authenticatedUser.password = await bcrypt.hash(newPassword, 10);
    await req.authenticatedUser.save();

    return res.json({ message: "Password updated successfully." });
  } catch (error) {
    console.error("Change password error:", error);
    return res.status(500).json({ message: "Unable to update your password." });
  }
});

router.post("/logout", requireAuth, async (req, res) => {
  req.authenticatedUser.isActive = false;
  await req.authenticatedUser.save();
  res.json({ message: "Logged out successfully." });
});

// =========================
// GET ALL USERS
// =========================

router.get("/", requireAuth, requireAdmin, async (req, res) => {
  try {
    const users = await User.find({ role: "user" })
      .select("-password")
      .sort({ createdAt: -1 });

    res.json(users);
  } catch (error) {
    console.log("Get users error:", error);

    res.status(500).json({
      message: "Failed to get users",
    });
  }
});

router.get("/active", requireAuth, requireAdmin, async (req, res) => {
  try {
    const users = await User.find({
      role: "user",
      isActive: true,
    })
      .select("_id name email role isActive lastLogin createdAt")
      .sort({ lastLogin: -1, createdAt: -1 });

    res.json(users);
  } catch (error) {
    console.log("Get active users error:", error);
    res.status(500).json({ message: "Failed to fetch active users." });
  }
});

router.get("/recent-logins", requireAuth, requireAdmin, async (req, res) => {
  try {
    const now = new Date();
    const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);
    const users = await User.find({
      role: "user",
      lastLogin: { $gte: oneHourAgo, $lte: now },
    })
      .select("_id name email role isActive lastLogin")
      .sort({ lastLogin: -1 });

    res.json(users);
  } catch (error) {
    console.error("Get recent logins error:", error);
    res.status(500).json({ message: "Failed to fetch recent logins." });
  }
});

router.delete("/:id", requireAuth, requireAdmin, async (req, res) => {
  const { id } = req.params;

  if (!mongoose.isValidObjectId(id)) {
    return res.status(400).json({ message: "Invalid user ID." });
  }

  if (String(req.authenticatedUser._id) === id) {
    return res.status(403).json({
      message: "You cannot remove your own administrator account.",
    });
  }

  try {
    const removedUser = await User.findOneAndDelete({
      _id: id,
      role: "user",
    });

    if (!removedUser) {
      return res.status(404).json({
        message: "User not found or not eligible for removal.",
      });
    }

    return res.json({ message: "User removed successfully." });
  } catch (error) {
    console.error("Remove user error:", error);
    return res.status(500).json({ message: "Failed to remove user." });
  }
});

module.exports = router;