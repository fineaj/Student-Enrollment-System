
const db = require('../config/db');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
    }
});
// LOGIN USER
const loginUser = async (req, res) => {
    let connection;

    try {
        // 1. Get login details from the frontend
        const { email, password } = req.body;

        // 2. Validate required fields
        if (!email || !password) {
            return res.status(400).json({
                message: 'Email and password are required.'
            });
        }

        // 3. Make sure the JWT secret is configured
        if (!process.env.JWT_SECRET) {
            console.error('JWT_SECRET is missing from environment variables.');

            return res.status(500).json({
                message: 'Server authentication is not configured.'
            });
        }

        // 4. Connect to the database
        connection = await db.getConnection();

        // 5. Find the user by email
        const [users] = await connection.query(
            `SELECT user_id, full_name, email, password_hash, role, is_active
             FROM users
             WHERE email = ?
             LIMIT 1`,
            [email.trim().toLowerCase()]
        );

        // 6. Check whether the account exists
        if (users.length === 0) {
            return res.status(401).json({
                message: 'Invalid email or password.'
            });
        }

        const user = users[0];
        if (!user.is_active) {
    return res.status(403).json({
        message: 'Please activate your account using the link sent to your email.'
    });
}

        // 7. Verify the password against its stored hash
        const passwordMatches = await bcrypt.compare(
            password,
            user.password_hash
        );

        if (!passwordMatches) {
            return res.status(401).json({
                message: 'Invalid email or password.'
            });
        }

        // 8. Only allow recognized roles
        if (!['admin', 'student'].includes(user.role)) {
            return res.status(403).json({
                message: 'This account has no valid role assigned.'
            });
        }

        // 9. Generate a signed authentication token
        const token = jwt.sign(
            {
                userId: user.user_id,
                role: user.role
            },
            process.env.JWT_SECRET,
            { expiresIn: '1d' }
        );

        // 10. Send token and safe user information
        return res.status(200).json({
            message: 'Login successful.',
            token,
            user: {
                user_id: user.user_id,
                full_name: user.full_name,
                email: user.email,
                role: user.role
            }
        });

    } catch (error) {
        console.error('Login error:', error.message);

        return res.status(500).json({
            message: 'Login failed. Please try again.'
        });

    } finally {
        if (connection) {
            connection.release();
        }
    }
};

// CHANGE PASSWORD
const changePassword = async (req, res) => {
    try {
        const userId = req.user.userId;

        const { currentPassword, newPassword } = req.body;

        // Validate input
        if (!currentPassword || !newPassword) {
            return res.status(400).json({
                message: 'Current and new passwords are required.'
            });
        }

        if (newPassword.length < 8) {
            return res.status(400).json({
                message: 'New password must contain at least 8 characters.'
            });
        }

        if (currentPassword === newPassword) {
            return res.status(400).json({
                message: 'New password must be different from current password.'
            });
        }

        // Find the logged-in user
        const [users] = await db.query(
            'SELECT password_hash FROM users WHERE user_id = ?',
            [userId]
        );

        if (users.length === 0) {
            return res.status(404).json({
                message: 'User account not found.'
            });
        }

        // Verify current password
        const passwordMatches = await bcrypt.compare(
            currentPassword,
            users[0].password_hash
        );

        if (!passwordMatches) {
            return res.status(401).json({
                message: 'Current password is incorrect.'
            });
        }

        // Hash new password
        const hashedPassword = await bcrypt.hash(newPassword, 10);

        // Update password
        await db.query(
            'UPDATE users SET password_hash = ? WHERE user_id = ?',
            [hashedPassword, userId]
        );

        return res.status(200).json({
            message: 'Password changed successfully.'
        });

    } catch (error) {
        console.error('Change password error:', error.message);

        return res.status(500).json({
            message: 'Failed to change password.'
        });
    }
};

const activateAccount = async (req, res) => {
    try {
        const { token, password } = req.body;

        if (!token || !password) {
            return res.status(400).json({
                message: 'Activation token and password are required.'
            });
        }

        if (password.length < 8) {
            return res.status(400).json({
                message: 'Password must contain at least 8 characters.'
            });
        }

        const tokenHash = crypto
            .createHash('sha256')
            .update(token)
            .digest('hex');

        const [users] = await db.query(
            `SELECT user_id
             FROM users
             WHERE activation_token_hash = ?
             AND activation_expires_at > NOW()
             AND is_active = 0
             AND role = 'student'
             LIMIT 1`,
            [tokenHash]
        );

        if (users.length === 0) {
            return res.status(400).json({
                message: 'Activation link is invalid, expired or already used.'
            });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        await db.query(
            `UPDATE users
             SET password_hash = ?,
                 is_active = 1,
                 activation_token_hash = NULL,
                 activation_expires_at = NULL
             WHERE user_id = ?`,
            [hashedPassword, users[0].user_id]
        );

        return res.status(200).json({
            message: 'Account activated successfully! You can now log in.'
        });

    } catch (error) {
        console.error('Activation error:', error.message);

        return res.status(500).json({
            message: 'Account activation failed.'
        });
    }
};

const forgotPassword = async (req, res) => {
    try {
        const { email } = req.body;

        if (!email) {
            return res.status(400).json({
                message: 'Email address is required.'
            });
        }

        const [users] = await db.query(
            `SELECT user_id, full_name, email
             FROM users
             WHERE email = ?
             AND is_active = 1
             LIMIT 1`,
            [email.trim().toLowerCase()]
        );

        // Always return the same response to prevent email enumeration.
        const response = {
            message: 'If an active account exists with that email, a password reset link will be sent.'
        };

        if (users.length === 0) {
            return res.status(200).json(response);
        }

        const user = users[0];

        const rawToken = crypto.randomBytes(32).toString('hex');

        const tokenHash = crypto
            .createHash('sha256')
            .update(rawToken)
            .digest('hex');

        await db.query(
            `UPDATE users
             SET password_reset_token_hash = ?,
                 password_reset_expires_at =
                 DATE_ADD(NOW(), INTERVAL 30 MINUTE)
             WHERE user_id = ?`,
            [tokenHash, user.user_id]
        );

        const resetLink =
            `${process.env.FRONTEND_URL}/reset-password?token=${rawToken}`;

        await transporter.sendMail({
            from: `"Student Enrollment System" <${process.env.EMAIL_USER}>`,
            to: user.email,
            subject: 'Reset Your Password',
            html: `
                <div style="font-family:Arial;padding:25px;">
                    <h2>Hello ${user.full_name},</h2>
                    <p>We received a request to reset your password.</p>
                    <a href="${resetLink}"
                       style="background:#0f766e;color:white;
                       padding:12px 20px;text-decoration:none;
                       border-radius:6px;">
                       Reset Password
                    </a>
                    <p>This link expires in 30 minutes.</p>
                    <p>If you did not request this, ignore this email.</p>
                </div>
            `
        });

        return res.status(200).json(response);

    } catch (error) {
        console.error('Forgot password error:', error.message);

        return res.status(500).json({
            message: 'Unable to process your request. Please try again.'
        });
    }
};

const resetPassword = async (req, res) => {
    try {
        const { token, password } = req.body;

        if (!token || !password) {
            return res.status(400).json({
                message: 'Token and new password are required.'
            });
        }

        if (password.length < 8) {
            return res.status(400).json({
                message: 'Password must contain at least 8 characters.'
            });
        }

        const tokenHash = crypto
            .createHash('sha256')
            .update(token)
            .digest('hex');

        const [users] = await db.query(
            `SELECT user_id FROM users
             WHERE password_reset_token_hash = ?
             AND password_reset_expires_at > NOW()
             AND is_active = 1
             LIMIT 1`,
            [tokenHash]
        );

        if (users.length === 0) {
            return res.status(400).json({
                message: 'Password reset link is invalid or expired.'
            });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        await db.query(
            `UPDATE users
             SET password_hash = ?,
                 password_reset_token_hash = NULL,
                 password_reset_expires_at = NULL
             WHERE user_id = ?`,
            [hashedPassword, users[0].user_id]
        );

        return res.status(200).json({
            message: 'Password reset successfully. You can now log in.'
        });

    } catch (error) {
        console.error('Reset password error:', error.message);

        return res.status(500).json({
            message: 'Password reset failed.'
        });
    }
};

module.exports = { loginUser,
    changePassword,
    activateAccount,
    forgotPassword,
    resetPassword
 };
