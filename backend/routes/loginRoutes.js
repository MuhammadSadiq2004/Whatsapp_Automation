const express = require('express');
const router = express.Router();
const loginController = require('../controllers/loginController');
const passwordController = require('../controllers/passwordController');
const { validateLogin, validateForgot, validateReset, validateGoogle, validateGoogleRegister } = require('../middleware/validation');
const { limit, visitorIp } = require('../middleware/security');

const MINUTES_15 = 15 * 60 * 1000;

// Against guessing passwords. Only failed logins count.
const perAccount = limit({ max: 10, windowMs: MINUTES_15, onlyFailures: true, keyOf: (req) => `${visitorIp(req)} ${req.body.email.trim().toLowerCase()}` });
const perAddress = limit({ max: 50, windowMs: MINUTES_15, onlyFailures: true, keyOf: visitorIp });

router.post('/login', validateLogin, perAddress, perAccount, loginController.loginUser);

// Each request can send an email, so they are counted whether or not they work
const HOUR = 60 * 60 * 1000;
const resetsPerAddress = limit({ max: 20, windowMs: HOUR, keyOf: visitorIp });
const resetsPerAccount = limit({ max: 3, windowMs: HOUR, keyOf: (req) => req.body.email.trim().toLowerCase() });

router.post('/forgot-password', validateForgot, resetsPerAddress, resetsPerAccount, passwordController.forgot);
router.post('/reset-password', validateReset, resetsPerAddress, passwordController.reset);

const googlePerAddress = limit({ max: 30, windowMs: HOUR, keyOf: visitorIp });
router.get('/auth-options', loginController.authOptions);
router.post('/google-login', validateGoogle, googlePerAddress, loginController.googleLogin);
router.post('/google-register', validateGoogleRegister, googlePerAddress, loginController.googleRegister);

module.exports = router;
