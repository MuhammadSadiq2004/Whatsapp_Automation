const express = require('express');
const router = express.Router();
const registerController = require('../controllers/registerController');
const { validateRegister } = require('../middleware/validation');

/**
 * POST /api/register
 * Register a new user
 */
router.post('/register', validateRegister, registerController.registerUser);

/**
 * GET /api/register
 * Get all registrations (for testing/admin)
 */
router.get('/register', registerController.getAllRegistrations);

module.exports = router;

