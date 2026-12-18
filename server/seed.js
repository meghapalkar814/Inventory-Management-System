require("dotenv").config();
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const User = require("./models/User");

async function seedUsers() {
  try {
    await mongoose.connect(process.env.MONGO_URI);

    const password = await bcrypt.hash("Password@123", 10);

    await User.findOneAndUpdate(
      { email: "admin@inventory.com" },
      {
        name: "Inventory Admin",
        email: "admin@inventory.com",
        password,
        role: "admin",
      },
      { upsert: true, new: true }
    );

    await User.findOneAndUpdate(
      { email: "user@inventory.com" },
      {
        name: "Demo User",
        email: "user@inventory.com",
        password,
        role: "user",
      },
      { upsert: true, new: true }
    );

    console.log("Admin and user demo accounts created successfully.");
  } catch (error) {
    console.error("Could not create demo accounts:", error.message);
  } finally {
    await mongoose.disconnect();
  }
}

seedUsers();