import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import axios from 'axios';
import '../css/TeacherDashboard.css';

const TeacherDashboard = () => {
  const { department, year } = useParams();
  const navigate = useNavigate();
  const [teacherData, setTeacherData] = useState(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);

  useEffect(() => {
    const fetchTeacherData = async () => {
      try {
        const token = localStorage.getItem('token');
        if (!token) {
          console.error('No token found in localStorage');
          navigate('/login');
          return;
        }
        console.log('Fetching teacher profile with token:', token.slice(0, 20) + '...');
        const response = await axios.get('http://localhost:5000/api/teacher/dashboard', {
          headers: { Authorization: `Bearer ${token}` },
        });
        console.log('Teacher data received:', response.data);
        setTeacherData(response.data);
      } catch (error) {
        console.error('Error fetching teacher data:', error.response?.data || error.message);
        if (error.response?.status === 401 || error.response?.status === 403) {
          localStorage.removeItem('token');
          navigate('/login');
        }
      }
    };
    fetchTeacherData();
    setNotifications(['No new notifications']);
  }, [navigate]);

  const handleLogout = () => {
    localStorage.removeItem('token');
    navigate('/login');
  };

  return (
    <div className="teacher-dashboard">
      <header className="dashboard-header">
        <div className="header-container">
          <div className="brand">
            <i className="fas fa-chalkboard-teacher brand-icon"></i>
            <h1>EduConnect</h1>
          </div>
          
          <nav className="main-nav">
            <ul>
              <li><Link to={`/teacher-dashboard/${department}/${year}`} className="nav-link">
                              <i className="fas fa-home nav-icon"></i>
                              <span className="nav-text">Dashboard</span>
                            </Link></li>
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
            <div className="notification-bell">
              <i className="fas fa-bell"></i>
              {notifications.length > 0 && <span className="notification-badge">{notifications.length}</span>}
            </div>
            <div className="user-profile" onClick={() => setDropdownOpen(!dropdownOpen)}>
              <div className="avatar">
                <i className="fas fa-user"></i>
              </div>
              <span className="username">{teacherData?.name || 'Teacher'}</span>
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
            <h2>Welcome back, {teacherData?.name || 'Teacher'}!</h2>
            <p className="department-info">
              <span className="info-badge">{department}</span>
              <span className="info-badge">Year {year}</span>
            </p>
          </div>
        </div>

        <div className="features-grid">
          <Link to={`/teacher/classroom/${department}/${year}`} className="feature-card">
            <div className="card-icon">
              <i className="fas fa-chalkboard"></i>
            </div>
            <h3>Classroom</h3>
            <p>Manage study materials and resources</p>
            <div className="card-arrow">
              <i className="fas fa-arrow-right"></i>
            </div>
          </Link>

          <Link to={`/teacher/quiz/${department}/${year}`} className="feature-card">
            <div className="card-icon">
              <i className="fas fa-question-circle"></i>
            </div>
            <h3>Quizzes</h3>
            <p>Create and manage assessments</p>
            <div className="card-arrow">
              <i className="fas fa-arrow-right"></i>
            </div>
          </Link>

          <Link to={`/teacher/doubt/${department}/${year}`} className="feature-card">
            <div className="card-icon">
              <i className="fas fa-comments"></i>
            </div>
            <h3>Doubt Solving</h3>
            <p>Answer student questions</p>
            <div className="card-arrow">
              <i className="fas fa-arrow-right"></i>
            </div>
          </Link>

          <Link to={`/teacher/progress/${department}/${year}`} className="feature-card">
            <div className="card-icon">
              <i className="fas fa-chart-line"></i>
            </div>
            <h3>Progress Tracking</h3>
            <p>Monitor student performance</p>
            <div className="card-arrow">
              <i className="fas fa-arrow-right"></i>
            </div>
          </Link>

          <div className="feature-card coming-soon">
            <div className="card-icon">
              <i className="fas fa-plus"></i>
            </div>
            <h3>More Features</h3>
            <p>Exciting new tools coming soon!</p>
          </div>
        </div>
      </main>

      <footer className="dashboard-footer">
        <p>© {new Date().getFullYear()} EduConnect. All rights reserved.</p>
        <div className="footer-links">
          <Link to="/privacy">Privacy Policy</Link>
          <Link to="/terms">Terms of Service</Link>
          <Link to="/help">Help Center</Link>
        </div>
      </footer>
    </div>
  );
};

export default TeacherDashboard;

