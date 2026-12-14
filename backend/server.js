const express = require("express");
const path = require("path");
const dotenv = require("dotenv");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
const http = require("http");
const { Server } = require("socket.io");
const jwt = require("jsonwebtoken");
const User = require("./models/user");
const Community = require("./models/community");
const Resource = require("./models/resource");
const Event = require("./models/event");
const { rateLimit } = require("express-rate-limit");

const connectDB = require("./config/db");
const authRoutes = require("./routes/authRoutes");
const communityRoutes = require("./routes/communityRoutes");
const supportRoutes = require("./routes/supportRoutes");
const adminRoutes = require("./routes/adminRoutes");

dotenv.config();

connectDB();

const seedSupportContent = async () => {
  try {
    const officialResources = [
      {
        title: "Ex-Servicemen and family welfare",
        description: "Access pensions, resettlement, rehabilitation, welfare schemes and grievance support through India's Department of Ex-Servicemen Welfare.",
        category: "Benefits",
        contactUrl: "https://desw.gov.in/",
        sourceName: "Department of Ex-Servicemen Welfare",
        sourceUrl: "https://desw.gov.in/"
      },
      {
        title: "Kendriya Sainik Board",
        description: "National-level welfare support for serving personnel, ex-servicemen and their families.",
        category: "Relocation",
        contactUrl: "https://ksb.gov.in/",
        sourceName: "Kendriya Sainik Board",
        sourceUrl: "https://ksb.gov.in/"
      },
      {
        title: "Tele-MANAS mental health support",
        description: "Call 14416 for free, confidential mental health counselling and support available across India.",
        category: "Emergency",
        contactPhone: "14416",
        contactUrl: "https://telemanas.mohfw.gov.in/",
        sourceName: "Tele-MANAS",
        sourceUrl: "https://telemanas.mohfw.gov.in/"
      },
      {
        title: "Ministry of Defence",
        description: "Official policies, defence organisations, grievance portals and national defence information for India.",
        category: "Benefits",
        contactUrl: "https://mod.gov.in/",
        sourceName: "Government of India - Ministry of Defence",
        sourceUrl: "https://mod.gov.in/"
      },
      {
        title: "Armed Forces Tribunal",
        description: "Official tribunal for appeals and disputes concerning service conditions and matters of the Indian armed forces.",
        category: "Benefits",
        contactUrl: "https://aft.gov.in/",
        sourceName: "Armed Forces Tribunal - Government of India",
        sourceUrl: "https://aft.gov.in/"
      },
      {
        title: "Indian Army",
        description: "Official Indian Army website for family welfare notices, recruitment, policies and department contacts.",
        category: "Benefits",
        contactUrl: "https://indianarmy.nic.in/",
        sourceName: "Indian Army",
        sourceUrl: "https://indianarmy.nic.in/"
      },
      {
        title: "National emergency response",
        description: "Call 112 for police, fire and medical emergency assistance through India's national emergency response system.",
        category: "Emergency",
        contactPhone: "112",
        contactUrl: "https://112.gov.in/",
        sourceName: "ERSS India - Ministry of Home Affairs",
        sourceUrl: "https://112.gov.in/"
      }
    ];
    for (const resource of officialResources) {
      await Resource.findOneAndUpdate({ title: resource.title }, resource, { upsert: true, new: true });
    }
  } catch (error) {
    console.error("Support content seed skipped:", error.message);
  }
};
seedSupportContent();

const app = express();

app.use(express.json({ limit: "1mb" }));
const allowedOrigins = [
  "https://patilpiyush2618-cmyk.github.io",
  "http://127.0.0.1:5173",
  "http://localhost:5173",
  ...(process.env.FRONTEND_URL ? process.env.FRONTEND_URL.split(",").map((url) => url.trim()).filter(Boolean) : [])
];
app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
    return callback(new Error("Origin is not allowed"));
  },
  credentials: true
}));
app.use(helmet());
app.use(morgan("dev"));
app.use("/uploads", express.static(path.join(__dirname, "uploads")));
app.use("/api/auth", rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false }));
app.use("/api/communities", rateLimit({ windowMs: 60 * 1000, limit: 120, standardHeaders: true, legacyHeaders: false }));
app.use("/api/auth", authRoutes);
app.use("/api/communities", communityRoutes);
app.use("/api/support", supportRoutes);
app.use("/api/admin", adminRoutes);
app.get("/api/health", (req, res) => res.json({ success: true, status: "healthy" }));

app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "SETU Indian Armed Forces Family Support API Running"
  });
});

const PORT = process.env.PORT || 5000;

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: allowedOrigins,
    methods: ["GET", "POST"]
  }
});
app.set("io", io);

io.use(async (socket, next) => {
  try {
    const token = socket.handshake.auth?.token;
    if (!token) return next(new Error("Authentication required"));
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    socket.user = await User.findById(decoded.id).select("-password");
    if (!socket.user) return next(new Error("User not found"));
    next();
  } catch (error) {
    next(new Error("Invalid or expired session"));
  }
});

io.on("connection", (socket) => {
  socket.on("join-community", async (key) => {
    const community = await Community.findOne({ key });
    if (!community) return;
    const member = community.members.some((id) => id.toString() === socket.user._id.toString());
    if (member) socket.join(key);
  });
  socket.on("leave-community", (key) => socket.leave(key));
});

app.use((req, res) => {
  res.status(404).json({ success: false, message: "Route not found" });
});

app.use((error, req, res, next) => {
  console.error(error.message);
  if (res.headersSent) return next(error);
  const status = error.status || 500;
  res.status(status).json({
    success: false,
    message: status === 500 ? "An unexpected server error occurred" : error.message
  });
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Server running on port ${PORT}`);
});