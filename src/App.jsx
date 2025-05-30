import "./App.css";
import WelcomePopup from "./components/WelcomePopup/WelcomePopup.jsx";
import PWABadge from "./PWABadge.jsx";
import Router from "/Router.jsx";
import { AlertsProvider } from "./context/AlertsContext.jsx";


function App() {
  return (
    <AlertsProvider>
      <Router />
      <PWABadge />
      <WelcomePopup />
    </AlertsProvider>
  );
}

export default App;
//////////////


