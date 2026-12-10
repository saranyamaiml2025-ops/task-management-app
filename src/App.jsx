import { useEffect, useState } from "react";
import axios from "axios";
import "./App.css";

function App() {
  const [message, setMessage] = useState("Connecting to backend...");

  useEffect(() => {
    axios.get("http://localhost:5000")
      .then((response) => setMessage(response.data))
      .catch(() => setMessage("Backend connection failed"));
  }, []);

  return (
    <div className="app">
      <h1>TaskFlow</h1>
      <p>{message}</p>
      <h2>Task Management Application</h2>
    </div>
  );
}

export default App;