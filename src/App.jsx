import { useEffect, useState } from "react";
import axios from "axios";
import "./App.css";

const API = "https://task-management-app-f0ry.onrender.com/api";
function App() {
  const [token, setToken] = useState(localStorage.getItem("token") || "");
  const [user, setUser] = useState(
    JSON.parse(localStorage.getItem("user") || "null")
  );
  const [isSignup, setIsSignup] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [tasks, setTasks] = useState([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [message, setMessage] = useState("");
  const [editingId, setEditingId] = useState(null);

  const headers = { Authorization: `Bearer ${token}` };

  async function loadTasks(authToken = token) {
    try {
      const response = await axios.get(`${API}/tasks`, {
        headers: { Authorization: "Bearer " + authToken },
      });
      setTasks(response.data);
    } catch {
      setMessage("Could not load tasks.");
    }
  }

  useEffect(() => {
    if (token) loadTasks(token);
  }, [token]);

  async function handleAuth(e) {
    e.preventDefault();
    setMessage("");

    try {
      const endpoint = isSignup ? "/signup" : "/login";
      const body = isSignup
        ? { name, email, password }
        : { email, password };

      const response = await axios.post(API + endpoint, body);

      if (isSignup) {
        setMessage("Signup successful! Please login.");
        setIsSignup(false);
        setPassword("");
      } else {
        localStorage.setItem("token", response.data.token);
        localStorage.setItem("user", JSON.stringify(response.data.user));
        setToken(response.data.token);
        setUser(response.data.user);
        setMessage("Login successful!");
      }
    } catch (error) {
      setMessage(error.response?.data?.message || "Something went wrong.");
    }
  }

  async function saveTask(e) {
    e.preventDefault();
    if (!title.trim()) return;

    try {
      const body = { title, description };

      if (editingId) {
        await axios.put(API + "/tasks/" + editingId, body, { headers });
        setMessage("Task updated!");
      } else {
        await axios.post(API + "/tasks", body, { headers });
        setMessage("Task added!");
      }

      setTitle("");
      setDescription("");
      setEditingId(null);
      loadTasks();
    } catch {
      setMessage("Unable to save task.");
    }
  }

  function editTask(task) {
    setEditingId(task.id);
    setTitle(task.title);
    setDescription(task.description || "");
  }

  async function toggleTask(task) {
    try {
      await axios.put(
        API + "/tasks/" + task.id,
        { completed: !task.completed },
        { headers }
      );
      loadTasks();
    } catch {
      setMessage("Unable to update task.");
    }
  }

  async function deleteTask(id) {
    try {
      await axios.delete(API + "/tasks/" + id, { headers });
      setMessage("Task deleted!");
      loadTasks();
    } catch {
      setMessage("Unable to delete task.");
    }
  }

  function logout() {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setToken("");
    setUser(null);
    setTasks([]);
    setMessage("Logged out.");
  }

  if (!token) {
    return (
      <main className="auth-page">
        <form className="auth-card" onSubmit={handleAuth}>
          <h1>TaskFlow</h1>
          <p>Organize your work. Achieve your goals.</p>
          <h2>{isSignup ? "Create Account" : "Welcome Back"}</h2>

          {isSignup && (
            <input
              placeholder="Your name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          )}

          <input
            type="email"
            placeholder="Email address"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />

          <input
            type="password"
            placeholder="Password (minimum 8 characters)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            minLength={8}
            required
          />

          <button type="submit">
            {isSignup ? "Sign Up" : "Login"}
          </button>

          <p>{message}</p>

          <p>
            {isSignup ? "Already have an account?" : "New to TaskFlow?"}
            <button
              type="button"
              className="switch-button"
              onClick={() => {
                setIsSignup(!isSignup);
                setMessage("");
              }}
            >
              {isSignup ? "Login" : "Sign Up"}
            </button>
          </p>
        </form>
      </main>
    );
  }

  return (
    <main className="dashboard">
      <header className="topbar">
        <h1>TaskFlow</h1>
        <div>
          <span>Welcome, {user?.name || "User"}</span>
          <button className="logout-button" onClick={logout}>
            Logout
          </button>
        </div>
      </header>

      <section className="content">
        <h2>My Tasks</h2>
        <p>Manage your daily tasks in one place.</p>

        <form className="task-form" onSubmit={saveTask}>
          <input
            placeholder="Enter task title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
          <input
            placeholder="Description (optional)"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          <button type="submit">
            {editingId ? "Update Task" : "Add Task"}
          </button>
          {editingId && (
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setTitle("");
                setDescription("");
              }}
            >
              Cancel
            </button>
          )}
        </form>

        <p className="message">{message}</p>

        <div className="task-list">
          {tasks.length === 0 ? (
            <p>No tasks yet. Add your first task!</p>
          ) : (
            tasks.map((task) => (
              <article className="task-card" key={task.id}>
                <div>
                  <h3 className={task.completed ? "completed" : ""}>
                    {task.title}
                  </h3>
                  <p>{task.description}</p>
                  <small>{task.completed ? "Completed" : "Pending"}</small>
                </div>

                <div className="task-actions">
                  <button onClick={() => toggleTask(task)}>
                    {task.completed ? "Undo" : "Complete"}
                  </button>
                  <button onClick={() => editTask(task)}>Edit</button>
                  <button onClick={() => deleteTask(task.id)}>Delete</button>
                </div>
              </article>
            ))
          )}
        </div>
      </section>
    </main>
  );
}

export default App;