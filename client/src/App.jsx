
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';

import { AuthProvider, useAuth } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';

import Login from './pages/Login';
import ActivateAccount from './pages/ActivateAccount';
import AdminDashboard from './pages/AdminDashboard';
import StudentDashboard from './pages/StudentDashboard';
import ChangePassword from './pages/ChangePassword';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';

import './App.css';

const HomeRedirect = () => {
    const { user } = useAuth();

    if (!localStorage.getItem('token') || !user) {
        return <Navigate to="/login" replace />;
    }

    return user.role === 'admin'
        ? <Navigate to="/admin" replace />
        : <Navigate to="/student" replace />;
};

function App() {
    return (
        <AuthProvider>
            <BrowserRouter>
                <Routes>

                    {/* PUBLIC ROUTES */}
                    <Route path="/login" element={<Login />} />
                    <Route path="/activate" element={<ActivateAccount />} />
                    <Route path="/forgot-password" element={<ForgotPassword />} />
                    <Route path="/reset-password" element={<ResetPassword />} />

                    {/* ADMIN ROUTES */}
                    <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
                        <Route path="/admin" element={<AdminDashboard />} />
                    </Route>

                    {/* STUDENT ROUTES */}
                    <Route element={<ProtectedRoute allowedRoles={['student']} />}>
                        <Route path="/student" element={<StudentDashboard />} />
                    </Route>

                    {/* DEFAULT PASSWORD MANAGEMENT */}
                    <Route element={<ProtectedRoute allowedRoles={['admin', 'student']} />}>
                        <Route path="/change-password" element={<ChangePassword />} />
                    </Route>

                    {/* HOME */}
                    <Route path="/" element={<HomeRedirect />} />
                    <Route path="*" element={<HomeRedirect />} />

                </Routes>
            </BrowserRouter>
        </AuthProvider>
    );
}

export default App;
