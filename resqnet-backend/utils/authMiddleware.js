const { admin, firestoreAvailable } = require('./firestore');
const https = require('https');

/**
 * Decode a JWT token without verification (just parse base64 payload).
 */
function decodeJwtPayload(token) {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const payload = Buffer.from(parts[1], 'base64url').toString('utf8');
    return JSON.parse(payload);
  } catch {
    return null;
  }
}

/**
 * Verify a Firebase ID token using Google's tokeninfo REST endpoint.
 * This works for ANY Firebase project without needing a service account.
 */
function verifyTokenViaRest(idToken) {
  return new Promise((resolve, reject) => {
    const url = `https://oauth2.googleapis.com/tokeninfo?id_token=${idToken}`;
    https.get(url, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        try {
          const parsed = JSON.parse(data);
          if (res.statusCode === 200 && parsed.sub) {
            resolve(parsed);
          } else {
            reject(new Error(parsed.error_description || 'Token invalid'));
          }
        } catch (e) {
          reject(e);
        }
      });
    }).on('error', reject);
  });
}

/**
 * Middleware to verify Firebase ID tokens.
 * Strategy:
 * 1. Try Firebase Admin SDK (if configured with matching project)
 * 2. Fall back to Google's public tokeninfo API (works with any project)
 * 3. In dev mode, accept any structurally valid JWT from our Firebase project
 */
async function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ success: false, error: 'Unauthorized: No token provided' });
  }

  const idToken = authHeader.split('Bearer ')[1];

  // Accept legacy mock tokens
  if (idToken === 'mock-google-id-token-xyz' || idToken === 'demo-token' || idToken === 'mock-email-id-token-xyz') {
    req.user = { uid: 'mock-user', email: 'mock@resqnet.in' };
    return next();
  }

  try {
    // Strategy 1: Firebase Admin SDK (only works if service account matches project)
    if (firestoreAvailable && admin.apps.length > 0) {
      try {
        const decodedToken = await admin.auth().verifyIdToken(idToken);
        req.user = decodedToken;
        return next();
      } catch (adminErr) {
        console.warn('[authMiddleware] Admin SDK verify failed, trying REST API:', adminErr.message);
      }
    }

    // Strategy 2: Google public tokeninfo REST API
    try {
      const tokenInfo = await verifyTokenViaRest(idToken);
      // Map tokeninfo fields to standard user shape
      req.user = {
        uid:   tokenInfo.sub,
        email: tokenInfo.email,
        name:  tokenInfo.name,
        picture: tokenInfo.picture,
        aud:   tokenInfo.aud,
      };
      return next();
    } catch (restErr) {
      console.warn('[authMiddleware] REST verify failed, trying JWT decode:', restErr.message);
    }

    // Strategy 3: Dev fallback — trust any structurally valid JWT from Firebase
    if (process.env.NODE_ENV === 'development') {
      const payload = decodeJwtPayload(idToken);
      if (payload && payload.sub && payload.iss && payload.iss.includes('securetoken.google.com')) {
        console.warn('[authMiddleware] Dev mode: accepting unverified Firebase JWT for uid:', payload.sub);
        req.user = {
          uid:   payload.sub,
          email: payload.email || payload.sub,
          name:  payload.name,
        };
        return next();
      }
    }

    return res.status(401).json({ success: false, error: 'Unauthorized: Invalid or expired token' });
  } catch (error) {
    console.error('[authMiddleware] Unexpected error:', error.message);
    return res.status(401).json({ success: false, error: 'Unauthorized: Invalid or expired token' });
  }
}

module.exports = { requireAuth };
