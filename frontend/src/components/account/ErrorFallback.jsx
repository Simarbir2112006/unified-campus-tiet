import { Home, RotateCw, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusPage } from "./StatusPage";

/** Error-boundary fallback. Works with react-error-boundary's props or a plain onReset.
 * "Go home" is a plain link so it also works outside the router and reloads a clean app. */
export default function ErrorFallback({ resetErrorBoundary, onReset }) {
  const reset = resetErrorBoundary || onReset;
  return (
    <StatusPage
      role="alert"
      icon={TriangleAlert}
      title="Something went wrong"
      actions={
        <>
          {reset && (
            <Button onClick={reset}>
              <RotateCw aria-hidden="true" />
              Try again
            </Button>
          )}
          <Button asChild variant="secondary">
            <a href="/">
              <Home aria-hidden="true" />
              Go home
            </a>
          </Button>
        </>
      }
    >
      This page stopped working. Try again, or go back to the home page. If it keeps happening, reload the app.
    </StatusPage>
  );
}
