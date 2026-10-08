import { Component, type ReactNode } from 'react';

type Props = { children: ReactNode };
type State = { failed: boolean };

// The 3D scenes are decoration. If one can't load (its chunk failed to
// download, or the browser has no WebGL), drop it instead of letting the
// error take down the whole page.
class SceneBoundary extends Component<Props, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.warn('3D scene unavailable, continuing without it:', error);
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export default SceneBoundary;
