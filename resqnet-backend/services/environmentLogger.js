import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const LOG_FILE_PATH = path.join(__dirname, '../logs/environment.log');

export function logEnvironmentData(envData) {
  try {
    const logEntry = {
      timestamp: new Date().toISOString(),
      weather: envData.weather,
      terrainOverview: 'Altitude: ' + (envData.terrain?.centerElevation || 'N/A') + 'm',
      vegetation: envData.vegetation?.density,
      firmsCount: envData.firms?.hotspots?.length || 0
    };
    
    // Append to the JSON Lines log file
    fs.appendFileSync(LOG_FILE_PATH, JSON.stringify(logEntry) + '\n', 'utf8');
  } catch (err) {
    console.error('[environmentLogger] Failed to write to environment log:', err.message);
  }
}
