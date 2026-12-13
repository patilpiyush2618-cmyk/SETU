const express = require("express");
const jwt = require("jsonwebtoken");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const Community = require("../models/community");
const Message = require("../models/message");
const { protect } = require("../middleware/authMiddleware");

const router = express.Router();

const uploadDir = path.join(__dirname, "..", "uploads");
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
const upload = multer({
  storage: multer.diskStorage({
    destination: uploadDir,
    filename: (req, file, callback) => {
      const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, "_");
      callback(null, `${Date.now()}-${Math.random().toString(36).slice(2)}-${safeName}`);
    }
  }),
  limits: { fileSize: 25 * 1024 * 1024 },
  fileFilter: (req, file, callback) => {
    if (file.mimetype.startsWith("image/") || file.mimetype.startsWith("audio/") ||
        file.mimetype === "application/pdf" ||
        file.mimetype.includes("word") || file.mimetype.includes("text")) {
      callback(null, true);
    } else {
      callback(new Error("Unsupported attachment type"));
    }
  }
});

const communitySeeds = [
  { key: "deployment-support", title: "Deployment Support", location: "Pan-India", tone: "sage", icon: "✦" },
  { key: "pcs-moving", title: "Posting & Relocation Circle", location: "Delhi Cantonment", tone: "gold", icon: "⌂" },
  { key: "military-spouse", title: "Armed Forces Family Circle", location: "Pune Cantonment", tone: "blue", icon: "♡" }
];

const ensureCommunities = async () => {
  for (const seed of communitySeeds) {
    await Community.findOneAndUpdate({ key: seed.key }, seed, { upsert: true, new: true });
  }
};

router.get("/", async (req, res) => {
  await ensureCommunities();
  const communities = await Community.find().lean();
  let joinedKeys = [];
  const header = req.headers.authorization || "";
  if (header.startsWith("Bearer ")) {
    try {
      const decoded = jwt.verify(header.split(" ")[1], process.env.JWT_SECRET);
      joinedKeys = communities
        .filter((community) => community.members.some((id) => id.toString() === decoded.id))
        .map((community) => community.key);
    } catch {}
  }
  res.json({
    success: true,
    joinedKeys,
    communities: communities.map((community) => {
      let isAdmin = false;
      if (header.startsWith("Bearer ")) {
        try {
          const decoded = jwt.verify(header.split(" ")[1], process.env.JWT_SECRET);
          isAdmin = (community.admins || []).some((id) => id.toString() === decoded.id);
        } catch {}
      }
      return {
        ...community,
        memberCount: community.members.length,
        isAdmin,
        admins: undefined,
        members: undefined
      };
    })
  });
});

router.post("/:key/join", protect, async (req, res) => {
  await ensureCommunities();
  let community = await Community.findOne({ key: req.params.key });
  if (!community) return res.status(404).json({ success: false, message: "Community not found" });
  const wasMember = community.members.some((id) => id.toString() === req.user._id.toString());
  if (!wasMember) community.members.push(req.user._id);
  if (community.members.length === 1 && community.admins.length === 0) {
    community.admins.push(req.user._id);
  }
  await community.save();

  res.json({
    success: true,
    community: {
      ...community.toObject(),
      memberCount: community.members.length,
      isAdmin: community.admins.some((id) => id.toString() === req.user._id.toString()),
      admins: undefined,
      members: undefined
    }
  });
});

router.post("/:key/leave", protect, async (req, res) => {
  const community = await Community.findOneAndUpdate(
    { key: req.params.key },
    { $pull: { members: req.user._id } },
    { new: true }
  );
  if (!community) return res.status(404).json({ success: false, message: "Community not found" });
  res.json({ success: true, memberCount: community.members.length });
});

router.get("/:key/messages", protect, async (req, res) => {
  const community = await Community.findOne({ key: req.params.key });
  if (!community) return res.status(404).json({ success: false, message: "Community not found" });
  if (!community.members.some((id) => id.toString() === req.user._id.toString())) {
    return res.status(403).json({ success: false, message: "Join this community to view and send messages" });
  }

  const messages = await Message.find({ community: community._id })
    .populate("sender", "name")
    .sort({ createdAt: 1 })
    .limit(100);

  res.json({
    success: true,
    messages: messages.map((message) => ({
      id: message._id,
      name: message.sender?.name || "SETU member",
      text: message.text,
      attachment: message.attachment?.url ? {
        name: message.attachment.name,
        url: `${req.protocol}://${req.get("host")}${message.attachment.url}`,
        mimeType: message.attachment.mimeType,
        size: message.attachment.size,
        kind: message.attachment.kind
      } : null,
      time: message.createdAt.toISOString(),
      mine: message.sender?._id.toString() === req.user._id.toString()
    }))
  });
});

router.post("/:key/messages", protect, async (req, res) => {
  const text = typeof req.body.text === "string" ? req.body.text.trim() : "";
  if (!text) return res.status(400).json({ success: false, message: "Message cannot be empty" });

  const community = await Community.findOne({ key: req.params.key });
  if (!community) return res.status(404).json({ success: false, message: "Community not found" });
  if (!community.members.some((id) => id.toString() === req.user._id.toString())) {
    return res.status(403).json({ success: false, message: "Join this community before posting" });
  }

  const message = await Message.create({ community: community._id, sender: req.user._id, text });
  const payload = {
    id: message._id,
    name: req.user.name,
    text: message.text,
    time: message.createdAt.toISOString(),
  };
  req.app.get("io").to(req.params.key).emit("community-message", payload);

  res.status(201).json({
    success: true,
    message: { ...payload, mine: true }
  });
});

router.post("/:key/attachments", protect, upload.single("attachment"), async (req, res) => {
  if (!req.file) return res.status(400).json({ success: false, message: "Choose an attachment" });
  const community = await Community.findOne({ key: req.params.key });
  if (!community) return res.status(404).json({ success: false, message: "Community not found" });
  if (!community.members.some((id) => id.toString() === req.user._id.toString())) {
    return res.status(403).json({ success: false, message: "Join this community before posting" });
  }

  const kind = req.file.mimetype.startsWith("audio/") ? "audio" : "file";
  const attachment = {
    name: req.file.originalname,
    url: `/uploads/${req.file.filename}`,
    mimeType: req.file.mimetype,
    size: req.file.size,
    kind
  };
  const message = await Message.create({
    community: community._id,
    sender: req.user._id,
    text: typeof req.body.text === "string" ? req.body.text.trim() : "",
    attachment
  });
  const payload = {
    id: message._id,
    name: req.user.name,
    text: message.text,
    attachment: {
      ...attachment,
      url: `${req.protocol}://${req.get("host")}${attachment.url}`
    },
    time: message.createdAt.toISOString()
  };
  req.app.get("io").to(req.params.key).emit("community-message", payload);
  res.status(201).json({ success: true, message: { ...payload, mine: true } });
});

const requireCommunityAdmin = async (req, res, next) => {
  const community = await Community.findOne({ key: req.params.key });
  if (!community) return res.status(404).json({ success: false, message: "Community not found" });
  if (!community.admins.some((id) => id.toString() === req.user._id.toString()) && req.user.role !== "admin") {
    return res.status(403).json({ success: false, message: "Community admin access required" });
  }
  req.community = community;
  next();
};

router.get("/:key/admin", protect, requireCommunityAdmin, async (req, res) => {
  await req.community.populate("members", "name email role");
  await req.community.populate("admins", "name email role");
  res.json({
    success: true,
    members: req.community.members.map((member) => ({
      id: member._id,
      name: member.name,
      email: member.email,
      role: member.role,
      isAdmin: req.community.admins.some((admin) => admin._id.toString() === member._id.toString())
    }))
  });
});

router.post("/:key/admin/promote/:memberId", protect, requireCommunityAdmin, async (req, res) => {
  if (!req.community.members.some((id) => id.toString() === req.params.memberId)) {
    return res.status(404).json({ success: false, message: "Member not found" });
  }
  req.community.admins.push(req.params.memberId);
  await req.community.save();
  res.json({ success: true, message: "Member promoted to community admin" });
});

router.post("/:key/admin/remove/:memberId", protect, requireCommunityAdmin, async (req, res) => {
  if (req.params.memberId === req.user._id.toString()) {
    return res.status(400).json({ success: false, message: "You cannot remove yourself" });
  }
  req.community.members.pull(req.params.memberId);
  req.community.admins.pull(req.params.memberId);
  await req.community.save();
  res.json({ success: true, message: "Member removed from community" });
});

router.delete("/:key/messages/:messageId", protect, requireCommunityAdmin, async (req, res) => {
  const message = await Message.findOneAndDelete({ _id: req.params.messageId, community: req.community._id });
  if (!message) return res.status(404).json({ success: false, message: "Message not found" });
  req.app.get("io").to(req.params.key).emit("community-message-deleted", req.params.messageId);
  res.json({ success: true, message: "Message removed" });
});

module.exports = router;
