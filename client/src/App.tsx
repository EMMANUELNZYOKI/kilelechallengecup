import { useEffect } from "react";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { Route, Switch, useLocation } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import Football from "./pages/Football";
import Home from "./pages/Home";
import PublicInfo from "./pages/PublicInfo";
import PortalAuthPage from "./pages/PortalAuth";
import {
  AcademyPortalPage,
  AdministrationPortalPage,
  MatchOfficialPortalPage,
  PortalsPage,
} from "./pages/PortalPages";

function Router() {
  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route path="/football" component={Football} />
      <Route path="/portals" component={PortalsPage} />
      <Route path="/portal" component={PortalAuthPage} />
      <Route path="/academy-portal" component={AcademyPortalPage} />
      <Route path="/administration-portal" component={AdministrationPortalPage} />
      <Route path="/match-official-portal" component={MatchOfficialPortalPage} />
      <Route path="/admin/login" component={PortalAuthPage} />
      <Route path="/registration" component={PublicInfo} />
      <Route path="/about" component={PublicInfo} />
      <Route path="/categories" component={PublicInfo} />
      <Route path="/academies" component={PublicInfo} />
      <Route path="/fixtures" component={PublicInfo} />
      <Route path="/results" component={PublicInfo} />
      <Route path="/standings" component={PublicInfo} />
      <Route path="/match-centre" component={PublicInfo} />
      <Route path="/announcements" component={PublicInfo} />
      <Route path="/contact" component={PublicInfo} />
      <Route path="/resources" component={PublicInfo} />
      <Route path="/login" component={PortalAuthPage} />
      <Route path="/register-academy" component={PortalAuthPage} />
      <Route path="/404" component={NotFound} />
      <Route component={NotFound} />
    </Switch>
  );
}

function ScrollToTop() {
  const [location] = useLocation();

  useEffect(() => {
    if (window.location.hash) return;
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, [location]);

  return null;
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="light">
        <TooltipProvider>
          <Toaster />
          <ScrollToTop />
          <Router />
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
