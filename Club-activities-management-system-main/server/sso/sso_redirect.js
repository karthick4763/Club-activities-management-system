function getFrontendBaseUrl() {
  const defaultBase = `https://necalumni.nec.edu.in${process.env.BASE_PATH || '/alumnimain/clubactivities'}`;
  return (process.env.FRONTEND_URL || defaultBase).replace(/\/+$/, '');
}

function buildFrontendRedirectUrl(targetPath = '/login', queryParams = {}) {
  const baseUrl = getFrontendBaseUrl();
  const normalizedPath = targetPath.startsWith('/') ? targetPath : `/${targetPath}`;
  const url = new URL(`${baseUrl}${normalizedPath}`);

  for (const [key, value] of Object.entries(queryParams)) {
    if (value !== undefined && value !== null && value !== '') {
      url.searchParams.set(key, String(value));
    }
  }

  return url.toString();
}

function redirectWithSsoToken(res, jwtToken, targetPath = '/login') {
  const redirectUrl = buildFrontendRedirectUrl(targetPath, { sso_token: jwtToken });
  return res.redirect(302, redirectUrl);
}

function redirectWithSsoError(res, errorMessage, targetPath = '/login') {
  const redirectUrl = buildFrontendRedirectUrl(targetPath, {
    sso_error: errorMessage || 'Single Sign-On authentication failed.'
  });
  return res.redirect(302, redirectUrl);
}

module.exports = {
  getFrontendBaseUrl,
  buildFrontendRedirectUrl,
  redirectWithSsoToken,
  redirectWithSsoError
};
