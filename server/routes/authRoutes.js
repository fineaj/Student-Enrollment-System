
const express = require('express');
const router = express.Router();

const {
    loginUser,
    changePassword,
    activateAccount,
    forgotPassword,
    resetPassword
} = require('../controllers/authController');

const { verifyToken } = require('../middleware/authMiddleware');

// Login
router.post('/login', loginUser);

// Account activation
router.post('/activate', activateAccount);

// Forgot password
router.post('/forgot-password', forgotPassword);

// Reset password
router.post('/reset-password', resetPassword);

// Change password for logged-in users
router.put('/change-password', verifyToken, changePassword);

module.exports = router;
