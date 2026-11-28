// scripts/verifyFirestore.js
// Group B verification: confirms real Firestore writes + read-backs for the
// four collections called out in the checklist, with ISO timestamps.
//
// Run from project root:  node scripts/verifyFirestore.js

require('dotenv').config();
const { firestoreAvailable, safeWrite, safeGet, safeQuery } = require('../utils/firestore');

const COLLECTIONS = ['environment_logs', 'zones', 'welfare_checks', 'donations'];

function isIsoString(value) {
  return typeof value === 'string' && !Number.isNaN(Date.parse(value)) && value.includes('T');
}

async function verifyCollection(name) {
  const docId = `verify_${name}_${Date.now()}`;
  const nowIso = new Date().toISOString();

  const payload = {
    _verification: true,
    collection: name,
    createdAt: nowIso,
    note: 'Group B automated verification write — safe to delete manually in console.',
  };

  const writeOk = await safeWrite(name, docId, payload);
  if (!writeOk) {
    return { name, pass: false, reason: 'safeWrite returned false (firestore unavailable or write threw)' };
  }

  const readBack = await safeGet(name, docId);
  if (!readBack) {
    return { name, pass: false, reason: 'safeGet returned null after a supposedly successful write' };
  }

  if (!isIsoString(readBack.createdAt)) {
    return { name, pass: false, reason: `createdAt is not a valid ISO string: ${readBack.createdAt}` };
  }

  const queried = await safeQuery(name, (ref) => ref.where('_verification', '==', true));
  const foundInQuery = queried.some((d) => d.id === docId);

  return {
    name,
    pass: true,
    docId,
    createdAt: readBack.createdAt,
    foundInQuery,
  };
}

(async () => {
  console.log('--- ResQNet Group B: Firestore Verification ---\n');

  if (!firestoreAvailable) {
    console.error('firestoreAvailable is FALSE. Check your .env FIREBASE_SERVICE_ACCOUNT_PATH');
    console.error('or FIREBASE_SERVICE_ACCOUNT_JSON, then re-run `npm start` to confirm the');
    console.error('"[firestore] Connected" log line appears before running this script.\n');
    process.exit(1);
  }

  console.log('firestoreAvailable = true. Running write -> read-back checks...\n');

  const results = [];
  for (const name of COLLECTIONS) {
    // eslint-disable-next-line no-await-in-loop
    const result = await verifyCollection(name);
    results.push(result);
    if (result.pass) {
      console.log(`[PASS] ${name}`);
      console.log(`       doc id     : ${result.docId}`);
      console.log(`       createdAt  : ${result.createdAt}  (valid ISO)`);
      console.log(`       query hit  : ${result.foundInQuery ? 'yes' : 'no (non-fatal, check index/rules)'}\n`);
    } else {
      console.log(`[FAIL] ${name}`);
      console.log(`       reason     : ${result.reason}\n`);
    }
  }

  const allPass = results.every((r) => r.pass);
  console.log('--- Summary ---');
  results.forEach((r) => console.log(`${r.pass ? 'PASS' : 'FAIL'}  ${r.name}`));
  console.log(`\nGroup B verification: ${allPass ? 'COMPLETE' : 'INCOMPLETE — see FAIL reasons above'}`);

  process.exit(allPass ? 0 : 1);
})();