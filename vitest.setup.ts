import '@testing-library/jest-dom';
import { vi } from 'vitest';

// Mock firebase
vi.mock('./src/lib/firebase', () => ({
  auth: { currentUser: null },
  db: {},
}));

// Mock canvas-confetti
vi.mock('canvas-confetti', () => ({
  default: vi.fn(),
}));

// Mock lucide-react icons
vi.mock('lucide-react', () => {
  const icons = {};
  return new Proxy(icons, {
    get(_, prop) {
      return () => null;
    },
  });
});

// Mock framer-motion
vi.mock('motion/react', () => ({
  motion: new Proxy({}, {
    get(_, prop) {
      return (props: any) => ({ type: 'div', props: { children: props.children, ...props } });
    },
  }),
  AnimatePresence: ({ children }: any) => children,
}));

// Suppress console.error in tests unless explicitly testing it
const originalError = console.error;
beforeAll(() => {
  console.error = (...args) => {
    if (args[0]?.includes?.('Warning: ReactDOM.render is no longer supported')) return;
    originalError.call(console, ...args);
  };
});
afterAll(() => {
  console.error = originalError;
});