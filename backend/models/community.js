const mongoose = require("mongoose");

const communitySchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true },
    title: { type: String, required: true },
    location: { type: String, required: true },
    tone: { type: String, default: "sage" },
    icon: { type: String, default: "✦" },
    members: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    admins: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }]
  },
  { timestamps: true }
);

module.exports = mongoose.model("Community", communitySchema);
