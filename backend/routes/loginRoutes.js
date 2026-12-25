const express = require('express');
const router = express.Router();
const loginController = require('../controllers/loginController');
const { validateLogin } = require('../middleware/validation');
const { limit, visitorIp } = require('../middleware/security');

const MINUTES_15 = 15 * 60 * 1000;

// Against guessing passwords. Only failed logins count.
const perAccount = limit({ max: 10, windowMs: MINUTES_15, onlyFailures: true, keyOf: (req) => `${visitorIp(req)} ${req.body.email.trim().toLowerCase()}` });
const perAddress = limit({ max: 50, windowMs: MINUTES_15, onlyFailures: true, keyOf: visitorIp });

router.post('/login', validateLogin, perAddress, perAccount, loginController.loginUser);

module.exports = router;
