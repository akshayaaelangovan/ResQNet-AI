// websocket/simSocket.js
// Lightweight WebSocket broadcast layer. Standing in for Firestore's
// onSnapshot on the frontend side of things — pushes new welfare-check
// reports, donation totals, and simulation-step updates to every connected
// Fire Department dashboard with no manual refresh.

const WebSocket = require('ws');

let wss = null;

function initWebSocket(server) {
  wss = new WebSocket.Server({ server, path: '/ws' });

  wss.on('connection', (socket) => {
    socket.send(JSON.stringify({ type: 'connected', message: 'ResQNet live channel established.' }));

    socket.on('error', (err) => {
      console.warn('[ws] socket error:', err.message);
    });
  });

  wss.on('error', (err) => {
    console.warn('[ws] server error:', err.message);
  });

  console.log('[ws] WebSocket server attached at /ws');
  return wss;
}

/**
 * Broadcasts a JSON-serializable message to all connected clients.
 * Never throws — a broadcast failure should never break the HTTP response
 * that triggered it.
 */
function broadcast(message) {
  if (!wss) return;
  const payload = JSON.stringify(message);
  wss.clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      try {
        client.send(payload);
      } catch (err) {
        console.warn('[ws] broadcast send failed:', err.message);
      }
    }
  });
}

module.exports = { initWebSocket, broadcast };
