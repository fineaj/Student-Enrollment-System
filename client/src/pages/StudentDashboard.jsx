
import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Toast from '../components/Toast';
import api from '../services/api';

const StudentDashboard = () => {
    const { logout } = useAuth();
    const navigate = useNavigate();

    const [profile, setProfile] = useState(null);
    const [courses, setCourses] = useState([]);
    const [enrollments, setEnrollments] = useState([]);

    const [loading, setLoading] = useState(true);
    const [coursesLoading, setCoursesLoading] = useState(false);
    const [enrollmentsLoading, setEnrollmentsLoading] = useState(false);

    const [error, setError] = useState('');
    const [showProfileMenu, setShowProfileMenu] = useState(false);
    const [editing, setEditing] = useState(false);
    const [saving, setSaving] = useState(false);

    const [activeView, setActiveView] = useState('dashboard');
    const [academicYear, setAcademicYear] = useState('2026/2027');
    const [submittingCourse, setSubmittingCourse] = useState(null);

    const [notification, setNotification] = useState(null);

    const closeToast = useCallback(() => {
        setNotification(null);
    }, []);

    const showToast = (type, message) => {
        setNotification({ type, message, id: Date.now() });
    };

    const fetchProfile = async () => {
        try {
            const response = await api.get('/students/me');
            setProfile(response.data);
            setError('');
        } catch (err) {
            setError(
                err.response?.data?.message ||
                'Unable to load your profile.'
            );
        } finally {
            setLoading(false);
        }
    };

    const fetchCourses = async () => {
        setCoursesLoading(true);

        try {
            const response = await api.get('/courses');
            setCourses(response.data.courses || []);
        } catch (err) {
            showToast(
                'error',
                err.response?.data?.message || 'Unable to load courses.'
            );
        } finally {
            setCoursesLoading(false);
        }
    };

    const fetchEnrollments = async () => {
        setEnrollmentsLoading(true);

        try {
            const response = await api.get('/enrollments/my');
            setEnrollments(response.data.enrollments || []);
        } catch (err) {
            showToast(
                'error',
                err.response?.data?.message ||
                'Unable to load your enrollment history.'
            );
        } finally {
            setEnrollmentsLoading(false);
        }
    };

    const refreshEnrollmentData = async () => {
        await Promise.all([
            fetchCourses(),
            fetchEnrollments()
        ]);
    };

    useEffect(() => {
        fetchProfile();
        refreshEnrollmentData();
    }, []);

    const handleUpdate = async (e) => {
        e.preventDefault();
        setSaving(true);

        const data = Object.fromEntries(
            new FormData(e.target).entries()
        );

        try {
            await api.put('/students/me', data);
            await fetchProfile();
            setEditing(false);
            showToast('success', 'Your profile has been updated successfully!');
        } catch (err) {
            showToast(
                'error',
                err.response?.data?.message || 'Profile update failed.'
            );
        } finally {
            setSaving(false);
        }
    };

    const handleEnrollment = async (course) => {
        if (!/^\d{4}\/\d{4}$/.test(academicYear) ||
            Number(academicYear.slice(5)) !==
            Number(academicYear.slice(0, 4)) + 1) {
            showToast('error', 'Enter a valid academic year, e.g. 2026/2027.');
            return;
        }

        const alreadyRequested = enrollments.some(
            (enrollment) =>
                Number(enrollment.course_id) === Number(course.course_id) &&
                enrollment.academic_year === academicYear
        );

        if (alreadyRequested) {
            showToast(
                'error',
                'You have already requested this course for this academic year.'
            );
            return;
        }

        if (!window.confirm(
            `Submit an enrollment request for ${course.course_name} (${academicYear})?`
        )) return;

        setSubmittingCourse(course.course_id);

        try {
            const response = await api.post('/enrollments', {
                course_id: course.course_id,
                academic_year: academicYear
            });

            showToast(
                'success',
                response.data.message || 'Enrollment request submitted successfully!'
            );

            await fetchEnrollments();
            setActiveView('enrollments');
        } catch (err) {
            showToast(
                'error',
                err.response?.data?.message ||
                'Unable to submit enrollment request.'
            );
        } finally {
            setSubmittingCourse(null);
        }
    };

    const getStatusClass = (status) => {
        return `enrollment-status ${String(status || '').toLowerCase()}`;
    };

    const pendingCount = enrollments.filter(
        item => item.status === 'pending'
    ).length;

    const approvedCount = enrollments.filter(
        item => item.status === 'approved'
    ).length;

    const rejectedCount = enrollments.filter(
        item => item.status === 'rejected'
    ).length;

    if (loading) {
        return (
            <div className="dashboard">
                <main className="dashboard-main">
                    <p>Loading your dashboard...</p>
                </main>
            </div>
        );
    }

    if (error || !profile) {
        return (
            <div className="dashboard">
                <main className="dashboard-main">
                    <p className="error-message">
                        {error || 'Student profile not found.'}
                    </p>
                    <button className="primary-button" onClick={fetchProfile}>
                        Try Again
                    </button>
                </main>
            </div>
        );
    }

    return (
        <div className="dashboard">
            <Toast
                notification={notification}
                onClose={closeToast}
            />

            <aside className="sidebar">
                <div className="sidebar-brand">
                    <span className="brand-mark small">SE</span>
                    <h2>Enrollment</h2>
                </div>

                <p className="sidebar-label">STUDENT PORTAL</p>

                <button
                    className={`nav-item ${activeView === 'dashboard' ? 'active' : ''}`}
                    onClick={() => setActiveView('dashboard')}
                >
                    My Dashboard
                </button>

                <button
                    className={`nav-item ${activeView === 'courses' ? 'active' : ''}`}
                    onClick={() => {
                        setActiveView('courses');
                        fetchCourses();
                    }}
                >
                    Available Courses
                </button>

                <button
                    className={`nav-item ${activeView === 'enrollments' ? 'active' : ''}`}
                    onClick={() => {
                        setActiveView('enrollments');
                        fetchEnrollments();
                    }}
                >
                    My Enrollments
                </button>

                <div className="sidebar-bottom">
                    <p>{profile.full_name}</p>
                    <small>Student</small>

                    <button className="logout-button" onClick={logout}>
                        Sign Out
                    </button>
                </div>
            </aside>

            <main className="dashboard-main">
                <header className="topbar">
                    <div>
                        <h2>Student Dashboard</h2>
                        <p>Your academic information</p>
                    </div>

                    <div className="profile-menu-wrapper">
                        <button
                            type="button"
                            className="profile-icon"
                            onClick={() => setShowProfileMenu(!showProfileMenu)}
                            aria-label="Open profile menu"
                            aria-expanded={showProfileMenu}
                        >
                            {profile.full_name.charAt(0).toUpperCase()}
                        </button>

                        {showProfileMenu && (
                            <div className="profile-dropdown">
                                <p className="profile-dropdown-name">
                                    {profile.full_name}
                                </p>
                                <small>{profile.email}</small>

                                <button onClick={() => {
                                    setEditing(true);
                                    setActiveView('dashboard');
                                    setShowProfileMenu(false);
                                }}>
                                    Edit Profile
                                </button>

                                <button onClick={() => navigate('/change-password')}>
                                    Change Password
                                </button>

                                <button onClick={logout}>
                                    Sign Out
                                </button>
                            </div>
                        )}
                    </div>
                </header>

                <section className="dashboard-content">

                    {activeView === 'dashboard' && (
                        <>
                            <div className="welcome-heading">
                                <div>
                                    <h1>Hello, {profile.full_name}!</h1>
                                    <p>
                                        Welcome to your student portal.
                                        Here is your academic overview.
                                    </p>
                                </div>
                            </div>

                            <div className="stats-grid">
                                <div className="stats-card">
                                    <p>Student ID</p>
                                    <h2>{profile.student_id}</h2>
                                    <span>Your enrollment number</span>
                                </div>

                                <div className="stats-card">
                                    <p>Grade Level</p>
                                    <h2>{profile.grade_level}</h2>
                                    <span>Your current academic level</span>
                                </div>

                                <div className="stats-card">
                                    <p>Pending Requests</p>
                                    <h2>{pendingCount}</h2>
                                    <span>Awaiting administrator review</span>
                                </div>

                                <div className="stats-card">
                                    <p>Approved Enrollments</p>
                                    <h2>{approvedCount}</h2>
                                    <span>Approved course requests</span>
                                </div>
                            </div>

                            <section className="table-section">
                                <div className="table-heading">
                                    <div>
                                        <h2>My Personal Information</h2>
                                        <p>Your registered student information.</p>
                                    </div>

                                    {!editing && (
                                        <button
                                            className="primary-button"
                                            onClick={() => setEditing(true)}
                                        >
                                            Edit Profile
                                        </button>
                                    )}
                                </div>

                                {!editing ? (
                                    <div className="student-details">
                                        <div>
                                            <label>Full Name</label>
                                            <p>{profile.full_name}</p>
                                        </div>

                                        <div>
                                            <label>Email Address</label>
                                            <p>{profile.email}</p>
                                        </div>

                                        <div>
                                            <label>Age</label>
                                            <p>{profile.age ?? '-'}</p>
                                        </div>

                                        <div>
                                            <label>Grade Level</label>
                                            <p>{profile.grade_level}</p>
                                        </div>

                                        <div>
                                            <label>Phone Number</label>
                                            <p>{profile.phone || '-'}</p>
                                        </div>

                                        <div>
                                            <label>Address</label>
                                            <p>{profile.address || '-'}</p>
                                        </div>
                                    </div>
                                ) : (
                                    <form className="student-form" onSubmit={handleUpdate}>
                                        <label>Full Name</label>
                                        <input name="full_name" defaultValue={profile.full_name} required />

                                        <label>Email Address</label>
                                        <input type="email" name="email" defaultValue={profile.email} required />

                                        <label>Age</label>
                                        <input type="number" name="age" defaultValue={profile.age ?? ''} min="1" />

                                        <label>Phone Number</label>
                                        <input name="phone" defaultValue={profile.phone || ''} />

                                        <label>Address</label>
                                        <input name="address" defaultValue={profile.address || ''} />

                                        <div className="form-buttons">
                                            <button type="submit" className="primary-button" disabled={saving}>
                                                {saving ? 'Saving...' : 'Save Changes'}
                                            </button>

                                            <button
                                                type="button"
                                                className="secondary-button"
                                                onClick={() => setEditing(false)}
                                                disabled={saving}
                                            >
                                                Cancel
                                            </button>
                                        </div>
                                    </form>
                                )}
                            </section>
                        </>
                    )}

                    {activeView === 'courses' && (
                        <section className="table-section">
                            <div className="table-heading">
                                <div>
                                    <h2>Available Courses</h2>
                                    <p>Browse courses and submit enrollment requests.</p>
                                </div>

                                <button className="secondary-button" onClick={fetchCourses}>
                                    Refresh
                                </button>
                            </div>

                            <div className="academic-year-control">
                                <label htmlFor="academic-year">Academic Year</label>
                                <input
                                    id="academic-year"
                                    value={academicYear}
                                    onChange={(e) => setAcademicYear(e.target.value)}
                                    placeholder="2026/2027"
                                />
                            </div>

                            {coursesLoading ? (
                                <p>Loading available courses...</p>
                            ) : courses.length === 0 ? (
                                <p className="empty-message">
                                    No active courses are currently available.
                                </p>
                            ) : (
                                <div className="table-container">
                                    <table>
                                        <thead>
                                            <tr>
                                                <th>Course</th>
                                                <th>Code</th>
                                                <th>Description</th>
                                                <th>Capacity</th>
                                                <th>Action</th>
                                            </tr>
                                        </thead>

                                        <tbody>
                                            {courses.map(course => {
                                                const alreadyRequested = enrollments.some(
                                                    item =>
                                                        Number(item.course_id) === Number(course.course_id) &&
                                                        item.academic_year === academicYear
                                                );

                                                return (
                                                    <tr key={course.course_id}>
                                                        <td>{course.course_name}</td>
                                                        <td>{course.course_code}</td>
                                                        <td>{course.description || '-'}</td>
                                                        <td>{course.capacity}</td>
                                                        <td>
                                                            <button
                                                                className="primary-button"
                                                                disabled={alreadyRequested || submittingCourse === course.course_id}
                                                                onClick={() => handleEnrollment(course)}
                                                            >
                                                                {submittingCourse === course.course_id
                                                                    ? 'Submitting...'
                                                                    : alreadyRequested
                                                                        ? 'Already Requested'
                                                                        : 'Enroll'}
                                                            </button>
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </section>
                    )}

                    {activeView === 'enrollments' && (
                        <section className="table-section">
                            <div className="table-heading">
                                <div>
                                    <h2>My Enrollments</h2>
                                    <p>Track the progress of your course requests.</p>
                                </div>

                                <button className="secondary-button" onClick={fetchEnrollments}>
                                    Refresh
                                </button>
                            </div>

                            {enrollmentsLoading ? (
                                <p>Loading enrollment history...</p>
                            ) : enrollments.length === 0 ? (
                                <p className="empty-message">
                                    You have not submitted any enrollment requests yet.
                                </p>
                            ) : (
                                <div className="table-container">
                                    <table>
                                        <thead>
                                            <tr>
                                                <th>Course</th>
                                                <th>Code</th>
                                                <th>Academic Year</th>
                                                <th>Request Date</th>
                                                <th>Enrollment Status</th>
                                                <th>Course Availability</th>
                                            </tr>
                                        </thead>

                                        <tbody>
                                            {enrollments.map(item => (
                                                <tr key={item.enrollment_id}>
                                                    <td>{item.course_name}</td>
                                                    <td>{item.course_code}</td>
                                                    <td>{item.academic_year}</td>
                                                    <td>
                                                        {item.enrollment_date
                                                            ? new Date(item.enrollment_date).toLocaleDateString()
                                                            : '-'}
                                                    </td>
                                                   <td>
    <span className={getStatusClass(item.status)}>
        {item.status}
    </span>
</td>
<td>
    <span className={`enrollment-status ${
        Number(item.is_active) === 1 || item.is_active === true
            ? 'approved'
            : 'inactive'
    }`}>
        {Number(item.is_active) === 1 || item.is_active === true
            ? 'Active'
            : 'Inactive'}
    </span>
</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </section>
                    )}

                </section>
            </main>
        </div>
    );
};

export default StudentDashboard;
