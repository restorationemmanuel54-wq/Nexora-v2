import express from "express";
import http from "http";
import {Server} from "scket.io";
import mangoose from "mangoose";
import User from "./models/user.js";
import { startBot, stopBot } from "./botmanager.js";

const app = express();
const server = http.crerateServer(app);
const io = new Server(server);

app.use(express.json());
app.use(express.static("public"));

const PORT = process.env.PORT || 3000;
const MONGO_URL = process.env.MONGO_URL || "mongodb://127.0.0.1:27017/nexora";

// Connect to MongoDB
mangoose.connect(MONGO_URL, { useNewUrlParser:true, useUnifiedTopology:true})
.then(() => console.log("MongoDB connected"))
.catch(err => console.log(err));
// ------------------------
// Authorization Keys
// ------------------------
const VALID_KEYS = ["PREMIUM001", "PREMIUM002"]; // You can store in DB later
// ------------------------
// API ENDPOINTS
// ------------------------
// Register a new user
app.post("/api/register", async (req, res) => {
const { username, phoneNumber } = req.body;
try {
const user = new User({ username, phoneNumber });
await user.save();
res.json({ success: true, userId: user._id });
} catch (err) {
res.status(500).json({ success: false, error: err.message });
}
});
// Start Bot (with auth key check)
app.post("/api/start-bot", async (req, res) => {
const { userId, authKey, phoneNumber } = req.body;
if (!VALID_KEYS.includes(authKey)) return res.status(401).json({ success: false, message: "Invalid Authorization Key" });
try {
await startBot(userId, phoneNumber); // your bot start logic
await User.findByIdAndUpdate(userId, { botStatus: "online" });
res.json({ success: true, message: "Bot started!" });
} catch (err) {
res.status(500).json({ success: false, error: err.message });
}
});
// Stop Bot (with auth key check)
app.post("/api/stop-bot", async (req, res) => {
const { userId, authKey } = req.body;
if (!VALID_KEYS.includes(authKey)) return res.status(401).json({ success: false, message: "Invalid Authorization Key" });
try {
await stopBot(userId); // your bot stop logic
await User.findByIdAndUpdate(userId, { botStatus: "offline" });
res.json({ success: true, message: "Bot stopped!" });
} catch (err) {
res.status(500).json({ success: false, error: err.message });
}
});
// ------------------------
// SOCKET.IO REALTIME
// ------------------------
io.on("connection", (socket) => {
console.log("User connected:", socket.id);
// Start bot via QR login
socket.on("start-bot-qr", async (userId) => {
const user = await User.findById(userId);
if (!user) return socket.emit("error", "User not found");
await startBot(userId, null, socket); // QR login
});
// Start bot via Pairing Code login
socket.on("start-bot-code", async ({ userId, phoneNumber }) => {
const user = await User.findById(userId);
if (!user) return socket.emit("error", "User not found");
await startBot(userId, phoneNumber, socket); // Code login
});
});
// ------------------------
// SERVER START
// ------------------------
server.listen(PORT, () => console.log(`Nexora Panel running on port ${PORT}`));

