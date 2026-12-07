const { createRouter } = require('../core/router');
const router = createRouter();
const authController = require('../controllers/authController');
const { verifySsoTokenApi } = require('../sso/clubActivities.controller');
const { verifyToken } = require('../middleware/authMiddleware');

router.post('/login', authController.login);
router.post('/sso', verifySsoTokenApi);
router.get('/me', verifyToken, authController.getMe);
router.put('/change-password', verifyToken, authController.changePassword);

module.exports = router;
