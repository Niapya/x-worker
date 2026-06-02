import { StrictMode } from "react";
import "./styles.css";
import { createRoot } from "react-dom/client";

const root = document.getElementById("root");
if (root) {
	createRoot(root).render(<StrictMode></StrictMode>);
}
