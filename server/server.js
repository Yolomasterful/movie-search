/* ======================================================
    Lab 10 - server.js starter
====================================================== */

// ==========================================
// 1. Imports, middleware, and file paths
// ========================================== 

require("dotenv").config();

const express = require("express");
const mongoose = require("mongoose");
const bcrypt = require("bcrypt");
const session = require("express-session");
const cors = require("cors");

const User = require("./models/User");
const WatchlistItem = require("./models/WatchlistItem");

const app = express();
const PORT = process.env.PORT || 3001;

app.use(express.json());

app.use(
    cors({
        origin: ["http://localhost:5173", "http://127.0.0.1:5173"],
        credentials: true,
    })
);

app.use(
    session({
        secret: "cmpt315_lab10_secret",
        resave: false,
        saveUninitialized: false,
    })
);

mongoose
    .connect(process.env.MONGODB_URI)
    .then(() => console.log("Connected to MongoDB Atlas"))
    .catch((error) => console.error("MongoDB connection error:", error));

// ==========================================
// 2. Helper Functions
// ========================================== 

function isValidUsername(username) {
    return (
        typeof username === "string" &&
        /^[A-Za-z0-9]{3,20}$/.test(username)
    );
}

function isValidPassword(password) {
    return (
        typeof password === "string" &&
        password.length >= 6 &&
        /[A-Za-z]/.test(password) &&
        /[0-9]/.test(password)
    );
}

function requireLogin(req, res, next) {
    if (!req.session.username) {
        return res.status(401).json({ message: "You must log in first." });
    }
    next();
}

// ==========================================
// 3. Auth routes
// ========================================== 

app.get("/api/health", (req, res) => {
    res.json({ message: "API is running" });
});

app.post("/api/register", async (req, res) => {
    try {
        const { username, password } = req.body;

        // TODO 1: Validate missing fields and format
        if (!username || !password) {
            return res.status(400).json({ message: "Username and password are required." });
        }
        if (!isValidUsername(username)) {
            return res.status(400).json({ message: "Username must be 3-20 letters or numbers." });
        }
        if (!isValidPassword(password)) {
            return res.status(400).json({ message: "Password must be at least 6 characters and include a letter and a number." });
        }

        // TODO 2: Check for an existing user
        const existingUser = await User.findOne({ username });
        if (existingUser) {
            return res.status(400).json({ message: "Username already exists." });
        }

        const passwordHash = await bcrypt.hash(password, 10);

        // TODO 3: Create the user document
        await User.create({ username, passwordHash });

        res.status(201).json({ message: "Registration successful." });
    } catch (error) {
        res.status(500).json({ message: "Server error during registration." });
    }
});

app.post("/api/login", async (req, res) => {
    try {
        const { username, password } = req.body;

        // TODO 4: Validate missing fields
        if (!username || !password) {
            return res.status(400).json({ message: "Username and password are required." });
        }

        // TODO 5: Find the user
        const user = await User.findOne({ username });
        if (!user) {
            return res.status(401).json({ message: "Invalid username or password." });
        }

        const passwordMatches = await bcrypt.compare(password, user.passwordHash);

        // TODO 6: Check the password and start the session
        if (!passwordMatches) {
            return res.status(401).json({ message: "Invalid username or password." });
        }

        req.session.username = username;

        res.json({ message: "Login successful.", username });
    } catch (error) {
        res.status(500).json({ message: "Server error during login." });
    }
});

app.post("/api/logout", (req, res) => {
    req.session.destroy(() => {
        res.json({ message: "Logout successful." });
    });
});

app.get("/api/me", (req, res) => {
    if (!req.session.username) {
        return res.status(401).json({ message: "Not logged in." });
    }

    res.json({ username: req.session.username });
});

// ==========================================
// 4. Watchlist routes
// ========================================== 

app.get("/api/watchlist", requireLogin, async (req, res) => {
    try {
        // TODO 7: Find this user's items, newest first
        const movies = await WatchlistItem.find({ username: req.session.username })
            .sort({ createdAt: -1 });

        res.json(movies);
    } catch (error) {
        res.status(500).json({ message: "Server error while reading watchlist." });
    }
});

app.post("/api/watchlist", requireLogin, async (req, res) => {
    try {
        const username = req.session.username;
        const movie = req.body;

        // TODO 8: Validate required movie fields
        if (!movie.imdbID || !movie.Title) {
            return res.status(400).json({ message: "imdbID and Title are required." });
        }

        // TODO 9: Check for a duplicate for this user
        const existing = await WatchlistItem.findOne({ username, imdbID: movie.imdbID });
        if (existing) {
            return res.status(400).json({ message: "This movie is already in your watchlist." });
        }

        // TODO 10: Create the watchlist item
        await WatchlistItem.create({
            username,
            imdbID: movie.imdbID,
            Title: movie.Title,
            Year: movie.Year,
            Type: movie.Type,
            Poster: movie.Poster
        });

        res.status(201).json({ message: "Movie added to watchlist." });
    } catch (error) {
        // Catches the compound unique index if a race slips past the findOne check
        if (error.code === 11000) {
            return res.status(400).json({ message: "This movie is already in your watchlist." });
        }
        res.status(500).json({ message: "Server error while adding movie." });
    }
});

app.delete("/api/watchlist/:imdbID", requireLogin, async (req, res) => {
    try {
        const username = req.session.username;
        const imdbID = req.params.imdbID;

        // TODO 11: Delete the matching item
        const deleted = await WatchlistItem.findOneAndDelete({ username, imdbID });

        if (!deleted) {
            return res.status(404).json({ message: "Movie not found in your watchlist." });
        }

        res.json({ message: "Movie removed from watchlist." });
    } catch (error) {
        res.status(500).json({ message: "Server error while removing movie." });
    }
});

// ==========================================
// 5. Report routes 
// ==========================================

app.get("/api/report/recent", requireLogin, async (req, res) => {
    try {
        // TODO 12: All saved movies for this user, newest first
        const movies = await WatchlistItem.find({ username: req.session.username })
            .sort({ createdAt: -1 });

        res.json(movies);
    } catch (error) {
        res.status(500).json({ message: "Server error while reading recent movies." });
    }
});

app.get("/api/report/search", requireLogin, async (req, res) => {
    const title = req.query.title || "";

    const movies = await WatchlistItem.find({
        username: req.session.username,
        Title: { $regex: title, $options: "i" }
    }).sort({ Title: 1 });

    res.json(movies);
});

app.get("/api/report/year/:year", requireLogin, async (req, res) => {

    const movies = await WatchlistItem.find({
        username: req.session.username,
        Year: req.params.year
    }).sort({ Title: 1 });

    res.json(movies);
});

app.get("/api/report/count", requireLogin, async (req, res) => {
    try {
        // TODO 13: Count saved movies for this user
        const count = await WatchlistItem.countDocuments({ username: req.session.username });

        res.json({ count });
    } catch (error) {
        res.status(500).json({ message: "Server error while counting movies." });
    }
});

// ==========================================
// 6. Start the server
// ========================================== 

app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
}); 
