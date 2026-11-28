// services/notificationService.js
// Sends SMS and WhatsApp alerts via Twilio when an emergency SOS is submitted.
// Includes the nearest safe house as a Google Maps pin in every message.
// Requires TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM_NUMBER in .env

// ── Known safe houses / evacuation shelters near the Uttarakhand demo region ──
const SAFE_HOUSES = [
  { name: 'Chamoli District Relief Camp', lat: 30.4121, lon: 79.3316 },
  { name: 'Rudraprayag Community Shelter', lat: 30.2847, lon: 78.9802 },
  { name: 'Pauri Garhwal Evacuation Centre', lat: 29.9748, lon: 79.0193 },
  { name: 'Srinagar (Garhwal) Safe Zone', lat: 30.2208, lon: 78.7758 },
  { name: 'Kotdwar Relief Station', lat: 29.7474, lon: 78.5213 },
  { name: 'Dehradun Civil Lines Shelter', lat: 30.3165, lon: 78.0322 },
  { name: 'Haridwar Emergency Shelter', lat: 29.9457, lon: 78.1642 },
  { name: 'Rishikesh Flood & Fire Safe Zone', lat: 30.0869, lon: 78.2676 },
];

function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
    Math.cos((lat2 * Math.PI) / 180) *
    Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function findNearestSafeHouse(lat, lon) {
  let nearest = SAFE_HOUSES[0];
  let minDist = Infinity;
  for (const sh of SAFE_HOUSES) {
    const d = haversineKm(lat, lon, sh.lat, sh.lon);
    if (d < minDist) { minDist = d; nearest = sh; }
  }
  return { ...nearest, distanceKm: minDist.toFixed(1) };
}

let twilioClient = null;

function getTwilioClient() {
  if (twilioClient) return twilioClient;
  const { TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN } = process.env;
  if (!TWILIO_ACCOUNT_SID || !TWILIO_AUTH_TOKEN ||
    TWILIO_ACCOUNT_SID === 'your_twilio_account_sid_here') {
    console.warn('[notifications] Twilio not configured — SMS/WhatsApp alerts disabled.');
    return null;
  }
  try {
    // eslint-disable-next-line global-require
    const twilio = require('twilio');
    twilioClient = twilio(TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN);
    return twilioClient;
  } catch (err) {
    console.warn('[notifications] Failed to init Twilio:', err.message);
    return null;
  }
}

/**
 * Alert recipients via SMS and WhatsApp about a new SOS report.
 * Includes the nearest safe house as a Google Maps pin.
 * Never throws — failures are logged but don't block the SOS submission.
 */
async function sendEmergencyAlerts(report) {
  const client = getTwilioClient();
  if (!client) return;

  const fromNumber = process.env.TWILIO_FROM_NUMBER;
  if (!fromNumber || fromNumber === '+1XXXXXXXXXX') {
    console.warn('[notifications] TWILIO_FROM_NUMBER not set — skipping alerts.');
    return;
  }

  const recipientNumbers = [
    process.env.ALERT_PHONE_1 || '+917418881692',
    process.env.ALERT_PHONE_2 || '+919361219916',
  ].filter(Boolean);

  // Determine reporter coordinates
  const lat = report.location?.lat ?? 30.0668;
  const lon = report.location?.lon ?? 79.0193;
  const nearest = findNearestSafeHouse(lat, lon);

  const reporterMapsLink = report.mapsLink
    || `https://maps.google.com/?q=${lat},${lon}`;
  const safeHouseMapsLink =
    `https://maps.google.com/?q=${nearest.lat},${nearest.lon}`;

  // Compact message — fits within Twilio trial limits (~320 chars)
  const shortLat = lat.toFixed(4);
  const shortLon = lon.toFixed(4);
  const messageBody =
    `🚨 ResQNet SOS ALERT\n` +
    `📍 maps.google.com/?q=${shortLat},${shortLon}\n` +
    (report.situationDetails ? `Details: ${report.situationDetails.slice(0, 60)}\n` : '') +
    `\n🏠 Safe House (${nearest.distanceKm}km):\n` +
    `${nearest.name}\n` +
    `📌 maps.google.com/?q=${nearest.lat},${nearest.lon}`;

  for (const toNumber of recipientNumbers) {
    // Send SMS
    try {
      await client.messages.create({ body: messageBody, from: fromNumber, to: toNumber });
      console.log(`[notifications] SMS sent to ${toNumber}`);
    } catch (err) {
      console.warn(`[notifications] SMS failed to ${toNumber}:`, err.message);
    }

    // Send WhatsApp (via Twilio Sandbox — recipients must have sent "join <code>" first)
    try {
      const whatsappFrom = process.env.TWILIO_WHATSAPP_FROM || 'whatsapp:+14155238886';
      await client.messages.create({
        body: messageBody,
        from: whatsappFrom,
        to: `whatsapp:${toNumber}`,
      });
      console.log(`[notifications] WhatsApp sent to ${toNumber}`);
    } catch (err) {
      console.warn(`[notifications] WhatsApp failed to ${toNumber}:`, err.message);
    }

    // Make an Automated Voice Call
    try {
      const twiml = `
        <Response>
          <Say voice="alice" language="en-US">
            Emergency! Emergency! A new SOS alert has been reported by ${report.reporterName || 'a citizen'}. 
            Situation details: ${report.situationDetails || 'No details provided'}. 
            Please check the ResQNet dashboard immediately.
          </Say>
        </Response>
      `;
      await client.calls.create({
        twiml: twiml,
        to: toNumber,
        from: fromNumber
      });
      console.log(`[notifications] Voice call initiated to ${toNumber}`);
    } catch (err) {
      console.warn(`[notifications] Voice call failed to ${toNumber}:`, err.message);
    }
  }
}

module.exports = { sendEmergencyAlerts };
