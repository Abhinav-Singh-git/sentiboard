const path = require('path');
// This forces Node to look in the exact folder where server.js is located
require('dotenv').config({ path: path.resolve(__dirname, '.env') });

const express = require('express');
const mongoose = require('mongoose');
const Sentiment = require('sentiment');
const cors = require('cors');

const app = express();
const sentiment = new Sentiment();

// --- DEBUGGING LOGS ---
console.log("--- System Check ---");
console.log("1. Folder:", __dirname);
// This will show if the variable is being read or if it's a naming issue
console.log("2. MONGO_URI detected:", process.env.MONGO_URI ? "YES ✅" : "NO ❌");
if (!process.env.MONGO_URI) {
    console.log("   TIP: Check if your .env file has 'MONGO_URI=' (no spaces)");
}
console.log("--------------------");

app.use(cors());
app.use(express.json());

// --- DATABASE CONNECTION ---
const uri = process.env.MONGO_URI;

if (uri) {
    mongoose.connect(uri)
        .then(() => console.log("✅ Successfully connected to MongoDB Atlas Cloud"))
        .catch(err => console.error("❌ Atlas Connection Error:", err));
} else {
    console.error("❌ CRITICAL ERROR: Connection string is undefined. Server cannot start.");
    // In a real BCA project, you'd handle this more gracefully, but for now, we stop.
}

// --- DATA SCHEMA & MODEL ---
const AnalysisSchema = new mongoose.Schema({
    text: String,
    score: Number,
    label: String,
    date: { type: Date, default: Date.now }
});

const Analysis = mongoose.model('Analysis', AnalysisSchema);

// --- API ROUTES ---

// 1. Analyze Sentiment and Save to Atlas
app.post('/analyze', async (req, res) => {
    try {
        const { text } = req.body;
        if (!text) return res.status(400).json({ error: "Text is required" });

        const result = sentiment.analyze(text);
        const label = result.score > 0 ? 'Positive' : result.score < 0 ? 'Negative' : 'Neutral';

        const newEntry = new Analysis({
            text: text,
            score: result.score,
            label: label
        });

        await newEntry.save();
        res.json(newEntry);
    } catch (err) {
        console.error("Save Error:", err);
        res.status(500).json({ error: "Server failed to save data" });
    }
});

// 2. Fetch History for the Chart
app.get('/history', async (req, res) => {
    try {
        // Fetch last 10 records, newest first, then reverse for the chart
        const history = await Analysis.find().sort({ date: -1 }).limit(10);
        res.json(history.reverse());
    } catch (err) {
        res.status(500).json({ error: "Failed to fetch history" });
    }
});

// --- START SERVER ---
const PORT = 5000;
app.listen(PORT, () => {
    console.log(`🚀 Server is running on http://localhost:${PORT}`);
});