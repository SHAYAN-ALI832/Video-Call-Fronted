import { useNavigate } from "react-router";
import axios from "axios";
import React from "react";

function LogoutButton() {
  const navigate = useNavigate();

  const handleLogout = async () => {
    try {
      await axios.post("http://localhost:5000/api/auth/logout", {}, { withCredentials: true });
    } catch (err) {
      console.error(err);
    } finally {
      localStorage.removeItem("auth"); // clear frontend session
      navigate("/login");
    }
  };

  return <button onClick={handleLogout}>Logout</button>;
}

export default LogoutButton;
