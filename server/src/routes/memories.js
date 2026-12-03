const express = require("express");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
const db = require("../config/db");

const router = express.Router();
const requireAuth = require("../middleware/auth");
router.use(requireAuth);

/* ---------- upload setup ---------- */

// server/src/uploads  (same folder app.js serves at /uploads)
const uploadDir = path.join(__dirname, "..", "uploads");
fs.mkdirSync(uploadDir, { recursive: true });

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

const upload = multer({
  storage: multer.diskStorage({
    destination: uploadDir,
    filename: (req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      cb(null, crypto.randomUUID() + ext);
    }
  }),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
  fileFilter: (req, file, cb) => {
    if (ALLOWED_TYPES.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("Only JPG, PNG, WebP or GIF images are allowed."));
    }
  }
});

// Runs multer and returns upload problems as a clean 400 message
function handleUpload(req, res, next) {
  upload.single("photo")(req, res, (err) => {
    if (!err) return next();

    const message =
      err.code === "LIMIT_FILE_SIZE"
        ? "Photo must be 5 MB or smaller."
        : err.message || "Photo upload failed.";

    res.status(400).json({ message });
  });
}

/* ---------- helpers ---------- */

function deleteFile(file) {
  if (file) fs.unlink(file.path, () => {});
}

// Deletes a stored "/uploads/xyz.jpg" file, only if it is inside uploadDir
function deleteStoredImage(imageUrl) {
  if (!imageUrl || !imageUrl.startsWith("/uploads/")) return;

  const filePath = path.join(uploadDir, path.basename(imageUrl));
  if (filePath.startsWith(uploadDir)) {
    fs.unlink(filePath, () => {});
  }
}

function isValidDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const [y, m, d] = value.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return (
    date.getUTCFullYear() === y &&
    date.getUTCMonth() === m - 1 &&
    date.getUTCDate() === d
  );
}

function parseTags(raw) {
  if (raw === undefined || raw === "") return [];

  let tags = raw;
  if (typeof raw === "string") {
    try {
      tags = JSON.parse(raw);
    } catch {
      return null;
    }
  }

  if (
    !Array.isArray(tags) ||
    tags.length > 10 ||
    tags.some((t) => typeof t !== "string" || !t.trim() || t.trim().length > 30)
  ) {
    return null;
  }

  return [...new Set(tags.map((t) => t.trim()))];
}

// Returns { error } or { data }
function validateMemory(body) {
  const { date, title, description = "" } = body;
  const tags = parseTags(body.tags);

  if (!isValidDate(date)) {
    return { error: "Please enter a valid date." };
  }
  if (typeof title !== "string" || !title.trim() || title.trim().length > 150) {
    return { error: "Title is required and must be 150 characters or fewer." };
  }
  if (typeof description !== "string" || description.length > 5000) {
    return { error: "Description must be 5000 characters or fewer." };
  }
  if (tags === null) {
    return { error: "Tags must be up to 10 words of 30 characters or fewer." };
  }

  return {
    data: { date, title: title.trim(), description, tags }
  };
}

function baseUrl(req) {
  return `${req.protocol}://${req.get("host")}`;
}

// Turns a database row into what the frontend expects
function formatMemory(row, req) {
  let tags = row.tags;
  if (typeof tags === "string") {
    try {
      tags = JSON.parse(tags);
    } catch {
      tags = [];
    }
  }

  return {
    id: row.id,
    date: row.date,
    title: row.title,
    description: row.description || "",
    tags: Array.isArray(tags) ? tags : [],
    image_url: row.image_url ? baseUrl(req) + row.image_url : ""
  };
}

const SELECT_COLUMNS = `id, DATE_FORMAT(date, '%Y-%m-%d') AS date,
  title, description, tags, image_url`;

function validId(value) {
  return Number.isInteger(Number(value)) && Number(value) >= 1;
}

/* ---------- routes ---------- */
/* ---------- routes ---------- */

// GET: load all memories for the signed-in user
router.get("/", async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT ${SELECT_COLUMNS} FROM memories
       WHERE user_id = ?
       ORDER BY date DESC, id DESC`,
      [req.userId]
    );

    res.json(rows.map((row) => formatMemory(row, req)));
  } catch (error) {
    console.error("Error loading memories:", error);
    res.status(500).json({ message: "Failed to load memories." });
  }
});

// POST: save a new memory
router.post("/", handleUpload, async (req, res) => {
  try {
    const { error, data } = validateMemory(req.body);

    if (error) {
      deleteFile(req.file);
      return res.status(400).json({ message: error });
    }

    const imageUrl = req.file ? `/uploads/${req.file.filename}` : "";

    const [result] = await db.query(
      `INSERT INTO memories (user_id, date, title, description, tags, image_url)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        req.userId,
        data.date,
        data.title,
        data.description,
        JSON.stringify(data.tags),
        imageUrl
      ]
    );

    const [rows] = await db.query(
      `SELECT ${SELECT_COLUMNS} FROM memories WHERE id = ? AND user_id = ?`,
      [result.insertId, req.userId]
    );

    res.status(201).json(formatMemory(rows[0], req));
  } catch (error) {
    deleteFile(req.file);
    console.error("Error saving memory:", error);
    res.status(500).json({ message: "Failed to save memory." });
  }
});

// PUT: update an existing memory
router.put("/:id", handleUpload, async (req, res) => {
  try {
    const { id } = req.params;

    if (!validId(id)) {
      deleteFile(req.file);
      return res.status(400).json({ message: "Invalid memory ID." });
    }

    const { error, data } = validateMemory(req.body);

    if (error) {
      deleteFile(req.file);
      return res.status(400).json({ message: error });
    }

    const [existing] = await db.query(
      "SELECT image_url FROM memories WHERE id = ? AND user_id = ?",
      [Number(id), req.userId]
    );

    if (existing.length === 0) {
      deleteFile(req.file);
      return res.status(404).json({ message: "Memory not found." });
    }

    // Keep the current photo unless a new one was uploaded
    const oldImageUrl = existing[0].image_url;
    const imageUrl = req.file ? `/uploads/${req.file.filename}` : oldImageUrl;

    await db.query(
      `UPDATE memories
       SET date = ?, title = ?, description = ?, tags = ?, image_url = ?
       WHERE id = ? AND user_id = ?`,
      [
        data.date,
        data.title,
        data.description,
        JSON.stringify(data.tags),
        imageUrl,
        Number(id),
        req.userId
      ]
    );

    if (req.file) deleteStoredImage(oldImageUrl);

    const [rows] = await db.query(
      `SELECT ${SELECT_COLUMNS} FROM memories WHERE id = ? AND user_id = ?`,
      [Number(id), req.userId]
    );

    res.json(formatMemory(rows[0], req));
  } catch (error) {
    deleteFile(req.file);
    console.error("Error updating memory:", error);
    res.status(500).json({ message: "Failed to update memory." });
  }
});

// DELETE: remove a memory (and its photo)
router.delete("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    if (!validId(id)) {
      return res.status(400).json({ message: "Invalid memory ID." });
    }

    const [existing] = await db.query(
      "SELECT image_url FROM memories WHERE id = ? AND user_id = ?",
      [Number(id), req.userId]
    );

    if (existing.length === 0) {
      return res.status(404).json({ message: "Memory not found." });
    }

    await db.query("DELETE FROM memories WHERE id = ? AND user_id = ?", [
      Number(id),
      req.userId
    ]);

    deleteStoredImage(existing[0].image_url);

    res.json({ message: "Memory deleted successfully." });
  } catch (error) {
    console.error("Error deleting memory:", error);
    res.status(500).json({ message: "Failed to delete memory." });
  }
});

module.exports = router;