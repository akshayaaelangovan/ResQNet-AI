// server.js
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const http = require('http');

const { firestoreAvailable } = require('./utils/firestore');
const { initWebSocket } = require('./websocket/simSocket');

const environmentRoutes = require('./routes/environment');
const simulationRoutes = require('./routes/simulation');
const zonesRoutes = require('./routes/zones');
const evacuationRoutes = require('./routes/evacuation');
const resourcesRoutes = require('./routes/resources');
const welfareCheckRoutes = require('./routes/welfareCheck');
const donationRoutes = require('./routes/donation');

const app = express();
app.use(cors({
  origin: [
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'http://localhost:4173',
  ],
  credentials: true,
}));
app.use(express.json());

// Basic request log — helpful during judge-time debugging.
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} ${req.method} ${req.path}`);
  next();
});

app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    status: 'ok',
    firestoreAvailable,
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
    time: new Date().toISOString(),
  });
});

app.use('/api/environment', environmentRoutes);
app.use('/api/simulation', simulationRoutes);
app.use('/api/zones', zonesRoutes);
app.use('/api/evacuation', evacuationRoutes);
app.use('/api/resources', resourcesRoutes);
app.use('/api/welfare-check', welfareCheckRoutes);
app.use('/api/donation', donationRoutes);

// Catch-all 404
app.use((req, res) => {
  res.status(404).json({ success: false, error: `Not found: ${req.method} ${req.path}` });
});

// Global error handler — guarantees no unhandled exception ever produces a
// blank/broken response to the frontend.
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error('[unhandled error]', err);
  res.status(500).json({ success: false, error: 'Internal server error.' });
});

const PORT = process.env.PORT || 4000;
const server = http.createServer(app);
initWebSocket(server);

server.listen(PORT, () => {
  console.log(`ResQNet backend listening on port ${PORT}`);
  console.log(`Firestore available: ${firestoreAvailable}`);
});

process.on('unhandledRejection', (reason) => {
  console.error('[unhandledRejection]', reason);
});
process.on('uncaughtException', (err) => {
  console.error('[uncaughtException]', err);
});

module.exports = { app, server };
