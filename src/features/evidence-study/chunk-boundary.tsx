import { Component, type ReactNode } from "react";
import { Button } from "@/components/ui/button";

/**
 * Keeps the rest of the app usable when a lazily loaded screen cannot be fetched, for example
 * after the site was rebuilt while a tab stayed open. React.lazy caches the failure, so recovery
 * is a page reload.
 */
export class ChunkBoundary extends Component<
  { children: ReactNode; what: string },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="prototype-error study-alert" role="alert">
        <p>Nie udało się wczytać ekranu „{this.props.what}”. Odśwież stronę i spróbuj ponownie.</p>
        <Button variant="outline" size="sm" onClick={() => window.location.reload()}>
          Odśwież stronę
        </Button>
      </div>
    );
  }
}
