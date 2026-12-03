const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const db = require("../config/db");
const requireAuth = require("../middleware/auth");

const router = express.Router();
router.use(express.json());  

const initials = (name) =>
  name.trim().split(/\s+/).slice(0, 2).map((w) => w[0].toUpperCase()).join("");

const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, initials: initials(u.name) });

const sign = (u) =>
  jwt.sign({ id: u.id }, process.env.JWT_SECRET, { expiresIn: "7d" });

router.post("/register", async (req, res) => {
  try {
    const { name, email, password } = req.body;
    if (!name?.trim() || !/^\S+@\S+\.\S+$/.test(email || "") || (password || "").length < 8) {
      return res.status(400).json({ message: "Enter your name, a valid email, and a password of 8+ characters." });
    }

    const [exists] = await db.query("SELECT id FROM users WHERE email = ?", [email.toLowerCase()]);
    if (exists.length) return res.status(409).json({ message: "That email is already registered." });

    const hash = await bcrypt.hash(password, 12);
    const [result] = await db.query(
      "INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)",
      [name.trim(), email.toLowerCase(), hash]
    );
    const user = { id: result.insertId, name: name.trim(), email: email.toLowerCase() };
    res.status(201).json({ token: sign(user), user: publicUser(user) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to register." });
  }
});

router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    const [rows] = await db.query("SELECT * FROM users WHERE email = ?", [(email || "").toLowerCase()]);
    const user = rows[0];
    if (!user || !(await bcrypt.compare(password || "", user.password_hash))) {
      return res.status(401).json({ message: "Incorrect email or password." });
    }
    res.json({ token: sign(user), user: publicUser(user) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to sign in." });
  }
});

router.get("/me", requireAuth, async (req, res) => {
  const [rows] = await db.query("SELECT id, name, email FROM users WHERE id = ?", [req.userId]);
  if (!rows[0]) return res.status(401).json({ message: "Account not found." });
  res.json({ user: publicUser(rows[0]) });
});

module.exports = router;