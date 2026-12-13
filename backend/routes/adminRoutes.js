const express = require("express");
const User = require("../models/user");
const Community = require("../models/community");
const Message = require("../models/message");
const Resource = require("../models/resource");
const Event = require("../models/event");
const Announcement = require("../models/announcement");
const { protect } = require("../middleware/authMiddleware");
const { adminOnly } = require("../middleware/adminMiddleware");

const router = express.Router();
router.use(protect, adminOnly);

router.get("/dashboard", async (req, res) => {
  const [users, pendingUsers, communities, messages, resources, events, announcements] = await Promise.all([
    User.countDocuments(),
    User.countDocuments({ verificationStatus: "pending" }),
    Community.countDocuments(),
    Message.countDocuments(),
    Resource.countDocuments(),
    Event.countDocuments(),
    Announcement.countDocuments({ active: true })
  ]);
  res.json({
    success: true,
    metrics: { users, pendingUsers, communities, messages, resources, events, activeAnnouncements: announcements }
  });
});

router.get("/users", async (req, res) => {
  const users = await User.find().select("-password").sort({ createdAt: -1 }).limit(500);
  res.json({ success: true, users });
});

router.patch("/users/:id/status", async (req, res) => {
  if (!["pending", "approved", "rejected"].includes(req.body.status)) {
    return res.status(400).json({ success: false, message: "Invalid verification status" });
  }
  const user = await User.findByIdAndUpdate(req.params.id, { verificationStatus: req.body.status }, { new: true }).select("-password");
  if (!user) return res.status(404).json({ success: false, message: "User not found" });
  res.json({ success: true, user });
});

router.patch("/users/:id/role", async (req, res) => {
  if (!["spouse", "parent", "sibling", "ngo", "counsellor", "admin"].includes(req.body.role)) {
    return res.status(400).json({ success: false, message: "Invalid role" });
  }
  const user = await User.findByIdAndUpdate(req.params.id, { role: req.body.role }, { new: true }).select("-password");
  if (!user) return res.status(404).json({ success: false, message: "User not found" });
  res.json({ success: true, user });
});

router.delete("/messages/:id", async (req, res) => {
  const message = await Message.findByIdAndDelete(req.params.id);
  if (!message) return res.status(404).json({ success: false, message: "Message not found" });
  res.json({ success: true, message: "Message removed" });
});

module.exports = router;
