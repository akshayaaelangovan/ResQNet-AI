// scripts/resetTestData.js
// Deletes leftover test/verification documents from the welfare_checks
// collection so Firestore stays clean between demo runs.
//
// Only deletes docs that match a known test signature:
//   - reporterName === 'Group E Tester'  (from verifyGroupE.js)
//   - _verification === true             (from Group B's write-check script)
//
// Never touches any other document. Safe to run repeatedly.
//
// Usage: node scripts/resetTestData.js

require('dotenv').config();
const { db, firestoreAvailable } = require('../utils/firestore');

async function main() {
  if (!firestoreAvailable || !db) {
    console.log('[resetTestData] Firestore not available — nothing to clean (in-memory mode resets on server restart anyway).');
    return;
  }

  const snap = await db.collection('welfare_checks').get();
  const toDelete = [];

  snap.forEach((doc) => {
    const data = doc.data();
    if (data._verification === true || data.reporterName === 'Group E Tester') {
      toDelete.push(doc.ref);
    }
  });

  if (toDelete.length === 0) {
    console.log('[resetTestData] No test documents found. Collection is already clean.');
    return;
  }

  console.log(`[resetTestData] Deleting ${toDelete.length} test document(s)...`);
  await Promise.all(toDelete.map((ref) => ref.delete()));
  console.log('[resetTestData] Done.');
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('[resetTestData] Failed:', err);
    process.exit(1);
  });