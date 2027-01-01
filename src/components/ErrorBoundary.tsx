import { Component, type ReactNode } from "react";
import { Button, Message } from "./ui";

/** Keeps one broken screen from blanking the app. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.error("Screen crashed:", error);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="px-5">
        <Message
          title="This screen stopped working"
          body="Your saved workouts and anything you were logging are safe. Reload to carry on."
          action={
            <Button variant="primary" onClick={() => location.reload()}>
              Reload
            </Button>
          }
        />
      </div>
    );
  }
}
