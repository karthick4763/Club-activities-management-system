const { createRouter } = require('../core/router');
const { handleSsoRedirect, verifySsoTokenApi } = require('../sso/clubActivities.controller');

const router = createRouter();

router.get('/', handleSsoRedirect);
router.get('/login', handleSsoRedirect);
router.post('/verify', verifySsoTokenApi);

module.exports = router;
