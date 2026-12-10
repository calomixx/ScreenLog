/// <reference types="vite/client" />

import { useCallback, useEffect, useRef, useState } from 'react';

// Vite import.meta.env type declaration

interface FirebaseServices {
  auth: any;
  db: any;
  app: any;
  functions: any;
  storage: any;
}

let firebasePromise: Promise<FirebaseServices> | null = null;
let firebaseInitialized = false;

async function loadFirebase(): Promise<FirebaseServices> {
  // Dynamic imports - only loaded when needed
  const [
    { initializeApp, getApps, getApp },
    { getAuth, connectAuthEmulator },
    { getFirestore, connectFirestoreEmulator },
    { getFunctions, connectFunctionsEmulator },
    { getStorage, connectStorageEmulator },
  ] = await Promise.all([
    import('firebase/app'),
    import('firebase/auth'),
    import('firebase/firestore'),
    import('firebase/functions'),
    import('firebase/storage'),
  ]);

  const firebaseConfig = {
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appId: import.meta.env.VITE_FIREBASE_APP_ID,
  };

  const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
  const auth = getAuth(app);
  const db = getFirestore(app);
  const functions = getFunctions(app);
  const storage = getStorage(app);

  // Connect to emulators in development
  if (import.meta.env.DEV && import.meta.env.VITE_USE_FIREBASE_EMULATORS === 'true') {
    connectAuthEmulator(auth, 'http://localhost:9099', { disableWarnings: true });
    connectFirestoreEmulator(db, 'localhost', 8080);
    connectFunctionsEmulator(functions, 'localhost', 5001);
    connectStorageEmulator(storage, 'localhost', 9199);
  }

  return { auth, db, app, functions, storage };
}

export function useFirebase() {
  const [services, setServices] = useState<FirebaseServices | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const initializedRef = useRef(false);

  const initialize = useCallback(async () => {
    if (services || loading || initializedRef.current) return services;

    initializedRef.current = true;
    setLoading(true);
    setError(null);

    try {
      if (!firebasePromise) {
        firebasePromise = loadFirebase();
      }
      const loaded = await firebasePromise;
      setServices(loaded);
      firebaseInitialized = true;
      return loaded;
    } catch (err) {
      const error = err instanceof Error ? err : new Error('Failed to initialize Firebase');
      setError(error);
      throw error;
    } finally {
      setLoading(false);
    }
  }, [services, loading]);

  // Auto-initialize when hook is first used
  useEffect(() => {
    initialize();
  }, [initialize]);

  return {
    ...services,
    loading,
    error,
    initialize,
    isInitialized: !!services,
  };
}

// Specific hooks for each service
export function useFirebaseAuth() {
  const { auth, loading, error, initialize } = useFirebase();
  return { auth, loading, error, initialize };
}

export function useFirestore() {
  const { db, loading, error, initialize } = useFirebase();
  return { db, loading, error, initialize };
}

export function useFirebaseFunctions() {
  const { functions, loading, error, initialize } = useFirebase();
  return { functions, loading, error, initialize };
}

export function useFirebaseStorage() {
  const { storage, loading, error, initialize } = useFirebase();
  return { storage, loading, error, initialize };
}

// Hook that initializes Firebase only when user is authenticated
export function useFirebaseOnAuth(authUser: any) {
  const { auth, db, loading, error, initialize, isInitialized } = useFirebase();

  useEffect(() => {
    if (authUser && !isInitialized) {
      initialize();
    }
  }, [authUser, isInitialized, initialize]);

  return { auth, db, loading, error, isInitialized };
}