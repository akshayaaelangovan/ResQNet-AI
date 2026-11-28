// routes/donation.js
// Razorpay/Stripe integration here is TEST/SANDBOX MODE ONLY — this route
// assumes the frontend has already completed a test-mode checkout and is
// reporting the confirmed result; it never handles real payment credentials.

const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { safeWrite, safeQuery, firestoreAvailable } = require('../utils/firestore');
const { donations, addDonation, getDonationTotal } = require('../utils/memoryStore');
const { broadcast } = require('../websocket/simSocket');
const { requireAuth } = require('../utils/authMiddleware');

const router = express.Router();

// POST /api/donation — log a confirmed test-mode payment
router.post('/', requireAuth, async (req, res) => {
  try {
    const { amount, currency = 'INR', targetZoneId, testPaymentId } = req.body || {};

    if (!amount || typeof amount !== 'number' || amount <= 0) {
      return res.status(400).json({ success: false, error: 'A positive numeric amount is required.' });
    }

    const donationId = uuidv4();
    const donation = {
      donationId,
      amount,
      currency,
      targetZoneId: targetZoneId || null,
      testPaymentId: testPaymentId || null,
      mode: 'test',
      loggedAt: new Date().toISOString(),
    };

    donations.set(donationId, donation);
    addDonation(amount);

    if (firestoreAvailable) {
      await safeWrite('donations', donationId, donation);
    }

    const total = await getRunningTotal();
    broadcast({ type: 'donation_created', donation, runningTotal: total });

    res.status(201).json({ success: true, donation, runningTotal: total });
  } catch (err) {
    console.error('[donation POST] error:', err);
    res.status(500).json({ success: false, error: 'Failed to log donation.' });
  }
});

// GET /api/donation/total
router.get('/total', async (req, res) => {
  try {
    const total = await getRunningTotal();
    res.json({ success: true, runningTotal: total });
  } catch (err) {
    console.error('[donation/total] error:', err);
    res.status(500).json({ success: false, error: 'Failed to fetch donation total.' });
  }
});

async function getRunningTotal() {
  if (firestoreAvailable) {
    const docs = await safeQuery('donations');
    if (docs.length) {
      return docs.reduce((sum, d) => sum + (d.amount || 0), 0);
    }
  }
  return getDonationTotal();
}

module.exports = router;
