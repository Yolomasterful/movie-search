/* ======================================================
    Lab 9 - server.js (completed)
====================================================== */

// ==========================================
// 1. Imports, middleware, and file paths
// ========================================== 

const express = require("express");
const fs = require("fs/promises");
const path = require("path");
const bcrypt = require("bcrypt");
const session = require("express-session");
const cors = require("cors");

const app = express();
const PORT = 3001;

// express.json() lets the server read JSON request bodies. 
// Without this middleware, req.body will usually be undefined. 
app.use(express.json());

// CORS allows the React app to talk to this server. 
// credentials: true is required because this lab uses sessions. 
// We allow both localhost and 127.0.0.1 because Vite may show either one. 
app.use(
    cors({
        origin: ["http://localhost:5173", "http://127.0.0.1:5173"],
        credentials: true,
    })
);

// This lab uses a simple server-side session. 
// The browser keeps a session id, while the server stores session data. 
app.use(
    session({
        secret: "cmpt315_lab9_secret",
        resave: false,
        saveUninitialized: false,
    })
);

// These paths point to the JSON files used in this lab. 
const usersFile = path.join(__dirname, "users.json");
const watchlistsFile = path.join(__dirname, "watchlists.json");

// ==========================================
// 2. Helper Functions
// ========================================== 

// Read and parse users.json. 
async function readUsers() {
    const text = await fs.readFile(usersFile, "utf8");
    return JSON.parse(text);
}

// Save the updated users array back to users.json. 
async function writeUsers(users) {
    const text = JSON.stringify(users, null, 2);
    await fs.writeFile(usersFile, text);
}

// Read and parse watchlists.json. 
async function readWatchlists() {
    const text = await fs.readFile(watchlistsFile, "utf8");
    return JSON.parse(text);
}

// Save the updated watchlists object.
async function writeWatchlists(watchlists) {
    const text = JSON.stringify(watchlists, null, 2);
    await fs.writeFile(watchlistsFile, text);
}

// Return true only if the username matches the lab rules. 
function isValidUsername(username) {
    if (!username || typeof username !== "string") return false;
    return /^[A-Za-z0-9]{3,20}$/.test(username);
}

// Return true only if the password matches the lab rules. 
function isValidPassword(password) {
    if (!password || typeof password !== "string") return false;
    if (password.length < 6) return false;
    const hasLetter = /[A-Za-z]/.test(password);
    const hasNumber = /[0-9]/.test(password);
    return hasLetter && hasNumber;
}

// This middleware protects routes that require login. 
function requireLogin(req, res, next) {
    if (!req.session.username) {
        return res.status(401).json({ message: "You must log in first." });
    }
    next();
}

// ==========================================
// 3. Basic route and register route
// ========================================== 

// Simple route for quick testing in the browser or Postman. 
app.get("/api/health", (req, res) => {
    res.json({ message: "API is running" });
});

app.post("/api/register", async (req, res) => {
    try {
        const { username, password } = req.body;

        // Validate missing fields.
        if (!username || !password) {
            return res.status(400).json({ message: "Username and password are required." });
        }

        // Validate username and password format.
        if (!isValidUsername(username)) {
            return res.status(400).json({
                message: "Username must be 3 to 20 characters and contain only letters and numbers.",
            });
        }

        if (!isValidPassword(password)) {
            return res.status(400).json({
                message: "Password must be at least 6 characters and contain at least one letter and one number.",
            });
        }

        const users = await readUsers();

        // Reject duplicate usernames.
        const exists = users.some((u) => u.username === username);
        if (exists) {
            return res.status(400).json({ message: "That username is already taken." });
        }

        // bcrypt.hash(...) turns the plain password into a secure hash. 
        const passwordHash = await bcrypt.hash(password, 10);

        users.push({ username, passwordHash });
        await writeUsers(users);

        // Create an empty watchlist for the new user.
        const watchlists = await readWatchlists();
        watchlists[username] = [];
        await writeWatchlists(watchlists);

        res.status(201).json({ message: "Registration successful." });
    } catch (error) {
        res.status(500).json({ message: "Server error during registration." });
    }
});

// ==========================================
// 4. Login, logout, and current user
// ========================================== 

app.post("/api/login", async (req, res) => {
    try {
        const { username, password } = req.body;

        // Validate missing fields.
        if (!username || !password) {
            return res.status(400).json({ message: "Username and password are required." });
        }

        const users = await readUsers();

        const user = users.find((u) => u.username === username);
        if (!user) {
            return res.status(401).json({ message: "Invalid username or password." });
        }

        // bcrypt.compare(...) checks the plain password against the stored hash. 
        const passwordMatches = await bcrypt.compare(password, user.passwordHash);
        if (!passwordMatches) {
            return res.status(401).json({ message: "Invalid username or password." });
        }

        // Remember the logged-in user in the session.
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
// 5. Watchlist routes
// ========================================== 

app.get("/api/watchlist", requireLogin, async (req, res) => {
    try {
        const watchlists = await readWatchlists();
        const username = req.session.username;

        // Return this user's watchlist, or an empty array if none exists.
        res.json(watchlists[username] || []);
    } catch (error) {
        res.status(500).json({ message: "Server error while reading watchlist." });
    }
});

app.post("/api/watchlist", requireLogin, async (req, res) => {
    try {
        const username = req.session.username;
        const movie = req.body;

        // Validate the movie object.
        if (!movie || !movie.imdbID || !movie.Title) {
            return res.status(400).json({ message: "Movie must include imdbID and Title." });
        }

        const watchlists = await readWatchlists();

        if (!watchlists[username]) {
            watchlists[username] = [];
        }
        const userWatchlist = watchlists[username];

        // Prevent duplicate movies by checking imdbID.
        const alreadySaved = userWatchlist.some((m) => m.imdbID === movie.imdbID);
        if (alreadySaved) {
            return res.status(400).json({ message: "That movie is already in your watchlist." });
        }

        // userWatchlist refers to watchlists[username], so saving watchlists keeps the new movie.
        userWatchlist.push(movie);
        await writeWatchlists(watchlists);

        res.status(201).json({ message: "Movie added to watchlist." });
    } catch (error) {
        res.status(500).json({ message: "Server error while adding movie." });
    }
});

app.delete("/api/watchlist/:imdbID", requireLogin, async (req, res) => {
    try {
        const username = req.session.username;
        const imdbID = req.params.imdbID;

        const watchlists = await readWatchlists();
        const userWatchlist = watchlists[username] || [];

        // Keep every movie except the one being removed.
        watchlists[username] = userWatchlist.filter((m) => m.imdbID !== imdbID);
        await writeWatchlists(watchlists);

        res.json({ message: "Movie removed from watchlist." });
    } catch (error) {
        res.status(500).json({ message: "Server error while removing movie." });
    }
});

// ==========================================
// 6. Start the server
// ========================================== 

app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
});
