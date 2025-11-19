import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";

const Login = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(true); // Show loading while checking auth
  const navigate = useNavigate();

  // Check authentication on component mount
  useEffect(() => {
    const checkAuth = async () => {
      try {
        console.log("Checking existing authentication...");
        
        // First check localStorage flag
        const authFlag = localStorage.getItem("auth");
        if (!authFlag) {
          console.log("No auth flag in localStorage");
          setLoading(false);
          return;
        }

        // Then verify with backend using cookies
        const res = await axios.get(
          "http://localhost:5000/api/auth/me", // or whatever your endpoint is
          { withCredentials: true }
        );

        if (res.status === 200 && res.data) {
          console.log("Already authenticated, redirecting to home");
          navigate("/home");
        }
      } catch (error) {
        console.log("Not authenticated or session expired:", error.response?.data);
        // Clear invalid auth flag
        localStorage.removeItem("auth");
      } finally {
        setLoading(false);
      }
    };

    checkAuth();
  }, [navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    try {
      console.log("Attempting login...");
      const res = await axios.post(
        "http://localhost:5000/api/auth/login",
        { email, password },
        { withCredentials: true }
      );

      if (res.status === 200) {
        localStorage.setItem("auth", "true");
        console.log("Login success:", res.data);
        navigate("/home");
      }
    } catch (error) {
      console.error("Login failed:", error.response?.data || error.message);
      alert(error.response?.data?.message || "Login failed");
    }
  };

  // Show loading spinner while checking authentication
  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <div className="text-lg">Checking authentication...</div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4 w-64 mx-auto mt-10">
      <input
        type="email"
        placeholder="Enter email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        className="border p-2"
        required
      />
      <input
        type="password"
        placeholder="Enter password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        className="border p-2"
        required
      />
      <button type="submit" className="bg-blue-500 text-white py-2 rounded hover:bg-blue-600">
        Login
      </button>
    </form>
  );
};

export default Login;