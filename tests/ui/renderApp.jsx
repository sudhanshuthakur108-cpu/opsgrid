import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '../../src/app/App';
import { seededState } from '../fixtures';
import { createTestAuth } from '../authTestUtils';

/**
 * Render the full application (all providers + router) at `path` with seeded,
 * non-persisted state. Signed in as the demo user unless `signedIn: false`.
 */
export function renderApp(path = '/dashboard', { state, signedIn = true, auth } = {}) {
  const user = userEvent.setup();
  const testAuth = auth ?? createTestAuth({ signedIn });
  const utils = render(<App initialEntries={[path]} initialState={state ?? seededState()} persist={false} authService={testAuth.service} />);
  return { user, auth: testAuth, ...utils };
}
