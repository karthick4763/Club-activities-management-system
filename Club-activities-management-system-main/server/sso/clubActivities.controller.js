const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { query } = require('../config/db');
const { decryptSsoToken } = require('../utils/decryptSsoToken');
const { redirectWithSsoToken, redirectWithSsoError } = require('./sso_redirect');

const VALID_ROLES = new Set(['ADMIN', 'COORDINATOR', 'MEMBER']);

async function resolveClubId(payload) {
  if (payload.club_id) {
    const [clubs] = await query('SELECT id FROM clubs WHERE id = ?', [Number(payload.club_id)]);
    if (clubs && clubs.length > 0) {
      return clubs[0].id;
    }
  }

  if (payload.club_name) {
    const [clubs] = await query('SELECT id FROM clubs WHERE LOWER(club_name) = LOWER(?)', [
      String(payload.club_name).trim()
    ]);
    if (clubs && clubs.length > 0) {
      return clubs[0].id;
    }
  }

  return null;
}

/**
 * Look up user by decrypted SSO email, or auto-provision them in `users` (and `members` if needed).
 * Returns `{ jwtToken, user }`.
 */
async function authenticateSsoPayload(payload) {
  const normalizedEmail = payload.email.trim().toLowerCase();

  const [existingUsers] = await query(
    `SELECT u.id, u.name, u.email, u.role, u.club_id, c.club_name
     FROM users u
     LEFT JOIN clubs c ON u.club_id = c.id
     WHERE u.email = ?`,
    [normalizedEmail]
  );

  let user = existingUsers && existingUsers.length > 0 ? existingUsers[0] : null;

  if (!user) {
    const [members] = await query(
      'SELECT id, name, email, club_id, member_type, status FROM members WHERE email = ?',
      [normalizedEmail]
    );

    const requestedRole = typeof payload.role === 'string' ? payload.role.trim().toUpperCase() : 'MEMBER';
    const role = VALID_ROLES.has(requestedRole) ? requestedRole : 'MEMBER';

    let userName = (payload.name && String(payload.name).trim()) || normalizedEmail.split('@')[0];
    let clubId = await resolveClubId(payload);

    if (members && members.length > 0) {
      userName = (payload.name && String(payload.name).trim()) || members[0].name || userName;
      clubId = clubId || members[0].club_id || null;
    } else if (role === 'MEMBER') {
      const memberType = payload.member_type === 'STUDENT' ? 'STUDENT' : 'ALUMNI';
      await query(
        `INSERT INTO members (club_id, member_type, name, email, status, role, approved_at)
         VALUES (?, ?, ?, ?, 'APPROVED', 'MEMBER', CURRENT_TIMESTAMP)`,
        [clubId, memberType, userName, normalizedEmail]
      );
    }

    const randomPassword = await bcrypt.hash(crypto.randomBytes(24).toString('hex'), 10);
    const [insertRes] = await query(
      'INSERT INTO users (name, email, password, role, club_id) VALUES (?, ?, ?, ?, ?)',
      [userName, normalizedEmail, randomPassword, role, clubId]
    );

    let clubName = null;
    if (clubId) {
      const [clubs] = await query('SELECT club_name FROM clubs WHERE id = ?', [clubId]);
      clubName = clubs && clubs.length > 0 ? clubs[0].club_name : null;
    }

    user = {
      id: insertRes.insertId,
      name: userName,
      email: normalizedEmail,
      role,
      club_id: clubId,
      club_name: clubName
    };
  } else if (user.role === 'MEMBER') {
    const [memberRecords] = await query(
      'SELECT status FROM members WHERE email = ? AND (club_id = ? OR club_id IS NULL)',
      [normalizedEmail, user.club_id]
    );
    if (memberRecords && memberRecords.length > 0) {
      if (memberRecords[0].status === 'PENDING') {
        throw new Error('Your membership is pending administrator approval.');
      }
      if (memberRecords[0].status === 'REJECTED') {
        throw new Error('Your membership application was rejected by the administrator.');
      }
    }
  }

  const jwtToken = jwt.sign(
    {
      id: user.id,
      email: user.email,
      role: user.role,
      club_id: user.club_id
    },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );

  return { jwtToken, user };
}

/**
 * GET /sso?token=<encrypted_sso_token>
 * Decrypts incoming SSO token, provisions/loads user, mints JWT, and redirects to FRONTEND_URL.
 */
async function handleSsoRedirect(req, res) {
  const token = req.query.token || req.query.sso_token;
  const wantsJson = req.query.format === 'json';

  try {
    const payload = decryptSsoToken(token, process.env.SSO_SECRET_KEY);
    const { jwtToken, user } = await authenticateSsoPayload(payload);

    if (wantsJson) {
      return res.status(200).json({
        success: true,
        message: 'SSO authentication successful.',
        token: jwtToken,
        user
      });
    }

    return redirectWithSsoToken(res, jwtToken, '/login');
  } catch (err) {
    console.error('[SSO Redirect Error]', err.message);
    if (wantsJson) {
      return res.status(401).json({ success: false, message: err.message });
    }
    return redirectWithSsoError(res, err.message, '/login');
  }
}

/**
 * POST /api/auth/sso (or POST /sso/verify)
 * Exchanges an encrypted SSO token directly for a session JWT and user profile.
 */
async function verifySsoTokenApi(req, res) {
  const token = (req.body && (req.body.token || req.body.sso_token)) || req.query.token;

  try {
    const payload = decryptSsoToken(token, process.env.SSO_SECRET_KEY);
    const { jwtToken, user } = await authenticateSsoPayload(payload);

    return res.status(200).json({
      success: true,
      message: 'SSO login successful.',
      token: jwtToken,
      user
    });
  } catch (err) {
    console.error('[SSO Verify Error]', err.message);
    return res.status(401).json({
      success: false,
      message: err.message || 'Invalid or expired SSO token.'
    });
  }
}

module.exports = {
  handleSsoRedirect,
  verifySsoTokenApi
};
