
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';

function ChangePassword() {
    const navigate = useNavigate();

    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [message, setMessage] = useState('');
    const [error, setError] = useState('');

    const handleSubmit = async (e) => {
        e.preventDefault();

        setMessage('');
        setError('');

        if (newPassword.length < 8) {
            setError('New password must contain at least 8 characters.');
            return;
        }

        if (newPassword !== confirmPassword) {
            setError('New passwords do not match.');
            return;
        }

        try {
            const response = await api.put('/auth/change-password', {
                currentPassword,
                newPassword
            });

            setMessage(response.data.message);

            setCurrentPassword('');
            setNewPassword('');
            setConfirmPassword('');

        } catch (err) {
            setError(
                err.response?.data?.message ||
                'Unable to change password.'
            );
        }
    };

    return (
        <div className="auth-page">
            <div className="auth-card">
                <h1>Change Password</h1>

                <p>Keep your account secure with a strong password.</p>

                {message && <div className="success-message">{message}</div>}
                {error && <div className="error-message">{error}</div>}

                <form onSubmit={handleSubmit}>
                    <label>Current Password</label>
                    <input
                        type="password"
                        value={currentPassword}
                        onChange={e => setCurrentPassword(e.target.value)}
                        required
                    />

                    <label>New Password</label>
                    <input
                        type="password"
                        value={newPassword}
                        onChange={e => setNewPassword(e.target.value)}
                        minLength="8"
                        required
                    />

                    <label>Confirm New Password</label>
                    <input
                        type="password"
                        value={confirmPassword}
                        onChange={e => setConfirmPassword(e.target.value)}
                        minLength="8"
                        required
                    />

                    <button type="submit">
                        Update Password
                    </button>

                    <button
                        type="button"
                        onClick={() => navigate(-1)}
                    >
                        Go Back
                    </button>
                </form>
            </div>
        </div>
    );
}

export default ChangePassword;
