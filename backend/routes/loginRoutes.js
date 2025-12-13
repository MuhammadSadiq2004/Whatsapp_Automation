const express = require('express');
const router = express.Router();
const loginController = require('../controllers/loginController');
const { validateLogin } = require('../middleware/loginValidation');

/**
 * POST /api/login
 * Authenticate user and login
 */
router.post('/login', validateLogin, loginController.loginUser);

module.exports = router;

