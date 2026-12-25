const express = require('express');
const router = express.Router();
const registerController = require('../controllers/registerController');
const { validateRegister } = require('../middleware/validation');
const { limit } = require('../middleware/security');

router.post('/register', validateRegister, limit({ max: 20, windowMs: 60 * 60 * 1000, keyOf: (req) => req.ip }), registerController.registerUser);

module.exports = router;
