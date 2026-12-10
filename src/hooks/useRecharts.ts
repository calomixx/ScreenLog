import { useCallback, useState } from 'react';

// Lazy-loaded Recharts components - only loads when statistics view is accessed
let rechartsPromise: Promise<any> | null = null;

async function loadRecharts() {
  if (rechartsPromise) return rechartsPromise;

  rechartsPromise = import('./recharts-components').then((module) => ({
    ...module,
  }));

  return rechartsPromise;
}

export function useRecharts() {
  const [components, setComponents] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const load = useCallback(async () => {
    if (components) return components;
    if (loading) return new Promise((resolve) => {
      const check = setInterval(() => {
        if (components) {
          clearInterval(check);
          resolve(components);
        }
      }, 50);
    });

    setLoading(true);
    setError(null);
    try {
      const loaded = await loadRecharts();
      setComponents(loaded);
      return loaded;
    } catch (err) {
      const error = err instanceof Error ? err : new Error('Failed to load Recharts');
      setError(error);
      throw error;
    } finally {
      setLoading(false);
    }
  }, [components, loading]);

  return {
    ...components,
    loading,
    error,
    load,
    isLoaded: !!components,
  };
}

// Preload function for route preloading
export function preloadRecharts() {
  if (!rechartsPromise) {
    loadRecharts().catch(console.warn);
  }
}

// Check if Recharts is loaded
export function isRechartsLoaded() {
  return !!rechartsPromise;
}