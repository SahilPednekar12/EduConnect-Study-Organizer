// StudentDashboard.js
import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import axios from 'axios';
import io from 'socket.io-client';
import '../css/StudentDashboard.css';

const socket = io('http://localhost:5000');

const StudentDashboard = () => {
  const { department, year } = useParams();
  const navigate = useNavigate();
  const [studentData, setStudentData] = useState(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchStudentData = async () => {
      try {
        const token = localStorage.getItem('token');
        if (!token) {
          console.error('No token found in localStorage');
          navigate('/login');
          return;
        }
        console.log('Fetching student profile with token:', token.slice(0, 20) + '...');
        const response = await axios.get('http://localhost:5000/api/student', {
          headers: { Authorization: `Bearer ${token}` },
        });
        console.log('Profile data received:', response.data);
        setStudentData(response.data);
        setIsLoading(false);
      } catch (error) {
        console.error('Error fetching student data:', error.response?.data || error.message);
        if (error.response?.status === 401 || error.response?.status === 403) {
          localStorage.removeItem('token');
          navigate('/login');
        }
        setIsLoading(false);
      }
    };

    const fetchNotifications = async () => {
      try {
        const token = localStorage.getItem('token');
        const response = await axios.get('http://localhost:5000/api/notification', {
          headers: { Authorization: `Bearer ${token}` },
          params: { department, year },
        });
        const unread = response.data.filter((notif) => !notif.isRead).length;
        setUnreadCount(unread);
      } catch (error) {
        console.error('Failed to fetch notifications:', error);
      }
    };

    fetchStudentData();
    fetchNotifications();

    socket.on('newNotification', (data) => {
      if (data.department === department && data.year === year) {
        setUnreadCount((prev) => prev + 1);
      }
    });

    return () => {
      socket.off('newNotification');
    };
  }, [navigate, department, year]);

  const handleLogout = () => {
    localStorage.removeItem('token');
    navigate('/login');
  };

  if (isLoading) {
    return (
      <div className="loading-screen">
        <div className="loading-spinner">
          <div className="spinner"></div>
          <p>Loading your dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="student-dashboard">
      <header className="dashboard-header">
        <div className="header-container">
          <div className="brand">
            <i className="fas fa-graduation-cap brand-icon"></i>
            <h1>EduConnect</h1>
          </div>
          
          <nav className="main-nav">
            <ul>
              <li><Link to={`/student-dashboard/${department}/${year}`} className="nav-link active">
                <i className="fas fa-home nav-icon"></i>
                <span className="nav-text">Dashboard</span>
              </Link></li>
              <li>
                <Link to={`/notifications/${department}/${year}`} className="nav-link notification-link">
                  <i className="fas fa-bell"></i>
                  {unreadCount > 0 && <span className="notification-badge">{unreadCount}</span>}
                  <span className="nav-text">Notifications</span>
                </Link>
              </li>
              <li><Link to="/about" className="nav-link">
                <i className="fas fa-info-circle nav-icon"></i>
                <span className="nav-text">About</span>
              </Link></li>
              <li><Link to="/contact" className="nav-link">
                <i className="fas fa-envelope nav-icon"></i>
                <span className="nav-text">Contact</span>
              </Link></li>
            </ul>
          </nav>
          
          <div className="user-menu">
            <div className="user-profile" onClick={() => setDropdownOpen(!dropdownOpen)}>
              <div className="avatar">
                {studentData?.profilePic ? (
                  <img src={studentData.profilePic} alt="Profile" />
                ) : (
                  <i className="fas fa-user-graduate"></i>
                )}
              </div>
              <span className="username">{studentData?.name || 'Student'}</span>
              <i className={`fas fa-chevron-${dropdownOpen ? 'up' : 'down'}`}></i>
              
              {dropdownOpen && (
                <div className="dropdown-menu">
                  <Link to={`/profile/${department}/${year}`} className="dropdown-item">
                    <i className="fas fa-user-circle"></i> Profile
                  </Link>
                  <Link to="/settings" className="dropdown-item">
                    <i className="fas fa-cog"></i> Settings
                  </Link>
                  <div className="dropdown-item" onClick={handleLogout}>
                    <i className="fas fa-sign-out-alt"></i> Logout
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      <main className="dashboard-main">
        <div className="welcome-section">
          <div className="welcome-content">
            <h2>
              <i className="fas fa-hand-wave"></i> Welcome back, {studentData?.name || 'Student'}!
            </h2>
            <p className="department-info">
              <span className="info-badge">
                <i className="fas fa-building"></i> {department}
              </span>
              <span className="info-badge">
                <i className="fas fa-calendar-alt"></i> Year {year}
              </span>
              {studentData?.rollNumber && (
                <span className="info-badge">
                  <i className="fas fa-id-card"></i> {studentData.rollNumber}
                </span>
              )}
            </p>
          </div>
        </div>

        <div className="features-grid">
          <Link to={`/student/task-planner/${department}/${year}`} className="feature-card">
            <div className="card-icon">
              <i className="fas fa-tasks"></i>
            </div>
            <h3>Task Planner</h3>
            <p>Organize and track your academic tasks</p>
            <div className="card-arrow">
              <i className="fas fa-arrow-right"></i>
            </div>
            <div className="card-corner">
              <i className="fas fa-check-circle"></i>
            </div>
          </Link>

          <Link to={`/student/classroom/${department}/${year}`} className="feature-card">
            <div className="card-icon">
              <i className="fas fa-chalkboard-teacher"></i>
            </div>
            <h3>Classroom</h3>
            <p>Access course materials and resources</p>
            <div className="card-arrow">
              <i className="fas fa-arrow-right"></i>
            </div>
            <div className="card-corner">
              <i className="fas fa-book-open"></i>
            </div>
          </Link>

          <Link to={`/student/quiz/${department}/${year}`} className="feature-card">
            <div className="card-icon">
              <i className="fas fa-question-circle"></i>
            </div>
            <h3>Quizzes</h3>
            <p>Test your knowledge with interactive quizzes</p>
            <div className="card-arrow">
              <i className="fas fa-arrow-right"></i>
            </div>
            <div className="card-corner">
              <i className="fas fa-puzzle-piece"></i>
            </div>
          </Link>

          <Link to={`/student/doubt/${department}/${year}`} className="feature-card">
            <div className="card-icon">
              <i className="fas fa-comments"></i>
            </div>
            <h3>Doubt Solving</h3>
            <p>Get answers to your academic questions</p>
            <div className="card-arrow">
              <i className="fas fa-arrow-right"></i>
            </div>
            <div className="card-corner">
              <i className="fas fa-lightbulb"></i>
            </div>
          </Link>

          <Link to={`/student/notes/${department}/${year}`} className="feature-card">
            <div className="card-icon">
              <i className="fas fa-sticky-note"></i>
            </div>
            <h3>Notes</h3>
            <p>Share and collaborate on study notes</p>
            <div className="card-arrow">
              <i className="fas fa-arrow-right"></i>
            </div>
            <div className="card-corner">
              <i className="fas fa-pen-fancy"></i>
            </div>
          </Link>

          <div className="feature-card coming-soon">
            <div className="card-icon">
              <i className="fas fa-plus"></i>
            </div>
            <h3>More Features</h3>
            <p>Exciting new tools coming soon!</p>
            <div className="card-corner">
              <i className="fas fa-clock"></i>
            </div>
          </div>
        </div>
      </main>

      <footer className="dashboard-footer">
        <p>
          <i className="fas fa-copyright"></i> {new Date().getFullYear()} EduConnect. All rights reserved.
        </p>
        <div className="footer-links">
          <Link to="/privacy"><i className="fas fa-shield-alt"></i> Privacy Policy</Link>
          <Link to="/terms"><i className="fas fa-file-contract"></i> Terms of Service</Link>
          <Link to="/help"><i className="fas fa-question-circle"></i> Help Center</Link>
        </div>
      </footer>
    </div>
  );
};

export default StudentDashboard;