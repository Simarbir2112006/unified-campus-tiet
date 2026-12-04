import { Component } from "react";
import ErrorFallback from "./ErrorFallback";

/** Catches render errors below it and shows ErrorFallback. Pass the pathname as
 * `resetKey` so moving to another page clears the error. */
export default class ErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidUpdate(prevProps) {
    if (this.state.error && prevProps.resetKey !== this.props.resetKey) this.setState({ error: null });
  }

  reset = () => this.setState({ error: null });

  render() {
    if (this.state.error) return <ErrorFallback error={this.state.error} onReset={this.reset} />;
    return this.props.children;
  }
}
