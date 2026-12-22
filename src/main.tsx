import { Component, StrictMode, type ErrorInfo, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "next-themes";
import { HelmetProvider } from "react-helmet-async";
import { supabaseConfigError } from "./integrations/supabase/client";
import App from "./App.tsx";
import "./index.css";

interface ErrorBoundaryState {
  error: Error | null;
}

class RootErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("EduVerse startup/render error:", error, info);
  }

  render() {
    if (this.state.error) {
      return (
        <div className="flex min-h-screen items-center justify-center p-6">
          <div className="w-full max-w-lg rounded-2xl border border-border bg-card p-6 shadow-lg">
            <h1 className="text-lg font-semibold text-destructive">Application Error</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              EduVerse hit a runtime error while rendering this page:
            </p>
            <pre className="mt-4 overflow-x-auto rounded-lg bg-muted p-3 text-xs text-foreground">
              {this.state.error.message || "Unknown runtime error"}
            </pre>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 rounded-lg bg-primary px-4 py-2 text-xs font-medium text-primary-foreground"
            >
              Reload page
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const MissingConfigScreen = ({ message }: { message: string }) => (
  <div className="flex min-h-screen items-center justify-center p-6">
    <div className="w-full max-w-lg rounded-2xl border border-border bg-card p-6 shadow-lg">
      <h1 className="text-lg font-semibold text-foreground">Frontend Environment Not Configured</h1>
      <p className="mt-2 text-sm text-muted-foreground">{message}</p>
      <div className="mt-4 rounded-lg bg-muted p-3 text-xs text-foreground space-y-1">
        <p className="font-semibold">Required in Vercel → Settings → Environment Variables:</p>
        <p>• VITE_SUPABASE_PROJECT_ID</p>
        <p>• VITE_SUPABASE_URL</p>
        <p>• VITE_SUPABASE_PUBLISHABLE_KEY</p>
        <p>• VITE_API_URL (e.g. https://csp-y5j3.onrender.com/api)</p>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">
        After saving Environment Variables in Vercel, trigger a fresh <strong>Redeploy</strong> so Vite bakes them into the bundle.
      </p>
    </div>
  </div>
);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RootErrorBoundary>
      {supabaseConfigError ? (
        <MissingConfigScreen message={supabaseConfigError} />
      ) : (
        <HelmetProvider>
          <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
            <App />
          </ThemeProvider>
        </HelmetProvider>
      )}
    </RootErrorBoundary>
  </StrictMode>
);
