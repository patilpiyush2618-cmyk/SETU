const mongoose = require("mongoose");

const resourceSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    category: { type: String, required: true, enum: ["Relocation", "Education", "Wellness", "Benefits", "Housing", "Emergency"] },
    contactName: String,
    contactPhone: String,
    contactUrl: String,
    documentUrl: String,
    sourceName: String,
    sourceUrl: String,
    published: { type: Boolean, default: true }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Resource", resourceSchema);
