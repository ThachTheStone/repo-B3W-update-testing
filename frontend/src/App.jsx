import { BrowserRouter } from "react-router-dom";
import PortalBoundary from "./components/PortalBoundary";
import PortalSessionStatus from "./components/PortalSessionStatus";
import AppRoutes from "./routes/AppRoutes";
import { AuthProvider } from "./context/AuthContext";
import { SignalRProvider } from "./context/SignalRContext";
import { LanguageProvider } from "./context/LanguageContext";
import SmoothScroll from "./components/SmoothScroll";
import GlobalShaderBackground from "./components/GlobalShaderBackground";

function App() {
  if (window.location.pathname === "/session-status") {
    return <AuthProvider><PortalSessionStatus /></AuthProvider>;
  }
  return (
    <BrowserRouter>
      <PortalBoundary>
      <AuthProvider>
        <SignalRProvider>
          <LanguageProvider>
            <GlobalShaderBackground />
            <SmoothScroll>
              <AppRoutes />
            </SmoothScroll>
          </LanguageProvider>
        </SignalRProvider>
      </AuthProvider>
      </PortalBoundary>
    </BrowserRouter>
  );
}

export default App;
