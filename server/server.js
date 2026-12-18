const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
require("dotenv").config();

const app = express();

app.use(cors());
app.use(express.json());

// Test route
app.get("/test", (req, res) => {
  res.send("Test route is working!");
});
app.get("/notification-test",(req,res) => {
  res.json({
    message: "Notification test is working!"
  });
});

// Home route
app.get("/", (req, res) => {
  res.send("Inventory Management System Backend is running!");
});

// Product routes
const productRoutes = require("./routes/productRoutes");
app.use("/api/products", productRoutes);

const userRoutes = require("./routes/userRoutes");
app.use("/api/users", userRoutes);

const adminRoutes = require("./routes/adminRoutes");
app.use("/api/admin", adminRoutes);

const userStockRoutes = require("./routes/userStockRoutes");
app.use("/api/user-stock", userStockRoutes);

const stockRequestRoutes = require("./routes/stockRequestRoutes");
app.use("/api/stock-requests", stockRequestRoutes);

// Notification routes
const notificationRoutes = require("./routes/notificationRoutes");
app.use("/api/notifications", notificationRoutes);

app.get("/api/notifications-direct", (req, res) => {
  res.json({
    message: "Direct notification route is working!"
  });
});

console.log("Notification routes loaded successfully");

// MongoDB connection
mongoose
  .connect(process.env.MONGO_URI)
  .then(() => {
    console.log("MongoDB connected successfully");

    if (require.main === module) {
      app.listen(5000, () => {
        console.log("Server running on http://localhost:5000");
      });
    }
  })
  .catch((error) => {
    console.log("MongoDB connection failed:", error.message);
  });

module.exports = app;