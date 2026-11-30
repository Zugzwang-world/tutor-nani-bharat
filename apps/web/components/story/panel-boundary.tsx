"use client";
// A panel that fails (its code did not load, say after a new deployment replaced the files) shows a plain line with
// Reload, instead of taking the whole story down with it.
import { Component, type ReactNode } from "react";

export class PanelBoundary extends Component<{ children: ReactNode; name: string }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(e: unknown) {
    console.warn(`Story panel "${this.props.name}" did not load:`, e);
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="sty-card sty-failed" role="alert">
        <p>
          <b>This part did not load.</b> The site may have just been updated. Reload to carry on.
        </p>
        <button type="button" className="sty-btn" onClick={() => location.reload()}>
          Reload
        </button>
      </div>
    );
  }
}
