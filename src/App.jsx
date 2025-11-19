// src/App.js
import { BrowserRouter, Routes, Route,Navigate } from "react-router-dom";
import React from "react";
import Signup from "./pages/Signup";
import Login from "./pages/Login"; // you’ll make this later
import Home from "./pages/Home"; // you’ll make this later

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/login" />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/login" element={<Login />} />
        <Route path="/home" element={<Home />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
