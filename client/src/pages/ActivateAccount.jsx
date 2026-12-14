
import { useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import api from '../services/api';

function ActivateAccount() {
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();

    const token = searchParams.get('token');

    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState('');
    const [error, setError] = useState('');

    const handleSubmit = async (e) => {
        e.preventDefault();

        setError('');
        setMessage('');

        if (!token) {
            setError('Invalid activation link.');
            return;
        }

        if (password.length < 8) {
            setError('Password must contain at least 8 characters.');
            return;
        }

        if (password !== confirmPassword) {
            setError('Passwords do not match.');
            return;
        }

        try {
            setLoading(true);

            const response = await api.post('/auth/activate', {
                token,
                password
            });

            setMessage(response.data.message);

            setTimeout(() => {
                navigate('/login');
            }, 2000);

        } catch (err) {
            setError(
                err.response?.data?.message ||
                'Account activation failed.'
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="auth-page">
            <div className="auth-card">
                <h1>Activate Your Account</h1>

                <p>Create your personal password to access your student account.</p>

                {error && <div className="error-message">{error}</div>}
                {message && <div className="success-message">{message}</div>}

                {token ? (
                    <form onSubmit={handleSubmit}>
                        <label>New Password</label>
                        <input
                            type="password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            minLength="8"
                            required
                            placeholder="Create password"
                        />

                        <label>Confirm Password</label>
                        <input
                            type="password"
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            minLength="8"
                            required
                            placeholder="Confirm password"
                        />

                        <button type="submit" disabled={loading}>
                            {loading ? 'Activating...' : 'Activate Account'}
                        </button>
                    </form>
                ) : (
                    <p>This activation link is missing its token.</p>
                )}
            </div>
        </div>
    );
}

export default ActivateAccount;
