import { Component } from 'react';
import Button from './Button.jsx';

export default class ErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="mx-auto max-w-lg px-6 py-24">
        <h1 className="text-2xl">This page stopped working</h1>
        <p className="mt-2 mb-6 text-muted">
          Reload to continue. Leave requests, tickets and screenings that were already saved are not affected.
        </p>
        <Button onClick={() => window.location.reload()}>Reload page</Button>
      </main>
    );
  }
}
