
const express = require('express');
const router = express.Router();

const {
    registerStudent,
    getAllStudents,
    getStudentById,
    getMyProfile,
    updateMyProfile,
    updateStudent,
    deleteStudent
} = require('../controllers/studentController');

const {
    verifyToken,
    authorizeRole
} = require('../middleware/authMiddleware');

// PUBLIC ROUTE

// All routes below require a valid JWT
router.use(verifyToken);

// STUDENT ROUTES
// Get logged-in student's own profile
router.get('/me', authorizeRole('student'), getMyProfile);

// Update logged-in student's own profile
router.put('/me', authorizeRole('student'), updateMyProfile);

// ADMIN ROUTES
// ADMIN: CREATE STUDENT
router.post('/', authorizeRole('admin'), registerStudent);
// Get all students
router.get('/', authorizeRole('admin'), getAllStudents);

// Get one student by ID
router.get('/:id', authorizeRole('admin'), getStudentById);

// Update any student
router.put('/:id', authorizeRole('admin'), updateStudent);

// Delete any student
router.delete('/:id', authorizeRole('admin'), deleteStudent);

module.exports = router;
