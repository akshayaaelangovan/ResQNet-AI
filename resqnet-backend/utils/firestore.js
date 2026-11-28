// utils/firestore.js
// Central Firestore initializer. Never throws on missing credentials —
// instead exposes `firestoreAvailable` so every service/route can fast-path
// around Firestore entirely when it's not configured, per the reliability rule.

const admin = require('firebase-admin');

let db = null;
let firestoreAvailable = false;

function initFirestore() {
  try {
    const inlineJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
    const filePath = process.env.FIREBASE_SERVICE_ACCOUNT_PATH;

    let credential = null;

    if (inlineJson && inlineJson.trim().length > 0) {
      const parsed = JSON.parse(inlineJson);
      credential = admin.credential.cert(parsed);
    } else if (filePath && filePath.trim().length > 0) {
      // eslint-disable-next-line global-require, import/no-dynamic-require
      const serviceAccount = require(filePath);
      credential = admin.credential.cert(serviceAccount);
    }

    if (!credential) {
      console.warn('[firestore] No credentials configured — running in fast in-memory fallback mode.');
      return;
    }

    if (!admin.apps.length) {
      admin.initializeApp({ credential });
    }
    db = admin.firestore();
    firestoreAvailable = true;
    console.log('[firestore] Connected — live Firestore mode enabled.');
  } catch (err) {
    console.warn('[firestore] Init failed, falling back to in-memory mode:', err.message);
    db = null;
    firestoreAvailable = false;
  }
}

initFirestore();

/**
 * Safe write — never throws, never blocks the request/demo on failure.
 * Returns true if the write succeeded, false otherwise.
 */
async function safeWrite(collection, docId, data) {
  if (!firestoreAvailable || !db) return false;
  try {
    const ref = docId ? db.collection(collection).doc(docId) : db.collection(collection).doc();
    await ref.set(data, { merge: true });
    return true;
  } catch (err) {
    console.warn(`[firestore] safeWrite failed for ${collection}:`, err.message);
    return false;
  }
}

/**
 * Safe read of a single doc. Returns null on any failure or if unavailable.
 */
async function safeGet(collection, docId) {
  if (!firestoreAvailable || !db) return null;
  try {
    const snap = await db.collection(collection).doc(docId).get();
    return snap.exists ? snap.data() : null;
  } catch (err) {
    console.warn(`[firestore] safeGet failed for ${collection}/${docId}:`, err.message);
    return null;
  }
}

/**
 * Safe query of a collection with optional ordering/limit. Returns [] on failure.
 * queryFn receives the collection ref and should return a query (or the ref itself).
 */
async function safeQuery(collection, queryFn) {
  if (!firestoreAvailable || !db) return [];
  try {
    const ref = db.collection(collection);
    const query = queryFn ? queryFn(ref) : ref;
    const snap = await query.get();
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch (err) {
    console.warn(`[firestore] safeQuery failed for ${collection}:`, err.message);
    return [];
  }
}

module.exports = {
  admin,
  get db() {
    return db;
  },
  get firestoreAvailable() {
    return firestoreAvailable;
  },
  safeWrite,
  safeGet,
  safeQuery,
};
