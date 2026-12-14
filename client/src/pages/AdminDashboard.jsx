
import { useEffect, useState, useCallback } from 'react';
import Toast from '../components/Toast';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';

const AdminDashboard = () => {
    const { user, logout } = useAuth();

    // STUDENT MANAGEMENT
    const [students, setStudents] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [showForm, setShowForm] = useState(false);
    const [editingStudent, setEditingStudent] = useState(null);
    const [search, setSearch] = useState('');

    // COURSE AND ENROLLMENT MANAGEMENT
    const [courses, setCourses] = useState([]);
    const [enrollments, setEnrollments] = useState([]);
    const [courseLoading, setCourseLoading] = useState(false);
    const [enrollmentLoading, setEnrollmentLoading] = useState(false);

    const [showCourseForm, setShowCourseForm] = useState(false);
    const [editingCourse, setEditingCourse] = useState(null);
    const [savingCourse, setSavingCourse] = useState(false);
    const [processingEnrollment, setProcessingEnrollment] = useState(null);

    const [activeView, setActiveView] = useState('dashboard');
    const [enrollmentFilter, setEnrollmentFilter] = useState('all');
    const [notification, setNotification] = useState(null);

    const closeToast = useCallback(() => {
        setNotification(null);
    }, []);

    const showToast = (type, message) => {
        setNotification({ type, message, id: Date.now() });
    };

    // =========================
    // STUDENT MANAGEMENT
    // =========================

    const fetchStudents = async () => {
        try {
            const response = await api.get('/students');
            setStudents(response.data);
            setError('');
        } catch (err) {
            setError(
                err.response?.data?.message ||
                'Unable to retrieve student records.'
            );
        } finally {
            setLoading(false);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        const data = Object.fromEntries(
            new FormData(e.target).entries()
        );

        try {
            await api.post('/students', data);
            setShowForm(false);
            await fetchStudents();
            showToast('success', 'Student registered successfully!');
        } catch (err) {
            showToast(
                'error',
                err.response?.data?.message || 'Failed to register student.'
            );
        }
    };

    const handleUpdate = async (e) => {
        e.preventDefault();

        const data = Object.fromEntries(
            new FormData(e.target).entries()
        );

        try {
            await api.put(
                `/students/${editingStudent.student_id}`,
                data
            );

            setEditingStudent(null);
            await fetchStudents();
            showToast('success', 'Student information updated successfully!');
        } catch (err) {
            showToast(
                'error',
                err.response?.data?.message || 'Failed to update student.'
            );
        }
    };

    const handleDelete = async (id) => {
        if (!window.confirm(
            'Are you sure you want to delete this student?'
        )) return;

        try {
            await api.delete(`/students/${id}`);
            await fetchStudents();
            showToast('success', 'Student deleted successfully!');
        } catch (err) {
            showToast(
                'error',
                err.response?.data?.message || 'Failed to delete student.'
            );
        }
    };

    // =========================
    // COURSE MANAGEMENT
    // =========================

    const fetchCourses = async () => {
        setCourseLoading(true);

        try {
            const response = await api.get('/courses');
            setCourses(response.data.courses || []);
        } catch (err) {
            showToast(
                'error',
                err.response?.data?.message || 'Unable to retrieve courses.'
            );
        } finally {
            setCourseLoading(false);
        }
    };

    const handleCourseSubmit = async (e) => {
        e.preventDefault();
        setSavingCourse(true);

        const formData = Object.fromEntries(
            new FormData(e.target).entries()
        );

        const data = {
            course_name: formData.course_name.trim(),
            course_code: formData.course_code.trim().toUpperCase(),
            description: formData.description.trim(),
            capacity: Number(formData.capacity)
        };

        try {
            if (editingCourse) {
                await api.put(
                    `/courses/${editingCourse.course_id}`,
                    data
                );

                showToast('success', 'Course updated successfully!');
            } else {
                await api.post('/courses', data);
                showToast('success', 'Course created successfully!');
            }

            setShowCourseForm(false);
            setEditingCourse(null);
            await fetchCourses();

        } catch (err) {
            showToast(
                'error',
                err.response?.data?.message || 'Failed to save course.'
            );
        } finally {
            setSavingCourse(false);
        }
    };

    const handleCourseStatus = async (course) => {
        const currentlyActive =
            Number(course.is_active) === 1 ||
            course.is_active === true;

        const nextStatus = currentlyActive ? 0 : 1;
        const action = currentlyActive ? 'deactivate' : 'activate';

        if (!window.confirm(
            `Are you sure you want to ${action} ${course.course_name}?`
        )) return;

        try {
            await api.patch(
                `/courses/${course.course_id}/status`,
                { is_active: nextStatus }
            );

            await fetchCourses();

            showToast(
                'success',
                `Course ${action}d successfully!`
            );
        } catch (err) {
            showToast(
                'error',
                err.response?.data?.message ||
                `Failed to ${action} course.`
            );
        }
    };

    // =========================
    // ENROLLMENT MANAGEMENT
    // =========================

    const fetchEnrollments = async () => {
        setEnrollmentLoading(true);

        try {
            const response = await api.get('/enrollments');
            setEnrollments(response.data.enrollments || []);
        } catch (err) {
            showToast(
                'error',
                err.response?.data?.message ||
                'Unable to retrieve enrollment requests.'
            );
        } finally {
            setEnrollmentLoading(false);
        }
    };

    const handleEnrollmentDecision = async (enrollment, status) => {
        const actionLabels = {
            approved: enrollment.status === 'cancelled'
                ? 're-enroll'
                : 'approve',
            rejected: 'reject',
            cancelled: 'remove'
        };

        const action = actionLabels[status];

        if (!window.confirm(
            `Are you sure you want to ${action} ${enrollment.full_name} for ${enrollment.course_name}?`
        )) return;

        setProcessingEnrollment(enrollment.enrollment_id);

        try {
            await api.patch(
                `/enrollments/${enrollment.enrollment_id}/status`,
                { status }
            );

            await fetchEnrollments();

            showToast(
                'success',
                status === 'approved' && enrollment.status === 'cancelled'
                    ? 'Student successfully re-enrolled!'
                    : status === 'cancelled'
                        ? 'Student successfully removed from the course!'
                        : `Enrollment request ${status} successfully!`
            );

        } catch (err) {
            showToast(
                'error',
                err.response?.data?.message ||
                `Failed to ${action} enrollment.`
            );
        } finally {
            setProcessingEnrollment(null);
        }
    };

    // =========================
    // INITIAL DATA
    // =========================

    useEffect(() => {
        fetchStudents();
        fetchCourses();
        fetchEnrollments();
    }, []);

    // =========================
    // FILTERING AND STATISTICS
    // =========================

    const filteredStudents = students.filter((student) =>
        [
            student.full_name,
            student.email,
            student.grade_level
        ].some((value) =>
            String(value || '')
                .toLowerCase()
                .includes(search.toLowerCase())
        )
    );

    const filteredEnrollments = enrollments.filter((item) =>
        enrollmentFilter === 'all'
            ? true
            : item.status === enrollmentFilter
    );

    const pendingCount = enrollments.filter(
        item => item.status === 'pending'
    ).length;

    const approvedCount = enrollments.filter(
        item => item.status === 'approved'
    ).length;

    const rejectedCount = enrollments.filter(
        item => item.status === 'rejected'
    ).length;

    const cancelledCount = enrollments.filter(
        item => item.status === 'cancelled'
    ).length;

    const activeCourses = courses.filter(
        course =>
            Number(course.is_active) === 1 ||
            course.is_active === true
    ).length;

    const getStatusClass = (status) =>
        `enrollment-status ${String(status || '').toLowerCase()}`;

    // =========================
    // DASHBOARD
    // =========================

    return (
        <div className="dashboard">

            <Toast
                notification={notification}
                onClose={closeToast}
            />

            <aside className="sidebar">

                <div className="sidebar-brand">
                    <span className="brand-mark small">SE</span>
                    <h2>Student Enrollment</h2>
                </div>

                <p className="sidebar-label">MAIN MENU</p>

                <button
                    className={`nav-item ${activeView === 'dashboard' ? 'active' : ''}`}
                    onClick={() => {
                        setActiveView('dashboard');
                        setShowForm(false);
                        setEditingStudent(null);
                        setShowCourseForm(false);
                        setEditingCourse(null);
                    }}
                >
                    Dashboard
                </button>

                <button
                    className={`nav-item ${activeView === 'students' ? 'active' : ''}`}
                    onClick={() => {
                        setActiveView('students');
                        setShowForm(false);
                        setEditingStudent(null);
                    }}
                >
                    Students
                </button>

                <button
                    className={`nav-item ${activeView === 'courses' ? 'active' : ''}`}
                    onClick={() => {
                        setActiveView('courses');
                        setShowCourseForm(false);
                        setEditingCourse(null);
                        fetchCourses();
                    }}
                >
                    Course Management
                </button>

                <button
                    className={`nav-item ${activeView === 'enrollments' ? 'active' : ''}`}
                    onClick={() => {
                        setActiveView('enrollments');
                        fetchEnrollments();
                    }}
                >
                    Enrollment Requests
                </button>

                <div className="sidebar-bottom">
                    <p>{user?.full_name}</p>
                    <small>Administrator</small>

                    <button
                        className="logout-button"
                        onClick={logout}
                    >
                        Sign Out
                    </button>
                </div>

            </aside>

            <main className="dashboard-main">

                <header className="topbar">
                    <div>
                        <h2>Administrator Dashboard</h2>
                        <p>Student Enrollment Management</p>
                    </div>

                    <span className="role-badge">ADMIN</span>
                </header>

                <section className="dashboard-content">

                    {/* DASHBOARD VIEW */}

                    {activeView === 'dashboard' && (
                        <>
                            <div className="welcome-heading">
                                <div>
                                    <h1>Welcome back, {user?.full_name}!</h1>
                                    <p>
                                        Manage students, courses and enrollment requests.
                                    </p>
                                </div>
                            </div>

                            <div className="stats-grid">

                                <div className="stats-card">
                                    <p>Total Students</p>
                                    <h2>{students.length}</h2>
                                    <span>Registered students</span>
                                </div>

                                <div className="stats-card">
                                    <p>Active Courses</p>
                                    <h2>{activeCourses}</h2>
                                    <span>Courses available to students</span>
                                </div>

                                <div className="stats-card">
                                    <p>Pending Requests</p>
                                    <h2>{pendingCount}</h2>
                                    <span>Awaiting review</span>
                                </div>

                                <div className="stats-card">
                                    <p>Approved Requests</p>
                                    <h2>{approvedCount}</h2>
                                    <span>Successfully approved</span>
                                </div>

                            </div>

                            <section className="table-section">
                                <div className="table-heading">
                                    <div>
                                        <h2>Enrollment Overview</h2>
                                        <p>Summary of current enrollment decisions.</p>
                                    </div>

                                    <button
                                        className="primary-button"
                                        onClick={() => {
                                            setActiveView('enrollments');
                                            fetchEnrollments();
                                        }}
                                    >
                                        Review Requests
                                    </button>
                                </div>

                                <div className="stats-grid">
                                    <div className="stats-card">
                                        <p>Pending</p>
                                        <h2>{pendingCount}</h2>
                                    </div>

                                    <div className="stats-card">
                                        <p>Approved</p>
                                        <h2>{approvedCount}</h2>
                                    </div>

                                    <div className="stats-card">
                                        <p>Rejected</p>
                                        <h2>{rejectedCount}</h2>
                                    </div>

                                    <div className="stats-card">
                                        <p>Cancelled</p>
                                        <h2>{cancelledCount}</h2>
                                    </div>

                                    <div className="stats-card">
                                        <p>Total Requests</p>
                                        <h2>{enrollments.length}</h2>
                                    </div>
                                </div>
                            </section>
                        </>
                    )}

                    {/* STUDENT MANAGEMENT */}

                    {activeView === 'students' && (
                        <>
                            {(showForm || editingStudent) && (
                                <section className="form-section">
                                    <h2>
                                        {editingStudent
                                            ? 'Edit Student'
                                            : 'Register New Student'}
                                    </h2>

                                    <form
                                        className="student-form"
                                        autoComplete="off"
                                        onSubmit={
                                            editingStudent
                                                ? handleUpdate
                                                : handleSubmit
                                        }
                                    >
                                        <label>Full Name</label>
                                        <input
                                            name="full_name"
                                            defaultValue={editingStudent?.full_name || ''}
                                            required
                                        />

                                        <label>Email</label>
                                        <input
                                            type="email"
                                            name="email"
                                            defaultValue={editingStudent?.email || ''}
                                            required
                                        />

                                        <label>Age</label>
                                        <input
                                            type="number"
                                            name="age"
                                            min="1"
                                            defaultValue={editingStudent?.age ?? ''}
                                            required
                                        />

                                        <label>Grade Level</label>
                                        <input
                                            name="grade_level"
                                            defaultValue={editingStudent?.grade_level || ''}
                                            required
                                        />

                                        <label>Phone</label>
                                        <input
                                            name="phone"
                                            defaultValue={editingStudent?.phone || ''}
                                        />

                                        <label>Address</label>
                                        <input
                                            name="address"
                                            defaultValue={editingStudent?.address || ''}
                                        />

                                        <div className="form-buttons">
                                            <button
                                                className="primary-button"
                                                type="submit"
                                            >
                                                {editingStudent
                                                    ? 'Save Changes'
                                                    : 'Register Student'}
                                            </button>

                                            <button
                                                type="button"
                                                className="secondary-button"
                                                onClick={() => {
                                                    setShowForm(false);
                                                    setEditingStudent(null);
                                                }}
                                            >
                                                Cancel
                                            </button>
                                        </div>
                                    </form>
                                </section>
                            )}

                            <section className="table-section">
                                <div className="table-heading">
                                    <div>
                                        <h2>Registered Students</h2>
                                        <p>Manage your student records.</p>
                                    </div>

                                    <div className="student-toolbar">
                                        <input
                                            className="search-input"
                                            placeholder="Search students..."
                                            value={search}
                                            onChange={(e) => setSearch(e.target.value)}
                                        />

                                        <button
                                            className="primary-button"
                                            onClick={() => {
                                                setEditingStudent(null);
                                                setShowForm(true);
                                            }}
                                        >
                                            + Add Student
                                        </button>
                                    </div>
                                </div>

                                {loading && <p>Loading students...</p>}

                                {error && (
                                    <p className="error-message">{error}</p>
                                )}

                                {!loading && !error && (
                                    <div className="table-container">
                                        <table>
                                            <thead>
                                                <tr>
                                                    <th>ID</th>
                                                    <th>Full Name</th>
                                                    <th>Email</th>
                                                    <th>Age</th>
                                                    <th>Grade</th>
                                                    <th>Phone</th>
                                                    <th>Address</th>
                                                    <th>Actions</th>
                                                </tr>
                                            </thead>

                                            <tbody>
                                                {filteredStudents.map(student => (
                                                    <tr key={student.student_id}>
                                                        <td>{student.student_id}</td>
                                                        <td>{student.full_name}</td>
                                                        <td>{student.email}</td>
                                                        <td>{student.age}</td>
                                                        <td>{student.grade_level}</td>
                                                        <td>{student.phone || '-'}</td>
                                                        <td>{student.address || '-'}</td>
                                                        <td>
                                                            <div className="action-buttons">
                                                                <button
                                                                    className="edit-button"
                                                                    onClick={() => {
                                                                        setShowForm(false);
                                                                        setEditingStudent(student);
                                                                    }}
                                                                >
                                                                    Edit
                                                                </button>

                                                                <button
                                                                    className="delete-button"
                                                                    onClick={() => handleDelete(student.student_id)}
                                                                >
                                                                    Delete
                                                                </button>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>

                                        {filteredStudents.length === 0 && (
                                            <p className="empty-message">
                                                No matching students found.
                                            </p>
                                        )}
                                    </div>
                                )}
                            </section>
                        </>
                    )}

                    {/* COURSE MANAGEMENT */}

                    {activeView === 'courses' && (
                        <>
                            {showCourseForm && (
                                <section className="form-section">
                                    <h2>
                                        {editingCourse ? 'Edit Course' : 'Create New Course'}
                                    </h2>

                                    <form
                                        className="student-form"
                                        onSubmit={handleCourseSubmit}
                                    >
                                        <label>Course Name</label>
                                        <input
                                            name="course_name"
                                            defaultValue={editingCourse?.course_name || ''}
                                            placeholder="Enter course name"
                                            required
                                        />

                                        <label>Course Code</label>
                                        <input
                                            name="course_code"
                                            defaultValue={editingCourse?.course_code || ''}
                                            placeholder="e.g. CS101"
                                            required
                                        />

                                        <label>Description</label>
                                        <textarea
                                            name="description"
                                            defaultValue={editingCourse?.description || ''}
                                            placeholder="Course description"
                                            rows="3"
                                        />

                                        <label>Capacity</label>
                                        <input
                                            type="number"
                                            name="capacity"
                                            min="1"
                                            defaultValue={editingCourse?.capacity ?? ''}
                                            required
                                        />

                                        <div className="form-buttons">
                                            <button
                                                type="submit"
                                                className="primary-button"
                                                disabled={savingCourse}
                                            >
                                                {savingCourse
                                                    ? 'Saving...'
                                                    : editingCourse
                                                        ? 'Save Changes'
                                                        : 'Create Course'}
                                            </button>

                                            <button
                                                type="button"
                                                className="secondary-button"
                                                disabled={savingCourse}
                                                onClick={() => {
                                                    setShowCourseForm(false);
                                                    setEditingCourse(null);
                                                }}
                                            >
                                                Cancel
                                            </button>
                                        </div>
                                    </form>
                                </section>
                            )}

                            <section className="table-section">
                                <div className="table-heading">
                                    <div>
                                        <h2>Course Management</h2>
                                        <p>Create and manage available courses.</p>
                                    </div>

                                    <button
                                        className="primary-button"
                                        onClick={() => {
                                            setEditingCourse(null);
                                            setShowCourseForm(true);
                                        }}
                                    >
                                        + Add Course
                                    </button>
                                </div>

                                {courseLoading ? (
                                    <p>Loading courses...</p>
                                ) : (
                                    <div className="table-container">
                                        <table>
                                            <thead>
                                                <tr>
                                                    <th>ID</th>
                                                    <th>Course Name</th>
                                                    <th>Code</th>
                                                    <th>Description</th>
                                                    <th>Capacity</th>
                                                    <th>Status</th>
                                                    <th>Actions</th>
                                                </tr>
                                            </thead>

                                            <tbody>
                                                {courses.map(course => {
                                                    const isActive =
                                                        Number(course.is_active) === 1 ||
                                                        course.is_active === true;

                                                    return (
                                                        <tr key={course.course_id}>
                                                            <td>{course.course_id}</td>
                                                            <td>{course.course_name}</td>
                                                            <td>{course.course_code}</td>
                                                            <td>{course.description || '-'}</td>
                                                            <td>{course.capacity}</td>
                                                            <td>
                                                                <span className={`enrollment-status ${isActive ? 'approved' : 'rejected'}`}>
                                                                    {isActive ? 'Active' : 'Inactive'}
                                                                </span>
                                                            </td>
                                                            <td>
                                                                <div className="action-buttons">
                                                                    <button
                                                                        className="edit-button"
                                                                        onClick={() => {
                                                                            setEditingCourse(course);
                                                                            setShowCourseForm(true);
                                                                        }}
                                                                    >
                                                                        Edit
                                                                    </button>

                                                                    <button
                                                                        className={isActive ? 'delete-button' : 'edit-button'}
                                                                        onClick={() => handleCourseStatus(course)}
                                                                    >
                                                                        {isActive ? 'Deactivate' : 'Activate'}
                                                                    </button>
                                                                </div>
                                                            </td>
                                                        </tr>
                                                    );
                                                })}
                                            </tbody>
                                        </table>

                                        {courses.length === 0 && (
                                            <p className="empty-message">
                                                No courses have been created yet.
                                            </p>
                                        )}
                                    </div>
                                )}
                            </section>
                        </>
                    )}

                    {/* ENROLLMENT REQUESTS */}

                    {activeView === 'enrollments' && (
                        <section className="table-section">
                            <div className="table-heading">
                                <div>
                                    <h2>Enrollment Requests</h2>
                                    <p>Review and manage student enrollment applications.</p>
                                </div>

                                <button
                                    className="secondary-button"
                                    onClick={fetchEnrollments}
                                >
                                    Refresh
                                </button>
                            </div>

                            <div className="enrollment-filters">
                                <button
                                    className={enrollmentFilter === 'all' ? 'filter-button active-filter' : 'filter-button'}
                                    onClick={() => setEnrollmentFilter('all')}
                                >
                                    All ({enrollments.length})
                                </button>

                                <button
                                    className={enrollmentFilter === 'pending' ? 'filter-button active-filter' : 'filter-button'}
                                    onClick={() => setEnrollmentFilter('pending')}
                                >
                                    Pending ({pendingCount})
                                </button>

                                <button
                                    className={enrollmentFilter === 'approved' ? 'filter-button active-filter' : 'filter-button'}
                                    onClick={() => setEnrollmentFilter('approved')}
                                >
                                    Approved ({approvedCount})
                                </button>

                                <button
                                    className={enrollmentFilter === 'rejected' ? 'filter-button active-filter' : 'filter-button'}
                                    onClick={() => setEnrollmentFilter('rejected')}
                                >
                                    Rejected ({rejectedCount})
                                </button>

                                <button
                                    className={enrollmentFilter === 'cancelled'
                                        ? 'filter-button active-filter'
                                        : 'filter-button'}
                                    onClick={() => setEnrollmentFilter('cancelled')}
                                >
                                    Cancelled ({cancelledCount})
                                </button>
                            </div>

                            {enrollmentLoading ? (
                                <p>Loading enrollment requests...</p>
                            ) : (
                                <div className="table-container">
                                    <table>
                                        <thead>
                                            <tr>
                                                <th>Request ID</th>
                                                <th>Student</th>
                                                <th>Student ID</th>
                                                <th>Email</th>
                                                <th>Grade</th>
                                                <th>Course</th>
                                                <th>Academic Year</th>
                                                <th>Date</th>
                                                <th>Status</th>
                                                <th>Actions</th>
                                            </tr>
                                        </thead>

                                        <tbody>
                                            {filteredEnrollments.map(item => (
                                                <tr key={item.enrollment_id}>
                                                    <td>{item.enrollment_id}</td>
                                                    <td>{item.full_name}</td>
                                                    <td>{item.student_id}</td>
                                                    <td>{item.email}</td>
                                                    <td>{item.grade_level}</td>
                                                    <td>{item.course_name}</td>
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
                                                        {item.status === 'pending' ? (
                                                            <div className="action-buttons">
                                                                <button
                                                                    className="approve-button"
                                                                    disabled={processingEnrollment === item.enrollment_id}
                                                                    onClick={() => handleEnrollmentDecision(item, 'approved')}
                                                                >
                                                                    {processingEnrollment === item.enrollment_id
                                                                        ? 'Processing...'
                                                                        : 'Approve'}
                                                                </button>

                                                                <button
                                                                    className="delete-button"
                                                                    disabled={processingEnrollment === item.enrollment_id}
                                                                    onClick={() => handleEnrollmentDecision(item, 'rejected')}
                                                                >
                                                                    Reject
                                                                </button>
                                                            </div>

                                                        ) : item.status === 'approved' ? (
                                                            <button
                                                                className="delete-button"
                                                                disabled={processingEnrollment === item.enrollment_id}
                                                                onClick={() => handleEnrollmentDecision(item, 'cancelled')}
                                                            >
                                                                {processingEnrollment === item.enrollment_id
                                                                    ? 'Removing...'
                                                                    : 'Remove Student'}
                                                            </button>

                                                        ) : item.status === 'cancelled' ? (
                                                            <button
                                                                className="approve-button"
                                                                disabled={processingEnrollment === item.enrollment_id}
                                                                onClick={() => handleEnrollmentDecision(item, 'approved')}
                                                            >
                                                                {processingEnrollment === item.enrollment_id
                                                                    ? 'Processing...'
                                                                    : 'Re-enroll Student'}
                                                            </button>

                                                        ) : (
                                                            <span className="muted-text">
                                                                Processed
                                                            </span>
                                                        )}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>

                                    {filteredEnrollments.length === 0 && (
                                        <p className="empty-message">
                                            No enrollment requests found for this filter.
                                        </p>
                                    )}
                                </div>
                            )}
                        </section>
                    )}

                </section>
            </main>
        </div>
    );
};

export default AdminDashboard;
