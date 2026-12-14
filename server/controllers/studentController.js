
const db = require('../config/db');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const transporter = require('../config/email');


const registerStudent = async (req, res) => {
    let connection;
    let transactionStarted = false;
    let transactionCommitted = false;

    try {
        const {
            full_name,
            email,
            age,
            grade_level,
            phone,
            address
        } = req.body;

        if (!full_name || !email || !grade_level) {
            return res.status(400).json({
                message: 'Name, email and grade are required.'
            });
        }

        if (
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
        ) {
            return res.status(400).json({
                message: 'Please provide a valid email address.'
            });
        }

        const normalizedEmail = email.trim().toLowerCase();

        // Generate a secure, single-use activation token.
        const activationToken = crypto.randomBytes(32).toString('hex');

        const tokenHash = crypto
            .createHash('sha256')
            .update(activationToken)
            .digest('hex');

        const expiry = new Date(Date.now() + 24 * 60 * 60 * 1000);

        // Placeholder password: student will create their own.
        const temporaryPassword = crypto.randomBytes(32).toString('hex');
        const passwordHash = await bcrypt.hash(temporaryPassword, 10);

        connection = await db.getConnection();
        await connection.beginTransaction();
        transactionStarted = true;

        const [userResult] = await connection.query(
            `INSERT INTO users
            (full_name, email, password_hash, role,
             is_active, activation_token_hash, activation_expires_at)
            VALUES (?, ?, ?, 'student', 0, ?, ?)`,
            [
                full_name.trim(),
                normalizedEmail,
                passwordHash,
                tokenHash,
                expiry
            ]
        );

        const userId = userResult.insertId;

        await connection.query(
            `INSERT INTO students
            (user_id, age, grade_level, phone, address)
            VALUES (?, ?, ?, ?, ?)`,
            [
                userId,
                age || null,
                grade_level.trim(),
                phone || null,
                address || null
            ]
        );

        await connection.commit();
        transactionCommitted = true;

        // Send activation email.
        const activationLink =
            `${process.env.FRONTEND_URL}/activate?token=${activationToken}`;

        await transporter.sendMail({
            from: `"Student Enrollment System" <${process.env.EMAIL_USER}>`,
            to: normalizedEmail,
            subject: 'Activate Your Student Account',
            html: `
                <div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;padding:25px">
                    <h2>Welcome to Student Enrollment System!</h2>

                    <p>Hello ${full_name.trim()},</p>

                    <p>Your student account has been created by the administrator.</p>

                    <p>Click below to activate your account and create your password.</p>

                    <a href="${activationLink}"
                       style="display:inline-block;background:#0f766e;color:white;padding:12px 22px;text-decoration:none;border-radius:6px">
                       Activate My Account
                    </a>

                    <p>This link expires in 24 hours and can only be used once.</p>

                    <p>If you did not expect this email, please contact your school administrator.</p>
                </div>
            `
        });

        return res.status(201).json({
            message: 'Student account created. Activation email sent successfully.',
            userId
        });

    } catch (error) {
        if (connection && transactionStarted && !transactionCommitted) {
            await connection.rollback();
        }

        console.error('Registration error:', error.message);

        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                message: 'This email is already registered.'
            });
        }

        if (transactionCommitted) {
            return res.status(500).json({
                message: 'Student account was created, but the activation email could not be sent. Please arrange to resend the activation email.'
            });
        }

        return res.status(500).json({
            message: 'Student registration failed.'
        });

    } finally {
        if (connection) connection.release();
    }
};


// GET ALL STUDENTS
const getAllStudents = async (req, res) => {
    try {
        const [students] = await db.query(`
            SELECT
                s.student_id,
                u.user_id,
                u.full_name,
                u.email,
                s.age,
                s.grade_level,
                s.phone,
                s.address,
                s.created_at
            FROM students s
            JOIN users u ON s.user_id = u.user_id
            ORDER BY s.student_id DESC
        `);

        res.status(200).json(students);

    } catch (error) {
        console.error('Get students error:', error.message);

        res.status(500).json({
            message: 'Failed to retrieve students.'
        });
    }
};


// GET ONE STUDENT BY ID
const getStudentById = async (req, res) => {
    try {
        const { id } = req.params;

        const [students] = await db.query(`
            SELECT
                s.student_id,
                u.user_id,
                u.full_name,
                u.email,
                s.age,
                s.grade_level,
                s.phone,
                s.address,
                s.created_at
            FROM students s
            JOIN users u ON s.user_id = u.user_id
            WHERE s.student_id = ?
        `, [id]);

        if (students.length === 0) {
            return res.status(404).json({
                message: 'Student not found.'
            });
        }

        res.status(200).json(students[0]);

    } catch (error) {
        console.error('Get student error:', error.message);

        res.status(500).json({
            message: 'Failed to retrieve student.'
        });
    }
};

 // GET MY OWN PROFILE
const getMyProfile = async (req, res) => {
    try {
        const userId = req.user.userId;

        const [students] = await db.query(`
            SELECT
                s.student_id,
                u.user_id,
                u.full_name,
                u.email,
                s.age,
                s.grade_level,
                s.phone,
                s.address,
                s.created_at
            FROM students s
            JOIN users u ON s.user_id = u.user_id
            WHERE s.user_id = ?
        `, [userId]);

        if (students.length === 0) {
            return res.status(404).json({
                message: 'Student profile not found.'
            });
        }

        return res.status(200).json(students[0]);

    } catch (error) {
        console.error('Get own profile error:', error.message);

        return res.status(500).json({
            message: 'Failed to retrieve your profile.'
        });
    }
};
// UPDATE MY OWN PROFILE
const updateMyProfile = async (req, res) => {
    let connection;

    try {
        const userId = req.user.userId;

        const {
            full_name,
            email,
            age,
            phone,
            address
        } = req.body;

        // Check that at least one permitted field was provided
        if (
            full_name === undefined &&
            email === undefined &&
            age === undefined &&
            phone === undefined &&
            address === undefined
        ) {
            return res.status(400).json({
                message: 'Provide at least one field to update.'
            });
        }

        // Validate name
        if (full_name !== undefined && !full_name.trim()) {
            return res.status(400).json({
                message: 'Full name cannot be empty.'
            });
        }

        // Validate email
        if (email !== undefined && !email.trim()) {
            return res.status(400).json({
                message: 'Email cannot be empty.'
            });
        }

        // Validate age
        if (
            age !== undefined &&
            age !== null &&
            (!Number.isInteger(Number(age)) || Number(age) < 1)
        ) {
            return res.status(400).json({
                message: 'Age must be a positive whole number.'
            });
        }

        connection = await db.getConnection();
        await connection.beginTransaction();

        // Confirm that this user has a student profile
        const [profiles] = await connection.query(
            'SELECT student_id FROM students WHERE user_id = ?',
            [userId]
        );

        if (profiles.length === 0) {
            await connection.rollback();

            return res.status(404).json({
                message: 'Student profile not found.'
            });
        }

        // Prepare permitted user-table updates
        const userFields = [];
        const userValues = [];

        if (full_name !== undefined) {
            userFields.push('full_name = ?');
            userValues.push(full_name.trim());
        }

        if (email !== undefined) {
            userFields.push('email = ?');
            userValues.push(email.trim().toLowerCase());
        }

        // Prepare permitted student-table updates
        const studentFields = [];
        const studentValues = [];

        if (age !== undefined) {
            studentFields.push('age = ?');
            studentValues.push(age);
        }

        if (phone !== undefined) {
            studentFields.push('phone = ?');
            studentValues.push(phone);
        }

        if (address !== undefined) {
            studentFields.push('address = ?');
            studentValues.push(address);
        }

        // Update users table only when necessary
        if (userFields.length > 0) {
            await connection.query(
                `UPDATE users SET ${userFields.join(', ')} WHERE user_id = ?`,
                [...userValues, userId]
            );
        }

        // Update students table only when necessary
        if (studentFields.length > 0) {
            await connection.query(
                `UPDATE students SET ${studentFields.join(', ')} WHERE user_id = ?`,
                [...studentValues, userId]
            );
        }

        await connection.commit();

        return res.status(200).json({
            message: 'Your profile has been updated successfully.'
        });

    } catch (error) {
        if (connection) {
            await connection.rollback();
        }

        console.error('Update own profile error:', error.message);

        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                message: 'This email is already registered.'
            });
        }

        return res.status(500).json({
            message: 'Failed to update your profile.'
        });

    } finally {
        if (connection) {
            connection.release();
        }
    }
};

// ADMIN: UPDATE STUDENT
const updateStudent = async (req, res) => {
    let connection;

    try {
        const { id } = req.params;

        const {
            full_name,
            email,
            age,
            grade_level,
            phone,
            address
        } = req.body;

        // Only allow these fields to be updated
        const allowedFields = {
            full_name,
            email,
            age,
            grade_level,
            phone,
            address
        };

        const updates = Object.entries(allowedFields)
            .filter(([key, value]) => value !== undefined);

        if (updates.length === 0) {
            return res.status(400).json({
                message: 'Provide at least one field to update.'
            });
        }

        // Validate text fields
        for (const field of ['full_name', 'email', 'grade_level']) {
            if (
                allowedFields[field] !== undefined &&
                (typeof allowedFields[field] !== 'string' ||
                 !allowedFields[field].trim())
            ) {
                return res.status(400).json({
                    message: `${field} cannot be empty.`
                });
            }
        }

        if (
            email !== undefined &&
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
        ) {
            return res.status(400).json({
                message: 'Provide a valid email address.'
            });
        }

        if (
            age !== undefined &&
            age !== null &&
            (!Number.isInteger(Number(age)) || Number(age) < 1)
        ) {
            return res.status(400).json({
                message: 'Age must be a positive whole number.'
            });
        }

        for (const field of ['phone', 'address']) {
            if (
                allowedFields[field] !== undefined &&
                allowedFields[field] !== null &&
                typeof allowedFields[field] !== 'string'
            ) {
                return res.status(400).json({
                    message: `${field} must be text or null.`
                });
            }
        }

        connection = await db.getConnection();
        await connection.beginTransaction();

        // Confirm that the student exists
        const [students] = await connection.query(
            'SELECT user_id FROM students WHERE student_id = ?',
            [id]
        );

        if (students.length === 0) {
            await connection.rollback();

            return res.status(404).json({
                message: 'Student not found.'
            });
        }

        const userId = students[0].user_id;

        const userFields = [];
        const userValues = [];

        const studentFields = [];
        const studentValues = [];

        // Prepare user-table updates
        if (full_name !== undefined) {
            userFields.push('full_name = ?');
            userValues.push(full_name.trim());
        }

        if (email !== undefined) {
            userFields.push('email = ?');
            userValues.push(email.trim().toLowerCase());
        }

        // Prepare student-table updates
        if (age !== undefined) {
            studentFields.push('age = ?');
            studentValues.push(age === null ? null : Number(age));
        }

        if (grade_level !== undefined) {
            studentFields.push('grade_level = ?');
            studentValues.push(grade_level.trim());
        }

        if (phone !== undefined) {
            studentFields.push('phone = ?');
            studentValues.push(phone);
        }

        if (address !== undefined) {
            studentFields.push('address = ?');
            studentValues.push(address);
        }

        if (userFields.length > 0) {
            await connection.query(
                `UPDATE users
                 SET ${userFields.join(', ')}
                 WHERE user_id = ?`,
                [...userValues, userId]
            );
        }

        if (studentFields.length > 0) {
            await connection.query(
                `UPDATE students
                 SET ${studentFields.join(', ')}
                 WHERE student_id = ?`,
                [...studentValues, id]
            );
        }

        await connection.commit();

        return res.status(200).json({
            message: 'Student updated successfully.'
        });

    } catch (error) {
        if (connection) {
            await connection.rollback();
        }

        console.error('Admin update student error:', error.message);

        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                message: 'This email is already registered.'
            });
        }

        return res.status(500).json({
            message: 'Failed to update student.'
        });

    } finally {
        if (connection) {
            connection.release();
        }
    }
};



const deleteStudent = async (req, res) => {
  let connection;

  try {
    const { id } = req.params;

    connection = await db.getConnection();
    await connection.beginTransaction();

    // First, find the user account linked to this student.
    const [students] = await connection.query(
      'SELECT user_id FROM students WHERE student_id = ?',
      [id]
    );

    if (students.length === 0) {
      await connection.rollback();

      return res.status(404).json({
        message: 'Student not found.'
      });
    }

    const userId = students[0].user_id;

    // Delete the student profile first.
    await connection.query(
      'DELETE FROM students WHERE student_id = ?',
      [id]
    );

    // Then delete the associated user account.
    await connection.query(
      'DELETE FROM users WHERE user_id = ?',
      [userId]
    );

    await connection.commit();

    res.status(200).json({
      message: 'Student and associated user account deleted successfully!'
    });

  } catch (error) {
    if (connection) await connection.rollback();

    console.error('Delete student error:', error.message);

    res.status(500).json({
      message: 'Failed to delete student.'
    });

  } finally {
    if (connection) connection.release();
  }
};


module.exports = {
    registerStudent,
    getAllStudents,
    getStudentById,
    getMyProfile,
    updateMyProfile,
    updateStudent,
    deleteStudent

};
