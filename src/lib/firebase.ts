import { getApp, getApps, initializeApp } from "firebase/app";
import { getAuth, onAuthStateChanged, signInAnonymously } from "firebase/auth";
import type { User } from "firebase/auth";
import { doc, getDocFromServer, getFirestore } from "firebase/firestore";

const FIRESTORE_DATABASE_ID = "default"; // your database is named "default", not "(default)"

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

const requiredConfigKeys = ["apiKey", "authDomain", "projectId", "appId"] as const;

const missingConfig = requiredConfigKeys.filter((key) => !firebaseConfig[key]);

if (missingConfig.length > 0) {
  throw new Error(`Firebase config is missing: ${missingConfig.join(", ")}`);
}

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

if (
  app.options.projectId !== firebaseConfig.projectId ||
  app.options.appId !== firebaseConfig.appId
) {
  console.warn(
    "[Firebase debug] Existing Firebase app config differs from .env.",
    {
      activeProjectId: app.options.projectId,
      expectedProjectId: firebaseConfig.projectId,
      hint: "Stop and restart the Next.js dev server.",
    },
  );
}

export const db = getFirestore(app, FIRESTORE_DATABASE_ID);
export const auth = getAuth(app);

/**
 * Resolves with a signed-in user, signing in anonymously if needed.
 * Call (and await) this before any Firestore read/write, because the
 * security rules require request.auth != null.
 */
let signInPromise: Promise<User> | null = null;

export function ensureSignedIn(): Promise<User> {
  if (auth.currentUser) return Promise.resolve(auth.currentUser);

  if (!signInPromise) {
    signInPromise = new Promise<User>((resolve, reject) => {
      const unsubscribe = onAuthStateChanged(
        auth,
        (user) => {
          if (user) {
            unsubscribe();
            resolve(user);
          } else {
            signInAnonymously(auth).catch((error) => {
              unsubscribe();
              signInPromise = null;
              reject(error);
            });
          }
        },
        (error) => {
          unsubscribe();
          signInPromise = null;
          reject(error);
        },
      );
    });
  }

  return signInPromise;
}

export async function debugFirestoreConnection(): Promise<void> {
  const target = {
    projectId: app.options.projectId,
    databaseId: FIRESTORE_DATABASE_ID,
    collection: "adhbhut",
    document: "charter-party-data",
  };

  console.info("[Firestore debug] Testing server read:", target);

  try {
    const user = await ensureSignedIn();
    const snapshot = await getDocFromServer(
      doc(db, target.collection, target.document),
    );

    console.info("[Firestore debug] Server read succeeded:", {
      ...target,
      uid: user.uid,
      documentExists: snapshot.exists(),
    });
  } catch (error) {
    const details =
      error instanceof Error
        ? {
            name: error.name,
            message: error.message,
            code: "code" in error ? error.code : undefined,
          }
        : { message: String(error) };

    console.error("[Firestore debug] Server read failed:", {
      ...target,
      ...details,
    });
  }
}