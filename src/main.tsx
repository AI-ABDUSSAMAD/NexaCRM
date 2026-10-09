import { Component, ReactNode, StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./styles.css";

type ErrorBoundaryProps = { children: ReactNode };
type ErrorBoundaryState = { hasError: boolean; message: string };

class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: "" };

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error?.message || "Unknown rendering error" };
  }

  componentDidCatch(error: Error) {
    console.error("NexaCRM render error:", error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <main
          style={{
            minHeight: "100vh",
            display: "grid",
            placeItems: "center",
            padding: "24px",
            background: "#0b1020",
            color: "#ffffff",
            fontFamily: "Inter, system-ui, sans-serif"
          }}
        >
          <section
            style={{
              width: "min(680px, 100%)",
              padding: "28px",
              borderRadius: "20px",
              background: "#121a2b",
              border: "1px solid rgba(255,255,255,.12)"
            }}
          >
            <h1 style={{ marginTop: 0 }}>NexaCRM could not render</h1>
            <p style={{ color: "#aeb8cc", lineHeight: 1.65 }}>
              The application encountered a frontend error. Check the VS Code terminal
              and browser console for details.
            </p>
            <pre
              style={{
                whiteSpace: "pre-wrap",
                padding: "14px",
                borderRadius: "12px",
                background: "#0a0f1a",
                color: "#ff9aac"
              }}
            >
              {this.state.message}
            </pre>
          </section>
        </main>
      );
    }

    return this.props.children;
  }
}

const rootElement = document.getElementById("root");

if (!rootElement) {
  throw new Error('Root element "#root" was not found.');
}

createRoot(rootElement).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>
);
