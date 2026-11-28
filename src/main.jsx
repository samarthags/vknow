import React from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import Vknow from "./vknow.jsx";

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <Vknow />
  </React.StrictMode>
);
