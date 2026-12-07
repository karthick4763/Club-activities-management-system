const path = require('path');
const dotenv = require('dotenv');
const { encryptSsoToken } = require('../utils/decryptSsoToken');

dotenv.config({ path: path.join(__dirname, '..', '.env') });

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg.startsWith('--')) {
      const [key, inlineVal] = arg.slice(2).split('=');
      if (inlineVal !== undefined) {
        args[key] = inlineVal;
      } else if (argv[i + 1] && !argv[i + 1].startsWith('--')) {
        args[key] = argv[i + 1];
        i += 1;
      } else {
        args[key] = 'true';
      }
    }
  }
  return args;
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const secretKey = process.env.SSO_SECRET_KEY;

  if (!secretKey) {
    console.error('Error: SSO_SECRET_KEY is not set in server/.env');
    process.exit(1);
  }

  const basePath = (process.env.BASE_PATH || '/alumnimain/clubactivities').replace(/\/+$/, '');
  const prodBaseUrl = (
    args['base-url'] ||
    process.env.FRONTEND_URL ||
    `https://necalumni.nec.edu.in${basePath}`
  ).replace(/\/+$/, '');

  const ttlSeconds = Number(args.ttl) || 900; // Default 15 minutes
  const nowSec = Math.floor(Date.now() / 1000);

  const payload = {
    email: (args.email || 'rahul.s@student.edu').trim().toLowerCase(),
    name: args.name || 'Rahul Sharma',
    role: (args.role || 'MEMBER').trim().toUpperCase(),
    member_type: (args.member_type || 'ALUMNI').trim().toUpperCase(),
    iat: nowSec,
    exp: nowSec + ttlSeconds
  };

  if (args.club_id) {
    payload.club_id = Number(args.club_id);
  }
  if (args.club_name) {
    payload.club_name = args.club_name;
  }

  const encryptedToken = encryptSsoToken(payload, secretKey);
  const encodedToken = encodeURIComponent(encryptedToken);

  const prodSsoUrl = `${prodBaseUrl}/sso?token=${encodedToken}`;
  const localBackendSsoUrl = `http://localhost:${process.env.PORT || 5005}${basePath}/sso?token=${encodedToken}`;
  const localFrontendSsoUrl = `http://localhost:3005${basePath}/sso?token=${encodedToken}`;

  console.log('========================================================');
  console.log('🔐 Generated Club Activities SSO Test Link');
  console.log('========================================================');
  console.log('Payload:', JSON.stringify(payload, null, 2));
  console.log('\n1. Production SSO Endpoint (Backend Redirect Flow):');
  console.log(`   ${prodSsoUrl}`);
  console.log('\n2. Local Backend SSO Endpoint (Port 5005):');
  console.log(`   ${localBackendSsoUrl}`);
  console.log('\n3. Local Frontend Direct SSO Route (Port 3005):');
  console.log(`   ${localFrontendSsoUrl}`);
  console.log('\n4. Raw Encrypted Token:');
  console.log(`   ${encryptedToken}`);
  console.log('========================================================');
}

main();
