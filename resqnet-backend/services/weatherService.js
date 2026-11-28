// services/weatherService.js
const axios = require('axios');
const { safeWrite, firestoreAvailable } = require('../utils/firestore');
const { DEMO_REGION } = require('../data/demoRegion');

const OWM_URL = 'https://api.openweathermap.org/data/2.5/weather';
const TIMEOUT_MS = 4000;

async function fetchWeather(lat = DEMO_REGION.center.lat, lon = DEMO_REGION.center.lon) {
  const apiKey = process.env.OPENWEATHER_API_KEY;
  let result;
  let source = 'live';

  if (!apiKey) {
    result = fallback();
    source = 'cached_fallback_no_key';
  } else {
    try {
      const { data } = await axios.get(OWM_URL, {
        params: { lat, lon, appid: apiKey, units: 'metric' },
        timeout: TIMEOUT_MS,
      });
      result = {
        windSpeedKph: Number((data.wind.speed * 3.6).toFixed(1)),
        windDirectionDeg: data.wind.deg,
        humidityPercent: data.main.humidity,
        temperatureC: data.main.temp,
      };
    } catch (err) {
      console.warn('[weatherService] live fetch failed, using cached fallback:', err.message);
      result = fallback();
      source = 'cached_fallback_error';
    }
  }

  const normalized = normalize(result);
  const logEntry = {
    ...result,
    normalized,
    source,
    fetchedAt: new Date().toISOString(),
  };

  // Hard requirement: log every fetch to Firestore with ISO timestamp.
  // Fast-paths internally if Firestore isn't configured — never blocks.
  if (firestoreAvailable) {
    await safeWrite('environment_logs', undefined, { type: 'weather', ...logEntry });
  }

  return logEntry;
}

function fallback() {
  return { ...DEMO_REGION.cachedEnvironment };
}

function normalize(result) {
  return {
    windSpeed01: Math.min(1, result.windSpeedKph / 80), // 80kph ~ extreme wind ceiling
    humidity01: Math.min(1, Math.max(0, result.humidityPercent / 100)),
    temperature01: Math.min(1, Math.max(0, (result.temperatureC + 10) / 60)), // -10C..50C range
  };
}

module.exports = { fetchWeather, normalize };
