
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const ProtectedRoute = ({ allowedRoles }) => {

    const { user } = useAuth();

    if (!localStorage.getItem('token') || !user) {
        return <Navigate to="/login" replace />;
    }

    if (!allowedRoles.includes(user.role)) {
        return (
            <Navigate
                to={user.role === 'admin' ? '/admin' : '/student'}
                replace
            />
        );
    }

    return <Outlet />;
};

export default ProtectedRoute;
