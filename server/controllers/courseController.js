
const db = require('../config/db');

// GET ALL COURSES
const getCourses = async (req, res) => {
    try {
        let sql = `
            SELECT
                course_id,
                course_name,
                course_code,
                description,
                capacity,
                is_active,
                created_at
            FROM courses
        `;

        // Students should only see active courses.
        if (req.user.role === 'student') {
            sql += ' WHERE is_active = 1';
        }

        sql += ' ORDER BY course_name ASC';

        const [courses] = await db.query(sql);

        res.status(200).json({
            message: 'Courses retrieved successfully.',
            courses
        });

    } catch (error) {
        console.error('Get courses error:', error);

        res.status(500).json({
            message: 'Failed to retrieve courses.'
        });
    }
};


// CREATE COURSE (ADMIN ONLY)
const createCourse = async (req, res) => {
    try {
        const {
            course_name,
            course_code,
            description,
            capacity
        } = req.body;

        if (
            !course_name?.trim() ||
            !course_code?.trim() ||
            capacity === undefined ||
            !Number.isInteger(Number(capacity)) ||
            Number(capacity) < 1
        ) {
            return res.status(400).json({
                message: 'Course name, course code and a valid capacity are required.'
            });
        }

        const [result] = await db.query(
            `INSERT INTO courses
             (course_name, course_code, description, capacity)
             VALUES (?, ?, ?, ?)`,
            [
                course_name.trim(),
                course_code.trim().toUpperCase(),
                description?.trim() || null,
                Number(capacity)
            ]
        );

        res.status(201).json({
            message: 'Course created successfully.',
            course_id: result.insertId
        });

    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                message: 'A course with this course code already exists.'
            });
        }

        console.error('Create course error:', error);

        res.status(500).json({
            message: 'Failed to create course.'
        });
    }
};


// UPDATE COURSE (ADMIN ONLY)

const updateCourse = async (req, res) => {
    try {
        const { id } = req.params;
        const {
            course_name,
            course_code,
            description,
            capacity
        } = req.body;

        if (
            !course_name?.trim() ||
            !course_code?.trim() ||
            capacity === undefined ||
            !Number.isInteger(Number(capacity)) ||
            Number(capacity) < 1
        ) {
            return res.status(400).json({
                message: 'Course name, course code and a valid capacity are required.'
            });
        }

        const [result] = await db.query(
            `UPDATE courses
             SET course_name = ?,
                 course_code = ?,
                 description = ?,
                 capacity = ?
             WHERE course_id = ?`,
            [
                course_name.trim(),
                course_code.trim().toUpperCase(),
                description?.trim() || null,
                Number(capacity),
                id
            ]
        );

        if (result.affectedRows === 0) {
            const [existing] = await db.query(
                'SELECT course_id FROM courses WHERE course_id = ?',
                [id]
            );

            if (existing.length === 0) {
                return res.status(404).json({
                    message: 'Course not found.'
                });
            }
        }

        res.status(200).json({
            message: 'Course updated successfully.'
        });

    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                message: 'Another course already uses this course code.'
            });
        }

        console.error('Update course error:', error);

        res.status(500).json({
            message: 'Failed to update course.'
        });
    }
};


// ACTIVATE OR DEACTIVATE COURSE (ADMIN ONLY)
const updateCourseStatus = async (req, res) => {
    try {
        const { id } = req.params;
        const { is_active } = req.body;

        if (is_active !== 0 && is_active !== 1 &&
            is_active !== true && is_active !== false) {
            return res.status(400).json({
                message: 'is_active must be true, false, 1 or 0.'
            });
        }

        const [result] = await db.query(
            'UPDATE courses SET is_active = ? WHERE course_id = ?',
            [is_active ? 1 : 0, id]
        );

        if (result.affectedRows === 0) {
            const [existing] = await db.query(
                'SELECT course_id FROM courses WHERE course_id = ?',
                [id]
            );

            if (existing.length === 0) {
                return res.status(404).json({
                    message: 'Course not found.'
                });
            }
        }

        res.status(200).json({
            message: is_active
                ? 'Course activated successfully.'
                : 'Course deactivated successfully.'
        });

    } catch (error) {
        console.error('Update course status error:', error);

        res.status(500).json({
            message: 'Failed to update course status.'
        });
    }
};


module.exports = {
    getCourses,
    createCourse,
    updateCourse,
    updateCourseStatus
};
