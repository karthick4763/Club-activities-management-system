const crypto = require('crypto');
const https = require('https');
const jwt = require('jsonwebtoken');
const { query } = require('../config/db');
const { assertMemberApproved, issueSessionToken } = require('../utils/authToken');
const { getFrontendBaseUrl, buildFrontendRedirectUrl } = require('../sso/sso_redirect');

const GOOGLE_AUTH_ENDPOINT = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN_ENDPOINT = 'https://oauth2.googleapis.com/token';
const GOOGLE_USERINFO_ENDPOINT = 'https://www.googleapis.com/oauth2/v3/userinfo';

function getBasePath() {
  const raw = (process.env.BASE_PATH || '/alumnimain/clubactivities').trim();
  return raw === '/' ? '' : raw.replace(/\/+$/, '');
}

function isGoogleConfigured() {
  return Boolean(
    process.env.GOOGLE_CLIENT_ID &&
      process.env.GOOGLE_CLIENT_ID.trim() &&
      process.env.GOOGLE_CLIENT_SECRET &&
      process.env.GOOGLE_CLIENT_SECRET.trim()
  );
}

/**
 * Resolve which frontend base URL to return to after OAuth finishes.
 * Allows local dev origins (localhost / 127.0.0.1) in non-production while preventing open redirects.
 */
function resolveSafeFrontendBase(req) {
  const configuredBase = getFrontendBaseUrl();
  if (process.env.NODE_ENV === 'production') {
    return configuredBase;
  }

  const refererOrOrigin = req.headers.origin || req.headers.referer;
  if (refererOrOrigin) {
    try {
      const parsed = new URL(refererOrOrigin);
      if (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') {
        return `${parsed.origin}${getBasePath()}`;
      }
    } catch (_) {
      // Fall back to configured FRONTEND_URL
    }
  }

  return configuredBase;
}

function resolveGoogleCallbackUrl(req) {
  if (process.env.NODE_ENV !== 'production') {
    const refererOrOrigin = req.headers.origin || req.headers.referer;
    const host = (req.headers['x-forwarded-host'] || req.headers.host || '').trim();
    if (refererOrOrigin) {
      try {
        const parsed = new URL(refererOrOrigin);
        if (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') {
          return `${parsed.origin}${getBasePath()}/api/auth/oauth/google/callback`;
        }
      } catch (_) {}
    }
    if (host.startsWith('localhost:') || host.startsWith('127.0.0.1:')) {
      const proto = req.headers['x-forwarded-proto'] || 'http';
      return `${proto}://${host}${getBasePath()}/api/auth/oauth/google/callback`;
    }
  }

  if (process.env.GOOGLE_CALLBACK_URL && process.env.GOOGLE_CALLBACK_URL.trim()) {
    return process.env.GOOGLE_CALLBACK_URL.trim();
  }

  return `${getFrontendBaseUrl()}/api/auth/oauth/google/callback`;
}

function redirectWithFrontendParam(res, frontendBase, paramName, value) {
  const base = (frontendBase || getFrontendBaseUrl()).replace(/\/+$/, '');
  const url = new URL(`${base}/login`);
  url.searchParams.set(paramName, value);
  return res.redirect(302, url.toString());
}

/**
 * Minimal HTTPS JSON request helper built on Node's native `https` module.
 */
function httpsRequestJson(targetUrl, options = {}, bodyStr = null) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(targetUrl);
    const req = https.request(
      {
        hostname: parsed.hostname,
        port: parsed.port || 443,
        path: parsed.pathname + parsed.search,
        method: options.method || 'GET',
        headers: options.headers || {}
      },
      (res) => {
        let raw = '';
        res.on('data', (chunk) => {
          raw += chunk;
        });
        res.on('end', () => {
          let data;
          try {
            data = raw ? JSON.parse(raw) : {};
          } catch (_) {
            data = { raw };
          }
          if (res.statusCode >= 200 && res.statusCode < 300) {
            resolve(data);
          } else {
            const err = new Error(data.error_description || data.error || `HTTP ${res.statusCode}`);
            err.status = res.statusCode;
            err.data = data;
            reject(err);
          }
        });
      }
    );

    req.on('error', reject);
    if (bodyStr) {
      req.write(bodyStr);
    }
    req.end();
  });
}

/**
 * GET /api/auth/oauth/providers
 * Reports which OAuth providers are configured without exposing credentials.
 */
async function getOAuthProviders(req, res) {
  return res.status(200).json({
    success: true,
    providers: {
      google: isGoogleConfigured()
    }
  });
}

/**
 * GET /api/auth/oauth/google
 * Initiates Google OAuth 2.0 Authorization Code flow with signed CSRF state.
 */
async function startGoogleOAuth(req, res) {
  const frontendBase = resolveSafeFrontendBase(req);

  if (!isGoogleConfigured()) {
    return redirectWithFrontendParam(
      res,
      frontendBase,
      'sso_error',
      'Google OAuth is not configured yet. Please set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in server/.env.'
    );
  }

  const callbackUrl = resolveGoogleCallbackUrl(req);
  const stateToken = jwt.sign(
    {
      purpose: 'google_oauth',
      nonce: crypto.randomBytes(16).toString('hex'),
      frontendBase,
      callbackUrl
    },
    process.env.JWT_SECRET,
    { expiresIn: '10m' }
  );

  const authUrl = new URL(GOOGLE_AUTH_ENDPOINT);
  authUrl.searchParams.set('client_id', process.env.GOOGLE_CLIENT_ID.trim());
  authUrl.searchParams.set('redirect_uri', callbackUrl);
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set('scope', 'openid email profile');
  authUrl.searchParams.set('access_type', 'online');
  authUrl.searchParams.set('prompt', 'select_account');
  authUrl.searchParams.set('state', stateToken);

  return res.redirect(302, authUrl.toString());
}

/**
 * GET /api/auth/oauth/google/callback
 * Validates state, exchanges authorization code, verifies Google email, and logs in existing registered users only.
 */
async function handleGoogleOAuthCallback(req, res) {
  const { code, state, error: oauthError } = req.query;
  let frontendBase = getFrontendBaseUrl();
  let callbackUrl = process.env.GOOGLE_CALLBACK_URL || `${frontendBase}/api/auth/oauth/google/callback`;

  // Verify CSRF state first so we also recover safe return URL.
  let statePayload;
  try {
    if (!state) {
      throw new Error('Missing OAuth state parameter.');
    }
    statePayload = jwt.verify(state, process.env.JWT_SECRET);
    if (!statePayload || statePayload.purpose !== 'google_oauth') {
      throw new Error('Invalid OAuth state.');
    }
    if (statePayload.frontendBase) {
      frontendBase = statePayload.frontendBase;
    }
    if (statePayload.callbackUrl) {
      callbackUrl = statePayload.callbackUrl;
    }
  } catch (err) {
    console.error('[Google OAuth State Error]', err.message);
    return res.redirect(
      302,
      buildFrontendRedirectUrl('/login', {
        sso_error: 'OAuth session expired or invalid. Please try signing in with Google again.'
      })
    );
  }

  if (oauthError) {
    return redirectWithFrontendParam(
      res,
      frontendBase,
      'sso_error',
      `Google sign-in was cancelled or denied (${oauthError}).`
    );
  }

  if (!code) {
    return redirectWithFrontendParam(
      res,
      frontendBase,
      'sso_error',
      'Authorization code was not returned by Google.'
    );
  }

  if (!isGoogleConfigured()) {
    return redirectWithFrontendParam(
      res,
      frontendBase,
      'sso_error',
      'Google OAuth is not configured on the server.'
    );
  }

  try {
    const tokenBody = new URLSearchParams({
      code: String(code),
      client_id: process.env.GOOGLE_CLIENT_ID.trim(),
      client_secret: process.env.GOOGLE_CLIENT_SECRET.trim(),
      redirect_uri: callbackUrl,
      grant_type: 'authorization_code'
    }).toString();

    const tokenData = await httpsRequestJson(
      GOOGLE_TOKEN_ENDPOINT,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'Content-Length': Buffer.byteLength(tokenBody)
        }
      },
      tokenBody
    );

    if (!tokenData.access_token) {
      throw new Error('Failed to obtain access token from Google.');
    }

    const profile = await httpsRequestJson(GOOGLE_USERINFO_ENDPOINT, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`
      }
    });

    if (!profile || !profile.email || profile.email_verified !== true) {
      throw new Error('Google account does not have a verified email address.');
    }

    const normalizedEmail = profile.email.trim().toLowerCase();

    // Only allow existing users already registered in the database.
    const [users] = await query(
      `SELECT u.id, u.name, u.email, u.role, u.club_id, c.club_name
       FROM users u
       LEFT JOIN clubs c ON u.club_id = c.id
       WHERE u.email = ?`,
      [normalizedEmail]
    );

    if (!users || users.length === 0) {
      return redirectWithFrontendParam(
        res,
        frontendBase,
        'sso_error',
        `No registered account found for ${normalizedEmail}. Please contact an administrator.`
      );
    }

    const user = users[0];
    await assertMemberApproved(user);

    const jwtToken = issueSessionToken(user);
    return redirectWithFrontendParam(res, frontendBase, 'sso_token', jwtToken);
  } catch (err) {
    console.error('[Google OAuth Callback Error]', err.message);
    return redirectWithFrontendParam(
      res,
      frontendBase,
      'sso_error',
      err.message || 'Google sign-in failed. Please try again.'
    );
  }
}

module.exports = {
  getOAuthProviders,
  startGoogleOAuth,
  handleGoogleOAuthCallback,
  isGoogleConfigured
};
