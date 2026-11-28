// utils/memoryStore.js
// Simple in-memory fallback collections, mirroring the Firestore ones,
// used only when Firestore isn't configured — keeps welfare-check and
// donation flows fully demoable offline.

const welfareChecks = new Map();
const donations = new Map();
let donationTotal = 0;

module.exports = {
  welfareChecks,
  donations,
  getDonationTotal: () => donationTotal,
  addDonation: (amount) => {
    donationTotal += amount;
  },
};
