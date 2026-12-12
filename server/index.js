require("dotenv").config();

const express = require("express");
const cors = require("cors");
const { Pool } = require("pg");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const app = express();
const PORT = 5000;

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

app.use(cors());
app.use(express.json());

// Prepare database tables
async function setupDatabase() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      name VARCHAR(100) NOT NULL,
      email VARCHAR(255) UNIQUE NOT NULL,
      password TEXT NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS tasks (
      id SERIAL PRIMARY KEY,
      title VARCHAR(255) NOT NULL,
      description TEXT,
      completed BOOLEAN DEFAULT FALSE,
      user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await pool.query(`
    ALTER TABLE tasks ADD COLUMN IF NOT EXISTS
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE
  `);
}

// Authentication middleware
function authenticate(req, res, next) {
  const token = req.headers.authorization?.split(" ")[1];

  if (!token) {
    return res.status(401).json({ message: "Login required" });
  }

  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ message: "Invalid token" });
  }
}

// Signup
app.post("/api/signup", async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password || password.length < 8) {
      return res.status(400).json({
        message: "Enter name, email and password (minimum 8 characters)",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const result = await pool.query(
      "INSERT INTO users(name, email, password) VALUES($1, $2, $3) RETURNING id, name, email",
      [name, email, hashedPassword]
    );

    res.status(201).json({
      message: "Signup successful",
      user: result.rows[0],
    });
  } catch (error) {
    res.status(400).json({ message: "Signup failed. Email may already exist." });
  }
});

// Login
app.post("/api/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    const result = await pool.query(
      "SELECT * FROM users WHERE email = $1",
      [email]
    );

    if (!result.rows.length ||
        !(await bcrypt.compare(password, result.rows[0].password))) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    const user = result.rows[0];
    const token = jwt.sign(
      { id: user.id, email: user.email },
      process.env.JWT_SECRET,
      { expiresIn: "1d" }
    );

    res.json({
      message: "Login successful",
      token,
      user: { id: user.id, name: user.name, email: user.email },
    });
  } catch {
    res.status(500).json({ message: "Login failed" });
  }
});

// Get tasks
app.get("/api/tasks", authenticate, async (req, res) => {
  const result = await pool.query(
    "SELECT * FROM tasks WHERE user_id = $1 ORDER BY id DESC",
    [req.user.id]
  );
  res.json(result.rows);
});

// Create task
app.post("/api/tasks", authenticate, async (req, res) => {
  const { title, description } = req.body;

  if (!title?.trim()) {
    return res.status(400).json({ message: "Task title is required" });
  }

  const result = await pool.query(
    "INSERT INTO tasks(title, description, user_id) VALUES($1, $2, $3) RETURNING *",
    [title, description || "", req.user.id]
  );

  res.status(201).json(result.rows[0]);
});

// Update task
app.put("/api/tasks/:id", authenticate, async (req, res) => {
  const { title, description, completed } = req.body;

  const result = await pool.query(
    `UPDATE tasks SET title = COALESCE($1, title),
     description = COALESCE($2, description),
     completed = COALESCE($3, completed)
     WHERE id = $4 AND user_id = $5 RETURNING *`,
    [title, description, completed, req.params.id, req.user.id]
  );

  if (!result.rows.length) {
    return res.status(404).json({ message: "Task not found" });
  }

  res.json(result.rows[0]);
});

// Delete task
app.delete("/api/tasks/:id", authenticate, async (req, res) => {
  const result = await pool.query(
    "DELETE FROM tasks WHERE id = $1 AND user_id = $2 RETURNING id",
    [req.params.id, req.user.id]
  );

  if (!result.rows.length) {
    return res.status(404).json({ message: "Task not found" });
  }

  res.json({ message: "Task deleted successfully" });
});

app.get("/", (req, res) => {
  res.send("Task Management API is running!");
});

setupDatabase()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Server running on http://localhost:${PORT}`);
    });
  })
  .catch((error) => {
    console.error("Database setup failed:", error.message);
  });