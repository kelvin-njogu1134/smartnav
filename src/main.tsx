import { StrictMode, useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.tsx";
import LandingPage from "./components/LandingPage.tsx";

function Root() {
  // Show the app when the hash is "#app", landing page otherwise.
  const [inApp, setInApp] = useState(() => window.location.hash === "#app");

  useEffect(() => {
    function onHashChange() {
      setInApp(window.location.hash === "#app");
    }
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  return inApp ? <App /> : <LandingPage />;
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Root />
  </StrictMode>
);
