const jwt = require('jsonwebtoken');
const { query } = require('../config/db');

/**
 * Enforce that MEMBER accounts are APPROVED in `members` before issuing a session.
 */
async function assertMemberApproved(user) {
  if (!user || user.role !== 'MEMBER') return;

  const [memberRecords] = await query(
    'SELECT status FROM members WHERE email = ? AND (club_id = ? OR club_id IS NULL)',
    [user.email.toLowerCase(), user.club_id]
  );

  if (memberRecords && memberRecords.length > 0) {
    if (memberRecords[0].status === 'PENDING') {
      const err = new Error('Your membership is pending administrator approval. Please wait for an admin to review your application.');
      err.status = 403;
      throw err;
    }
    if (memberRecords[0].status === 'REJECTED') {
      const err = new Error('Your membership application was rejected by the administrator.');
      err.status = 403;
      throw err;
    }
  }
}

/**
 * Sign a standard application JWT for an authenticated user.
 */
function issueSessionToken(user) {
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      role: user.role,
      club_id: user.club_id
    },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
}

module.exports = {
  assertMemberApproved,
  issueSessionToken
};
