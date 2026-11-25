import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import Home from "./pages/Home";
import PublicInfo from "./pages/PublicInfo";
import Workspace from "./pages/Workspace";

function Router() {
  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route path="/about" component={PublicInfo} />
      <Route path="/categories" component={PublicInfo} />
      <Route path="/academies" component={PublicInfo} />
      <Route path="/fixtures" component={PublicInfo} />
      <Route path="/results" component={PublicInfo} />
      <Route path="/standings" component={PublicInfo} />
      <Route path="/match-centre" component={PublicInfo} />
      <Route path="/announcements" component={PublicInfo} />
      <Route path="/contact" component={PublicInfo} />
      <Route path="/login" component={PublicInfo} />
      <Route path="/register-academy" component={PublicInfo} />
      <Route path="/academy" component={Workspace} />
      <Route path="/organizer" component={Workspace} />
      <Route path="/organizer/review" component={Workspace} />
      <Route path="/tournaments" component={Workspace} />
      <Route path="/players" component={Workspace} />
      <Route path="/organizer/fixtures" component={Workspace} />
      <Route path="/resources" component={Workspace} />
      <Route path="/404" component={NotFound} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="light">
        <TooltipProvider>
          <Toaster />
          <Router />
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
