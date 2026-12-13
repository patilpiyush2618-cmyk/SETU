const express = require("express");
const Resource = require("../models/resource");
const Event = require("../models/event");
const Announcement = require("../models/announcement");
const { protect } = require("../middleware/authMiddleware");
const { adminOnly } = require("../middleware/adminMiddleware");

const router = express.Router();

router.get("/resources", async (req, res) => {
  const { category, search } = req.query;
  const filter = { published: true };
  if (category) filter.category = category;
  if (search) filter.$or = [
    { title: { $regex: search, $options: "i" } },
    { description: { $regex: search, $options: "i" } }
  ];
  res.json({ success: true, resources: await Resource.find(filter).sort({ createdAt: -1 }) });
});

router.get("/events", async (req, res) => {
  res.json({
    success: true,
    events: await Event.find({ published: true, startsAt: { $gte: new Date(Date.now() - 86400000) } }).sort({ startsAt: 1 })
  });
});

router.post("/events/:id/register", protect, async (req, res) => {
  const event = await Event.findByIdAndUpdate(
    req.params.id,
    { $addToSet: { attendees: req.user._id } },
    { new: true }
  );
  if (!event) return res.status(404).json({ success: false, message: "Event not found" });
  res.json({ success: true, attendees: event.attendees.length });
});

router.get("/announcements", async (req, res) => {
  res.json({ success: true, announcements: await Announcement.find({ active: true }).sort({ createdAt: -1 }).limit(20) });
});

router.post("/resources", protect, adminOnly, async (req, res) => {
  res.status(201).json({ success: true, resource: await Resource.create(req.body) });
});

router.post("/events", protect, adminOnly, async (req, res) => {
  res.status(201).json({ success: true, event: await Event.create(req.body) });
});

router.post("/announcements", protect, adminOnly, async (req, res) => {
  res.status(201).json({
    success: true,
    announcement: await Announcement.create({ ...req.body, publishedBy: req.user._id })
  });
});

module.exports = router;
