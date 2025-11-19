import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import axios from 'axios';
import io from 'socket.io-client';
import '../css/StudentClassroom.css';
import { FiDownload, FiTrash2, FiUpload, FiFilter } from 'react-icons/fi';
import { FaChalkboardTeacher, FaFileAlt, FaRegClock } from 'react-icons/fa';
import { MdAssignment, MdFeedback } from 'react-icons/md';

const socket = io('http://localhost:5000');

const StudentClassroom = () => {
  const { department, year } = useParams();
  const navigate = useNavigate();
  const [studentData, setStudentData] = useState(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [materials, setMaterials] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [message, setMessage] = useState('');
  const [submissionFile, setSubmissionFile] = useState(null);
  const [filter, setFilter] = useState('all');
  const [activeTab, setActiveTab] = useState('materials');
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
        const response = await axios.get('http://localhost:5000/api/student', {
          headers: { Authorization: `Bearer ${token}` },
        });
        setStudentData(response.data);
      } catch (error) {
        console.error('Error fetching student data:', error.response?.data || error.message);
        if (error.response?.status === 401 || error.response?.status === 403) {
          localStorage.removeItem('token');
          navigate('/login');
        }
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

    const fetchClassroomData = async () => {
      setIsLoading(true);
      try {
        const token = localStorage.getItem('token');
        const [materialsRes, assignmentsRes] = await Promise.all([
          axios.get(`http://localhost:5000/api/classroom/student?department=${department}&year=${year}`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
          axios.get(`http://localhost:5000/api/classroom/assignments/student?status=${filter}&department=${department}&year=${year}`, {
            headers: { Authorization: `Bearer ${token}` },
          })
        ]);
        
        setMaterials(materialsRes.data);
        setAssignments(assignmentsRes.data);
        setMessage('');
      } catch (error) {
        if (error.response?.status === 401 || error.response?.status === 403) {
          localStorage.removeItem('token');
          navigate('/login');
        }
        setMessage(error.response?.data?.message || 'Failed to fetch data');
      } finally {
        setIsLoading(false);
      }
    };

    fetchStudentData();
    fetchNotifications();
    fetchClassroomData();

    socket.on('newNotification', (data) => {
      if (data.department === department && data.year === year) {
        setUnreadCount((prev) => prev + 1);
      }
    });

    return () => {
      socket.off('newNotification');
    };
  }, [navigate, filter, department, year]);

  const handleLogout = () => {
    localStorage.removeItem('token');
    navigate('/login');
  };

  const handleSubmissionFileChange = (e, assignmentId) => {
    setSubmissionFile({ file: e.target.files[0], assignmentId });
  };

  const handleSubmitAssignment = async () => {
    if (!submissionFile?.file) {
      setMessage('Please select a file to submit');
      return;
    }

    const data = new FormData();
    data.append('file', submissionFile.file);

    try {
      const token = localStorage.getItem('token');
      const response = await axios.post(
        `http://localhost:5000/api/classroom/assignment/submit/${submissionFile.assignmentId}`, 
        data, 
        {
          headers: { 
            Authorization: `Bearer ${token}`, 
            'Content-Type': 'multipart/form-data' 
          },
        }
      );
      
      setMessage(response.data.message);
      setSubmissionFile(null);
      document.getElementById(`submission-file-input-${submissionFile.assignmentId}`).value = '';
      
      // Refresh assignments
      const updatedAssignments = await axios.get(
        `http://localhost:5000/api/classroom/assignments/student?status=${filter}&department=${department}&year=${year}`, 
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      setAssignments(updatedAssignments.data);
    } catch (error) {
      setMessage(error.response?.data?.message || 'Submission failed');
    }
  };

  const handleDeleteSubmission = async (assignmentId, submissionId) => {
    if (!window.confirm('Are you sure you want to delete this submission?')) return;
    
    try {
      const token = localStorage.getItem('token');
      const response = await axios.delete(
        `http://localhost:5000/api/classroom/assignment/submission/${assignmentId}/${submissionId}`, 
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      
      setMessage(response.data.message);
      // Refresh assignments
      const updatedAssignments = await axios.get(
        `http://localhost:5000/api/classroom/assignments/student?status=${filter}&department=${department}&year=${year}`, 
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      setAssignments(updatedAssignments.data);
    } catch (error) {
      setMessage(error.response?.data?.message || 'Failed to delete submission');
    }
  };

  const formatDate = (dateString) => {
    const options = { 
      year: 'numeric', 
      month: 'short', 
      day: 'numeric', 
      hour: '2-digit', 
      minute: '2-digit' 
    };
    return new Date(dateString).toLocaleDateString(undefined, options);
  };

  const getFileIcon = (fileType) => {
    switch(fileType?.toLowerCase()) {
      case 'pdf':
        return <span className="file-icon pdf">PDF</span>;
      case 'doc':
      case 'docx':
        return <span className="file-icon doc">DOC</span>;
      case 'ppt':
      case 'pptx':
        return <span className="file-icon ppt">PPT</span>;
      default:
        return <span className="file-icon unknown">FILE</span>;
    }
  };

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
              <li><Link to={`/student-dashboard/${department}/${year}`} className="nav-link">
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
              <li><Link to={`/student/classroom/${department}/${year}`} className="nav-link active">
                <i className="fas fa-chalkboard-teacher nav-icon"></i>
                <span className="nav-text">Classroom</span>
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
              <FaChalkboardTeacher /> Classroom Resources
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

        {message && (
          <div className={`message ${message.includes('successfully') ? 'success' : 'error'}`}>
            {message}
            <button onClick={() => setMessage('')}>×</button>
          </div>
        )}

        <div className="tabs">
          <button 
            className={`tab-button ${activeTab === 'materials' ? 'active' : ''}`}
            onClick={() => setActiveTab('materials')}
          >
            <FaFileAlt /> Study Materials
          </button>
          <button 
            className={`tab-button ${activeTab === 'assignments' ? 'active' : ''}`}
            onClick={() => setActiveTab('assignments')}
          >
            <MdAssignment /> Assignments
          </button>
        </div>

        {isLoading ? (
          <div className="loading-spinner">
            <div className="spinner"></div>
            <p>Loading classroom data...</p>
          </div>
        ) : (
          <>
            {activeTab === 'materials' && (
              <div className="materials-section">
                <h3 className="section-title">
                  <FaFileAlt /> Available Study Materials
                </h3>
                
                {materials.length === 0 ? (
                  <div className="empty-state">
                    <p>No materials available for this class yet.</p>
                  </div>
                ) : (
                  <div className="materials-grid">
                    {materials.map((material) => (
                      <div key={material._id} className="material-card">
                        <div className="material-header">
                          {getFileIcon(material.fileType)}
                          <h4>{material.title}</h4>
                        </div>
                        <div className="material-meta">
                          <p className="uploader">
                            <FaChalkboardTeacher /> {material.uploadedBy?.name || 'Unknown'}
                          </p>
                          <p className="date">
                            <FaRegClock /> {formatDate(material.uploadedAt)}
                          </p>
                        </div>
                        <div className="material-actions">
                          <a 
                            href={`http://localhost:5000/${material.filePath}`} 
                            download
                            className="download-button"
                          >
                            <FiDownload /> Download
                          </a>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'assignments' && (
              <div className="assignments-section">
                <div className="section-header">
                  <h3 className="section-title">
                    <MdAssignment /> Assignments
                  </h3>
                  <div className="filter-control">
                    <FiFilter className="filter-icon" />
                    <select 
                      onChange={(e) => setFilter(e.target.value)} 
                      value={filter}
                      className="filter-select"
                    >
                      <option value="all">All Assignments</option>
                      <option value="open">Open Assignments</option>
                      <option value="closed">Closed Assignments</option>
                    </select>
                  </div>
                </div>

                {assignments.length === 0 ? (
                  <div className="empty-state">
                    <p>No assignments available for this filter.</p>
                  </div>
                ) : (
                  <div className="assignments-list">
                    {assignments.map((assignment) => {
                      const userSubmission = assignment.submissions?.find((s) => s.student?._id === studentData?._id);
                      const isPastDue = new Date(assignment.dueDate) < new Date();
                      
                      return (
                        <div key={assignment._id} className={`assignment-card ${isPastDue ? 'past-due' : ''}`}>
                          <div className="assignment-header">
                            <h4>{assignment.title}</h4>
                            <span className={`status-badge ${isPastDue ? 'closed' : 'open'}`}>
                              {isPastDue ? 'Closed' : 'Open'}
                            </span>
                          </div>
                          
                          <div className="assignment-details">
                            <p className="description">{assignment.description || 'No description provided'}</p>
                            
                            <div className="assignment-meta">
                              <div className="meta-item">
                                <strong>Due Date:</strong> {formatDate(assignment.dueDate)}
                              </div>
                              <div className="meta-item">
                                <strong>Max Marks:</strong> {assignment.maxMarks}
                              </div>
                              <div className="meta-item">
                                <strong>Uploaded by:</strong> {assignment.uploadedBy?.name || 'Unknown'}
                              </div>
                            </div>
                            
                            {assignment.filePath && (
                              <a 
                                href={`http://localhost:5000/${assignment.filePath}`} 
                                download
                                className="download-assignment"
                              >
                                <FiDownload /> Download Assignment File ({assignment.fileType?.toUpperCase()})
                              </a>
                            )}
                          </div>

                          {userSubmission ? (
                            <div className="submission-section">
                              <h5 className="submission-title">
                                <MdFeedback /> Your Submission
                              </h5>
                              <div className="submission-details">
                                <p>
                                  <strong>File:</strong> {userSubmission.filePath.split('/').pop()}
                                </p>
                                <p>
                                  <strong>Submitted On:</strong> {formatDate(userSubmission.submittedAt)}
                                </p>
                                {userSubmission.marks !== undefined && (
                                  <p className="marks">
                                    <strong>Marks:</strong> 
                                    <span className="marks-value">
                                      {userSubmission.marks}/{assignment.maxMarks}
                                    </span>
                                  </p>
                                )}
                                {userSubmission.feedback && (
                                  <p className="feedback">
                                    <strong>Feedback:</strong> {userSubmission.feedback}
                                  </p>
                                )}
                              </div>
                              <div className="submission-actions">
                                <a 
                                  href={`http://localhost:5000/${userSubmission.filePath}`} 
                                  download
                                  className="action-button"
                                >
                                  <FiDownload /> Download Submission
                                </a>
                                {!isPastDue && (
                                  <button
                                    className="action-button danger"
                                    onClick={() => handleDeleteSubmission(assignment._id, userSubmission._id)}
                                  >
                                    <FiTrash2 /> Delete Submission
                                  </button>
                                )}
                              </div>
                            </div>
                          ) : !isPastDue ? (
                            <div className="submission-form">
                              <h5 className="submission-title">
                                <FiUpload /> Submit Assignment
                              </h5>
                              <div className="file-upload">
                                <input
                                  type="file"
                                  id={`submission-file-input-${assignment._id}`}
                                  onChange={(e) => handleSubmissionFileChange(e, assignment._id)}
                                  accept=".pdf,.ppt,.doc,.docx,.pptx"
                                  className="file-input"
                                />
                                <label 
                                  htmlFor={`submission-file-input-${assignment._id}`} 
                                  className="file-label"
                                >
                                  {submissionFile?.assignmentId === assignment._id ? 
                                    submissionFile.file.name : 'Choose file...'}
                                </label>
                                <button 
                                  onClick={handleSubmitAssignment}
                                  disabled={!submissionFile || submissionFile.assignmentId !== assignment._id}
                                  className="submit-button"
                                >
                                  Submit
                                </button>
                              </div>
                              <p className="file-hint">Accepted formats: PDF, DOC, PPT (Max 10MB)</p>
                            </div>
                          ) : (
                            <div className="submission-closed">
                              <FaRegClock /> Submission period has ended
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </>
        )}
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

export default StudentClassroom;