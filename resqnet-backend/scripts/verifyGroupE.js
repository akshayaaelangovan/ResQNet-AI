// scripts/verifyGroupE.js
// Group E: welfare-check + donation full write->read-back cycle,
// and status lifecycle test (Reported -> Dispatched -> Resolved).
// Requires the server to be running (npm start) — hits live HTTP endpoints.

const BASE = 'http://localhost:4000';
let failures = 0;

function check(label, condition, detail = '') {
  if (condition) {
    console.log(`[PASS] ${label}`);
  } else {
    console.log(`[FAIL] ${label}${detail ? ' — ' + detail : ''}`);
    failures++;
  }
}

async function main() {
  console.log('--- ResQNet Group E: Welfare-Check / Donation Verification ---\n');

  // ---------------------------------------------------------------
  // 1. Welfare-check write -> read-back cycle
  // ---------------------------------------------------------------
  console.log('1. Welfare-check write -> read-back');
  const createRes = await fetch(`${BASE}/api/welfare-check`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      reporterName: 'Group E Tester',
      reporterContact: '+91-9999999999',
      subjectDescription: 'Elderly couple, home near ridge line',
      situationDetails: 'Smoke visible, no transport out',
      location: { x: 3, y: 3 },
      vulnerabilityFlags: ['elderly', 'no phone'],
    }),
  });
  const createBody = await createRes.json();
  check('POST /api/welfare-check returns 201 + success', createRes.status === 201 && createBody.success === true, JSON.stringify(createBody));
  check('Response includes framing note (not a rescue guarantee)', typeof createBody.note === 'string' && createBody.note.length > 0);

  const reportId = createBody.report && createBody.report.reportId;
  check('Created report has a reportId and status=Reported', !!reportId && createBody.report.status === 'Reported');

  const listRes = await fetch(`${BASE}/api/welfare-check`);
  const listBody = await listRes.json();
  const found = listBody.reports && listBody.reports.find((r) => r.reportId === reportId);
  check('GET /api/welfare-check includes the newly created report', !!found, `reportId=${reportId}`);
  check(
    'Read-back fields match what was written',
    found && found.reporterName === 'Group E Tester' && JSON.stringify(found.vulnerabilityFlags) === JSON.stringify(['elderly', 'no phone']),
    JSON.stringify(found)
  );
  check('GET response includes priorityScore (ranked by priorityScoring)', found && typeof found.priorityScore === 'number');

  // ---------------------------------------------------------------
  // 2. Status lifecycle: Reported -> Dispatched -> Resolved
  // ---------------------------------------------------------------
  console.log('\n2. Welfare-check status lifecycle');
  if (reportId) {
    const toDispatched = await fetch(`${BASE}/api/welfare-check/${reportId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'Dispatched' }),
    });
    const dispatchedBody = await toDispatched.json();
    check(
      'Reported -> Dispatched succeeds',
      toDispatched.status === 200 && dispatchedBody.report.status === 'Dispatched',
      JSON.stringify(dispatchedBody)
    );
    check('statusUpdatedAt timestamp set on transition', !!dispatchedBody.report.statusUpdatedAt);

    const toResolved = await fetch(`${BASE}/api/welfare-check/${reportId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'Resolved' }),
    });
    const resolvedBody = await toResolved.json();
    check(
      'Dispatched -> Resolved succeeds',
      toResolved.status === 200 && resolvedBody.report.status === 'Resolved',
      JSON.stringify(resolvedBody)
    );

    const invalidStatus = await fetch(`${BASE}/api/welfare-check/${reportId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'Vaporized' }),
    });
    check('Invalid status value rejected with 400', invalidStatus.status === 400);

    const bogusId = await fetch(`${BASE}/api/welfare-check/not-a-real-id/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'Dispatched' }),
    });
    check('Unknown report id returns 404', bogusId.status === 404);
  } else {
    check('Status lifecycle skipped — no reportId from step 1', false, 'creation failed upstream');
  }

  // ---------------------------------------------------------------
  // 3. Missing required fields rejected
  // ---------------------------------------------------------------
  console.log('\n3. Welfare-check validation');
  const badCreate = await fetch(`${BASE}/api/welfare-check`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ subjectDescription: 'missing reporterName and location' }),
  });
  check('POST without reporterName/location returns 400', badCreate.status === 400);

  // ---------------------------------------------------------------
  // 4. Donation write -> read-back cycle (running total accuracy)
  // ---------------------------------------------------------------
  console.log('\n4. Donation write -> read-back');
  const totalBeforeRes = await fetch(`${BASE}/api/donation/total`);
  const totalBeforeBody = await totalBeforeRes.json();
  const totalBefore = totalBeforeBody.runningTotal;

  const donation1 = await fetch(`${BASE}/api/donation`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ amount: 500, currency: 'INR', targetZoneId: 'zone-critical', testPaymentId: 'test_pay_1' }),
  });
  const donation1Body = await donation1.json();
  check('POST /api/donation #1 returns 201 + success', donation1.status === 201 && donation1Body.success === true, JSON.stringify(donation1Body));
  check('Donation #1 running total = before + 500', donation1Body.runningTotal === totalBefore + 500, `got ${donation1Body.runningTotal}, expected ${totalBefore + 500}`);

  const donation2 = await fetch(`${BASE}/api/donation`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ amount: 250, currency: 'INR', testPaymentId: 'test_pay_2' }),
  });
  const donation2Body = await donation2.json();
  check('Donation #2 running total = before + 750', donation2Body.runningTotal === totalBefore + 750, `got ${donation2Body.runningTotal}, expected ${totalBefore + 750}`);

  const totalAfterRes = await fetch(`${BASE}/api/donation/total`);
  const totalAfterBody = await totalAfterRes.json();
  check(
    'GET /api/donation/total matches sum of both writes (read-back correctness)',
    totalAfterBody.runningTotal === totalBefore + 750,
    `got ${totalAfterBody.runningTotal}, expected ${totalBefore + 750}`
  );

  // ---------------------------------------------------------------
  // 5. Donation validation — invalid amounts rejected
  // ---------------------------------------------------------------
  console.log('\n5. Donation validation');
  const zeroAmount = await fetch(`${BASE}/api/donation`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ amount: 0 }),
  });
  check('Zero amount rejected with 400', zeroAmount.status === 400);

  const negativeAmount = await fetch(`${BASE}/api/donation`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ amount: -100 }),
  });
  check('Negative amount rejected with 400', negativeAmount.status === 400);

  const nonNumericAmount = await fetch(`${BASE}/api/donation`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ amount: 'a lot' }),
  });
  check('Non-numeric amount rejected with 400', nonNumericAmount.status === 400);

  // ---------------------------------------------------------------
  console.log('\n--- Summary ---');
  if (failures === 0) {
    console.log('Group E verification: COMPLETE — all checks passed');
  } else {
    console.log(`Group E verification: FAILED — ${failures} check(s) did not pass. See [FAIL] lines above.`);
  }
  process.exitCode = failures === 0 ? 0 : 1;
}

main().catch((err) => {
  console.error('Group E script crashed:', err);
  process.exitCode = 1;
});