const express = require('express');
const router = express.Router();

const { verifyToken, authorizeRole } = require('../middleware/authMiddleware');

const {
    requestEnrollment,
    getMyEnrollments,
    getAllEnrollments,
    updateEnrollmentStatus
} = require('../controllers/enrollmentController');

// Student: request enrollment
router.post(
    '/',
    verifyToken,
    authorizeRole('student'),
    requestEnrollment
);

// Student: view own enrollment requests
router.get(
    '/my',
    verifyToken,
    authorizeRole('student'),
    getMyEnrollments
);

// Admin: view all enrollment requests
router.get(
    '/',
    verifyToken,
    authorizeRole('admin'),
    getAllEnrollments
);

// Admin: approve or reject a request
router.patch(
    '/:id/status',
    verifyToken,
    authorizeRole('admin'),
    updateEnrollmentStatus
);

module.exports = router;