// Unmounts every tree a test renders once the test ends. Screens keep timers
// running while they are mounted (for example the ratings refresh in
// AppProvider), and a tree left mounted keeps Jest from exiting.
import { act } from 'react-test-renderer';

const rendered: { unmount: () => void }[] = [];

jest.mock('react-test-renderer', () => {
  const actual = jest.requireActual('react-test-renderer');
  return {
    ...actual,
    create: (...args: Parameters<typeof actual.create>) => {
      const renderer = actual.create(...args);
      rendered.push(renderer);
      return renderer;
    },
  };
});

afterEach(() => {
  act(() => rendered.splice(0).forEach((renderer) => renderer.unmount()));
});
