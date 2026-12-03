
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const path = require("path");

const memoryRoutes = require("./routes/memories");

const app = express();

app.use(cors({
    origin: process.env.CLIENT_URL
}));
app.use(express.json());   
app.use("/api/auth", require("./routes/auth"));
app.use("/api/memories", require("./routes/memories")); // adjust to your existing path
// Read JSON requests
app.use(express.json());

// Read form submissions
app.use(express.urlencoded({ extended: true }));

// Allow access to uploaded images
app.use(
    "/uploads",
    express.static(path.join(__dirname, "uploads"))
);

// Backend health check
app.get("/api/health", (req, res) => {
    res.json({
        message: "Alaala API is running!"
    });
});

// Memory API routes
app.use("/api/memories", memoryRoutes);

// Error handling
app.use((err, req, res, next) => {
    console.error(err);

    if (res.headersSent) {
        return next(err);
    }

    res.status(400).json({
        message: err.message || "Something went wrong."
    });
});

const PORT = process.env.PORT || 5001;

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
