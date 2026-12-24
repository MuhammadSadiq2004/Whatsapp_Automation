const express = require('express');
const router = express.Router();
const registerController = require('../controllers/registerController');
const { validateRegister } = require('../middleware/validation');

/**
 * POST /api/register
 * Register a new user
 */
router.post('/register', validateRegister, registerController.registerUser);

module.exports = router;

