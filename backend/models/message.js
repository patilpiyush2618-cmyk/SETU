const mongoose = require("mongoose");

const messageSchema = new mongoose.Schema(
  {
    community: { type: mongoose.Schema.Types.ObjectId, ref: "Community", required: true },
    sender: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    text: { type: String, default: "", trim: true, maxlength: 2000 },
    attachment: {
      name: String,
      url: String,
      mimeType: String,
      size: Number,
      kind: { type: String, enum: ["file", "audio"] }
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Message", messageSchema);
