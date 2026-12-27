import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { AppRoutes } from "./AppRoutes";
import { AquariumModeProvider } from "./context/AquariumModeContext";
import { EndpointProvider } from "./context/EndpointContext";
import { ThemeProvider } from "./context/ThemeContext";
import "./index.css";

const rootElement = document.getElementById("root");
if (!rootElement) {
  throw new Error("Root element not found");
}

createRoot(rootElement).render(
  <BrowserRouter basename={import.meta.env.BASE_URL}>
    <ThemeProvider>
      <EndpointProvider>
        <AquariumModeProvider>
          <AppRoutes />
        </AquariumModeProvider>
      </EndpointProvider>
    </ThemeProvider>
  </BrowserRouter>
);
