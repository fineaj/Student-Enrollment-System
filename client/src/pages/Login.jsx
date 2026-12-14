
import { useState } from 'react';
import { Navigate, useNavigate,Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const Login = () => {

    const { user, login, loading } = useAuth();
    const navigate = useNavigate();

    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');

    if (user) {
        return (
            <Navigate
                to={user.role === 'admin' ? '/admin' : '/student'}
                replace
            />
        );
    }

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');

        try {
            const loggedInUser = await login(email, password);

            navigate(
                loggedInUser.role === 'admin' ? '/admin' : '/student',
                { replace: true }
            );

        } catch (err) {
            setError(
                err.response?.data?.message ||
                'Unable to log in. Please try again.'
            );
        }
    };

    return (
        <div className="login-page">

            <div className="login-card">

                <div className="brand-mark">
                    <span>SE</span>
                </div>

                <h1>Welcome Back</h1>

                <p className="muted">
                    Student Enrollment System
                </p>

                {error && (
                    <div className="error-message">
                        {error}
                    </div>
                )}

                <form onSubmit={handleSubmit}>

                    <label>Email Address</label>

                    <input
                        type="email"
                        placeholder="Enter your email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                    />

                    <label>Password</label>

                    <input
                        type="password"
                        placeholder="Enter your password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                    />

                    <button
                        type="submit"
                        className="primary-button"
                        disabled={loading}
                    >
                        {loading ? 'Signing in...' : 'Sign In'}
                    </button>
                 <div className="forgot-password-link">
    <Link to="/forgot-password">
        Forgot Password?
    </Link>
</div>
                </form>

                <p className="login-footer">
                    Secure access to your academic portal.
                </p>

            </div>

        </div>
    );
};

export default Login;
