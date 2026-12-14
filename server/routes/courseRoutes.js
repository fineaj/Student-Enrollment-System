
const express = require('express');
const router = express.Router();

const {
    verifyToken,
    authorizeRole
} = require('../middleware/authMiddleware');

const {
    getCourses,
    createCourse,
    updateCourse,
    updateCourseStatus
} = require('../controllers/courseController');

// Admin and students can view courses.
router.get(
    '/',
    verifyToken,
    authorizeRole('admin', 'student'),
    getCourses
);

// Only admins can create courses.
router.post(
    '/',
    verifyToken,
    authorizeRole('admin'),
    createCourse
);

// Only admins can update courses.
router.put(
    '/:id',
    verifyToken,
    authorizeRole('admin'),
    updateCourse
);

// Only admins can activate or deactivate courses.
router.patch(
    '/:id/status',
    verifyToken,
    authorizeRole('admin'),
    updateCourseStatus
);

module.exports = router;
