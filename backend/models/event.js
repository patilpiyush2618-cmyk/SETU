const mongoose = require("mongoose");

const eventSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    location: { type: String, default: "Virtual" },
    startsAt: { type: Date, required: true },
    endsAt: Date,
    hostName: String,
    registrationUrl: String,
    attendees: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    published: { type: Boolean, default: true }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Event", eventSchema);
