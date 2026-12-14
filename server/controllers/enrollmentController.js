
const db = require('../config/db');

// 1. STUDENT: REQUEST COURSE ENROLLMENT
const requestEnrollment = async (req, res) => {
    let connection;

    try {
        const userId = req.user.userId;
        const { course_id, academic_year } = req.body;

        if (
            !course_id ||
            !Number.isInteger(Number(course_id)) ||
            Number(course_id) < 1 ||
            typeof academic_year !== 'string' ||
            !/^\d{4}\/\d{4}$/.test(academic_year) ||
            Number(academic_year.slice(5)) !==
                Number(academic_year.slice(0, 4)) + 1
        ) {
            return res.status(400).json({
                message: 'A valid course ID and academic year (e.g. 2026/2027) are required.'
            });
        }

        connection = await db.getConnection();
        await connection.beginTransaction();

        // Find the authenticated student's profile.
        const [students] = await connection.query(
            'SELECT student_id FROM students WHERE user_id = ?',
            [userId]
        );

        if (students.length === 0) {
            await connection.rollback();

            return res.status(404).json({
                message: 'Student profile not found.'
            });
        }

        const studentId = students[0].student_id;

        // Lock the course to prevent simultaneous requests
        // from exceeding its capacity.
        const [courses] = await connection.query(
            `SELECT course_id, capacity, is_active
             FROM courses
             WHERE course_id = ?
             FOR UPDATE`,
            [Number(course_id)]
        );

        if (courses.length === 0) {
            await connection.rollback();

            return res.status(404).json({
                message: 'Course not found.'
            });
        }

        const course = courses[0];

        if (!course.is_active) {
            await connection.rollback();

            return res.status(400).json({
                message: 'This course is currently unavailable.'
            });
        }

        // Count pending and approved requests for this
        // course and academic year.
        const [counts] = await connection.query(
            `SELECT COUNT(*) AS total
             FROM enrollments
             WHERE course_id = ?
             AND academic_year = ?
             AND status IN ('pending', 'approved')`,
            [Number(course_id), academic_year]
        );

        if (Number(counts[0].total) >= Number(course.capacity)) {
            await connection.rollback();

            return res.status(409).json({
                message: 'This course has reached its enrollment capacity.'
            });
        }

        // Create the enrollment request.
        const [result] = await connection.query(
            `INSERT INTO enrollments
             (student_id, course_id, academic_year, status)
             VALUES (?, ?, ?, 'pending')`,
            [studentId, Number(course_id), academic_year]
        );

        await connection.commit();

        return res.status(201).json({
            message: 'Enrollment request submitted successfully.',
            enrollment_id: result.insertId,
            status: 'pending'
        });

    } catch (error) {
        if (connection) {
            await connection.rollback();
        }

        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                message: 'You have already requested this course for this academic year.'
            });
        }

        console.error('Enrollment request error:', error);

        return res.status(500).json({
            message: 'Failed to submit enrollment request.'
        });

    } finally {
        if (connection) {
            connection.release();
        }
    }
};


// 2. STUDENT: VIEW OWN ENROLLMENTS
// 2. STUDENT: VIEW OWN ENROLLMENTS
const getMyEnrollments = async (req, res) => {
    try {
        const userId = req.user.userId;

        const [enrollments] = await db.query(
            `SELECT
                e.enrollment_id,
                e.course_id,
                c.course_name,
                c.course_code,
                c.is_active,
                e.academic_year,
                e.status,
                e.enrollment_date
             FROM enrollments e
             INNER JOIN students s
                ON e.student_id = s.student_id
             INNER JOIN courses c
                ON e.course_id = c.course_id
             WHERE s.user_id = ?
             ORDER BY e.enrollment_date DESC`,
            [userId]
        );

        return res.status(200).json({
            message: 'Your enrollments retrieved successfully.',
            enrollments
        });

    } catch (error) {
        console.error('Get my enrollments error:', error);

        return res.status(500).json({
            message: 'Failed to retrieve your enrollments.'
        });
    }
};

// 3. ADMIN: VIEW ALL ENROLLMENT REQUESTS
const getAllEnrollments = async (req, res) => {
    try {
        const [enrollments] = await db.query(
            `SELECT
                e.enrollment_id,
                e.student_id,
                u.full_name,
                u.email,
                s.grade_level,
                e.course_id,
                c.course_name,
                c.course_code,
                e.academic_year,
                e.status,
                e.enrollment_date,
                c.is_active
             FROM enrollments e
             INNER JOIN students s
                ON e.student_id = s.student_id
             INNER JOIN users u
                ON s.user_id = u.user_id
             INNER JOIN courses c
                ON e.course_id = c.course_id
             ORDER BY e.enrollment_date DESC`
        );

        return res.status(200).json({
            message: 'Enrollment requests retrieved successfully.',
            enrollments
        });

    } catch (error) {
        console.error('Get all enrollments error:', error);

        return res.status(500).json({
            message: 'Failed to retrieve enrollment requests.'
        });
    }
};


// 4. ADMIN: APPROVE OR REJECT ENROLLMENT
// 4. ADMIN: APPROVE, REJECT OR CANCEL ENROLLMENT

const updateEnrollmentStatus = async (req, res) => {
    let connection;

    try {
        const { id } = req.params;
        const { status } = req.body;

        if (!/^[1-9]\d*$/.test(id)) {
            return res.status(400).json({
                message: 'Invalid enrollment ID.'
            });
        }

        if (!['approved', 'rejected', 'cancelled'].includes(status)) {
            return res.status(400).json({
                message: 'Invalid enrollment status.'
            });
        }

        connection = await db.getConnection();
        await connection.beginTransaction();

        // Find the enrollment
        const [records] = await connection.query(
            `SELECT enrollment_id, course_id, academic_year, status
             FROM enrollments
             WHERE enrollment_id = ?`,
            [id]
        );

        if (records.length === 0) {
            await connection.rollback();
            return res.status(404).json({
                message: 'Enrollment not found.'
            });
        }

        const enrollment = records[0];

        // Check whether this status change is allowed
        const allowedTransitions = {
            pending: ['approved', 'rejected'],
            approved: ['cancelled'],
            cancelled: ['approved'],
            rejected: []
        };

        if (!allowedTransitions[enrollment.status]?.includes(status)) {
            await connection.rollback();
            return res.status(409).json({
                message: `Cannot change enrollment from ${enrollment.status} to ${status}.`
            });
        }

        // Lock the course while checking its capacity
        const [courses] = await connection.query(
            `SELECT capacity, is_active
             FROM courses
             WHERE course_id = ?
             FOR UPDATE`,
            [enrollment.course_id]
        );

        if (courses.length === 0) {
            await connection.rollback();
            return res.status(404).json({
                message: 'Course not found.'
            });
        }

        const course = courses[0];

        // Approval and re-enrollment require an active course
        if (status === 'approved' && !Number(course.is_active)) {
            await connection.rollback();
            return res.status(409).json({
                message: 'Cannot approve or re-enroll a student because this course is inactive.'
            });
        }

        // Check capacity before approving or re-enrolling
        if (status === 'approved') {
            const [counts] = await connection.query(
                `SELECT COUNT(*) AS total
                 FROM enrollments
                 WHERE course_id = ?
                   AND academic_year = ?
                   AND status IN ('pending', 'approved')
                   AND enrollment_id != ?`,
                [
                    enrollment.course_id,
                    enrollment.academic_year,
                    id
                ]
            );

            if (Number(counts[0].total) >= Number(course.capacity)) {
                await connection.rollback();
                return res.status(409).json({
                    message: 'Course capacity is full. The student cannot be enrolled.'
                });
            }
        }

        // Update only this student's enrollment
        await connection.query(
            `UPDATE enrollments
             SET status = ?
             WHERE enrollment_id = ?`,
            [status, id]
        );

        await connection.commit();

        return res.status(200).json({
            message: `Enrollment successfully ${status}.`,
            status
        });

    } catch (error) {
        if (connection) {
            await connection.rollback();
        }

        console.error('Update enrollment status error:', error);

        return res.status(500).json({
            message: 'Failed to update enrollment status.'
        });

    } finally {
        if (connection) {
            connection.release();
        }
    }
};


module.exports = {
    requestEnrollment,
    getMyEnrollments,
    getAllEnrollments,
    updateEnrollmentStatus
};
