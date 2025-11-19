import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import axios from 'axios';
import io from 'socket.io-client';
import '../css/TeacherClassroom.css';
import { FiDownload, FiTrash2, FiEdit, FiUpload, FiFilter, FiClock, FiFileText, FiChevronDown, FiChevronUp } from 'react-icons/fi';
import { FaRegCalendarAlt, FaGraduationCap } from 'react-icons/fa';
import { MdAssignment, MdFeedback, MdGrade } from 'react-icons/md';

const socket = io('http://localhost:5000');

const TeacherClassroom = () => {
  const { department, year } = useParams();
  const navigate = useNavigate();
  const [teacherData, setTeacherData] = useState(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [materials, setMaterials] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [formData, setFormData] = useState({ title: '', file: null });
  const [assignmentForm, setAssignmentForm] = useState({ 
    title: '', 
    description: '', 
    dueDate: '', 
    maxMarks: '', 
    file: null 
  });
  const [uploadProgress, setUploadProgress] = useState(0);
  const [message, setMessage] = useState('');
  const [editId, setEditId] = useState(null);
  const [filter, setFilter] = useState('all');
  const [activeTab, setActiveTab] = useState('materials');
  const [isLoading, setIsLoading] = useState(true);
  const [expandedAssignments, setExpandedAssignments] = useState([]);

  useEffect(() => {
    const fetchTeacherData = async () => {
      try {
        const token = localStorage.getItem('token');
        if (!token) {
          console.error('No token found in localStorage');
          navigate('/login');
          return;
        }
        const response = await axios.get('http://localhost:5000/api/teacher', {
          headers: { Authorization: `Bearer ${token}` },
        });
        setTeacherData(response.data);
      } catch (error) {
        console.error('Error fetching teacher data:', error.response?.data || error.message);
        if (error.response?.status === 401 || error.response?.status === 403) {
          localStorage.removeItem('token');
          navigate('/login');
        }
      }
    };

    const fetchClassroomData = async () => {
      setIsLoading(true);
      try {
        const token = localStorage.getItem('token');
        const [materialsRes, assignmentsRes] = await Promise.all([
          axios.get(`http://localhost:5000/api/classroom?department=${department}&year=${year}`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
          axios.get(`http://localhost:5000/api/classroom/assignments?status=${filter}&department=${department}&year=${year}`, {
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

    fetchTeacherData();
    fetchClassroomData();

    socket.on('newMaterial', ({ materialId }) => {
      fetchClassroomData();
    });

    socket.on('newAssignment', ({ assignmentId }) => {
      fetchClassroomData();
    });

    return () => {
      socket.off('newMaterial');
      socket.off('newAssignment');
    };
  }, [navigate, filter, department, year]);

  const toggleAssignmentExpand = (assignmentId) => {
    if (expandedAssignments.includes(assignmentId)) {
      setExpandedAssignments(expandedAssignments.filter(id => id !== assignmentId));
    } else {
      setExpandedAssignments([...expandedAssignments, assignmentId]);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    navigate('/login');
  };

  const handleInputChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleFileChange = (e) => {
    setFormData({ ...formData, file: e.target.files[0] });
  };

  const handleAssignmentInputChange = (e) => {
    setAssignmentForm({ ...assignmentForm, [e.target.name]: e.target.value });
  };

  const handleAssignmentFileChange = (e) => {
    setAssignmentForm({ ...assignmentForm, file: e.target.files[0] });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.file) {
      setMessage('Please select a file to upload');
      return;
    }

    const data = new FormData();
    data.append('title', formData.title);
    data.append('file', formData.file);
    data.append('department', department);
    data.append('year', year);

    try {
      const token = localStorage.getItem('token');
      const response = await axios.post('http://localhost:5000/api/classroom/upload', data, {
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (progressEvent) => {
          const percentCompleted = Math.round((progressEvent.loaded * 100) / progressEvent.total);
          setUploadProgress(percentCompleted);
        },
      });
      
      setMessage('Material uploaded successfully');
      setMaterials([response.data, ...materials]);
      setFormData({ title: '', file: null });
      setUploadProgress(0);
      document.getElementById('file-input').value = '';
    } catch (error) {
      setMessage(error.response?.data?.message || 'Upload failed');
    }
  };

  const handleAssignmentSubmit = async (e) => {
    e.preventDefault();
    if (!assignmentForm.dueDate || !assignmentForm.maxMarks) {
      setMessage('Please fill all required fields');
      return;
    }

    const data = new FormData();
    data.append('title', assignmentForm.title);
    data.append('description', assignmentForm.description);
    data.append('dueDate', assignmentForm.dueDate);
    data.append('maxMarks', assignmentForm.maxMarks);
    if (assignmentForm.file) data.append('file', assignmentForm.file);
    data.append('department', department);
    data.append('year', year);

    try {
      const token = localStorage.getItem('token');
      const response = await axios.post('http://localhost:5000/api/classroom/assignment', data, {
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (progressEvent) => {
          const percentCompleted = Math.round((progressEvent.loaded * 100) / progressEvent.total);
          setUploadProgress(percentCompleted);
        },
      });
      
      setMessage('Assignment created successfully');
      setAssignments([response.data, ...assignments]);
      setAssignmentForm({ title: '', description: '', dueDate: '', maxMarks: '', file: null });
      setUploadProgress(0);
      document.getElementById('assignment-file-input').value = '';
    } catch (error) {
      setMessage(error.response?.data?.message || 'Assignment creation failed');
    }
  };

  const handleEdit = async (id, title) => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.put(
        `http://localhost:5000/api/classroom/${id}`,
        { title },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      
      setMessage(response.data.message);
      setMaterials(materials.map((m) => (m._id === id ? { ...m, title } : m)));
      setEditId(null);
    } catch (error) {
      setMessage(error.response?.data?.message || 'Update failed');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this material?')) return;
    
    try {
      const token = localStorage.getItem('token');
      const response = await axios.delete(`http://localhost:5000/api/classroom/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      
      setMessage(response.data.message);
      setMaterials(materials.filter((m) => m._id !== id));
    } catch (error) {
      setMessage(error.response?.data?.message || 'Delete failed');
    }
  };

  const handleAssignmentDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this assignment and all its submissions?')) return;
    
    try {
      const token = localStorage.getItem('token');
      const response = await axios.delete(`http://localhost:5000/api/classroom/assignment/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      
      setMessage(response.data.message);
      setAssignments(assignments.filter((a) => a._id !== id));
      setExpandedAssignments(expandedAssignments.filter(expandedId => expandedId !== id));
    } catch (error) {
      setMessage(error.response?.data?.message || 'Delete failed');
    }
  };

  const handleGradeSubmission = async (assignmentId, submissionId, marks, feedback) => {
    if (!marks || isNaN(marks)) {
      setMessage('Please enter valid marks');
      return;
    }

    try {
      const token = localStorage.getItem('token');
      const response = await axios.put(
        `http://localhost:5000/api/classroom/assignment/grade/${assignmentId}/${submissionId}`,
        { marks: parseInt(marks), feedback },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      
      setMessage(response.data.message);
      setAssignments(assignments.map((a) =>
        a._id === assignmentId
          ? {
              ...a,
              submissions: a.submissions.map((s) =>
                s._id === submissionId ? { ...s, marks: parseInt(marks), feedback } : s
              ),
            }
          : a
      ));
    } catch (error) {
      setMessage(error.response?.data?.message || 'Grading failed');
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
              <li><Link to={`/teacher-dashboard/${department}/${year}`} className="nav-link">
                <i className="fas fa-home nav-icon"></i>
                <span className="nav-text">Dashboard</span>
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
              <li><Link to={`/teacher/classroom/${department}/${year}`} className="nav-link active">
                <i className="fas fa-chalkboard-teacher nav-icon"></i>
                <span className="nav-text">Classroom</span>
              </Link></li>
            </ul>
          </nav>
          
          <div className="user-menu">
            <div className="user-profile" onClick={() => setDropdownOpen(!dropdownOpen)}>
              <div className="avatar">
                {teacherData?.profilePic ? (
                  <img src={teacherData.profilePic} alt="Profile" />
                ) : (
                  <i className="fas fa-user-tie"></i>
                )}
              </div>
              <span className="username">{teacherData?.name || 'Professor'}</span>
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
              <i className="fas fa-chalkboard-teacher"></i> Classroom Management
            </h2>
            <p className="department-info">
              <span className="info-badge">
                <i className="fas fa-building"></i> {department}
              </span>
              <span className="info-badge">
                <i className="fas fa-calendar-alt"></i> Year {year}
              </span>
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
            <FiFileText /> Study Materials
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
              <>
                <div className="upload-section">
                  <h3 className="section-title">
                    <FiUpload /> Upload New Study Material
                  </h3>
                  <form onSubmit={handleSubmit} className="upload-form">
                    <div className="form-group">
                      <label>Title</label>
                      <input
                        type="text"
                        name="title"
                        value={formData.title}
                        onChange={handleInputChange}
                        placeholder="Enter material title"
                        required
                      />
                    </div>
                    <div className="form-group file-upload">
                      <label>File (PDF, PPT, DOC)</label>
                      <input 
                        type="file" 
                        id="file-input" 
                        onChange={handleFileChange} 
                        accept=".pdf,.ppt,.doc,.docx,.pptx" 
                        required 
                      />
                      <label htmlFor="file-input" className="file-label">
                        {formData.file ? formData.file.name : 'Choose file...'}
                      </label>
                    </div>
                    <button type="submit" className="submit-button">
                      <FiUpload /> Upload Material
                    </button>
                    {uploadProgress > 0 && (
                      <div className="progress-bar">
                        <div style={{ width: `${uploadProgress}%` }}>
                          {uploadProgress}%
                        </div>
                      </div>
                    )}
                  </form>
                </div>

                <div className="materials-section">
                  <h3 className="section-title">
                    <FiFileText /> Uploaded Study Materials
                  </h3>
                  
                  {materials.length === 0 ? (
                    <div className="empty-state">
                      <p>No materials uploaded yet for this class.</p>
                    </div>
                  ) : (
                    <div className="materials-grid">
                      {materials.map((material) => (
                        <div key={material._id} className="material-card">
                          <div className="material-header">
                            {getFileIcon(material.fileType)}
                            {editId === material._id ? (
                              <div className="edit-form">
                                <input
                                  type="text"
                                  value={material.title}
                                  onChange={(e) => setMaterials(
                                    materials.map((m) => 
                                      m._id === material._id ? { ...m, title: e.target.value } : m
                                    )
                                  )}
                                  autoFocus
                                />
                                <div className="edit-actions">
                                  <button 
                                    onClick={() => handleEdit(material._id, material.title)}
                                    className="save-button"
                                  >
                                    Save
                                  </button>
                                  <button 
                                    onClick={() => setEditId(null)}
                                    className="cancel-button"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <>
                                <h4>{material.title}</h4>
                                <div className="material-actions">
                                  <button 
                                    onClick={() => setEditId(material._id)}
                                    className="edit-button"
                                  >
                                    <FiEdit /> Edit
                                  </button>
                                  <button 
                                    onClick={() => handleDelete(material._id)}
                                    className="delete-button"
                                  >
                                    <FiTrash2 /> Delete
                                  </button>
                                </div>
                              </>
                            )}
                          </div>
                          <div className="material-meta">
                            <p className="date">
                              <FiClock /> {formatDate(material.uploadedAt)}
                            </p>
                          </div>
                          <a 
                            href={`http://localhost:5000/${material.filePath}`} 
                            download
                            className="download-button"
                          >
                            <FiDownload /> Download
                          </a>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}

            {activeTab === 'assignments' && (
              <>
                <div className="upload-section">
                  <h3 className="section-title">
                    <FiUpload /> Create New Assignment
                  </h3>
                  <form onSubmit={handleAssignmentSubmit} className="upload-form">
                    <div className="form-row">
                      <div className="form-group">
                        <label>Title</label>
                        <input
                          type="text"
                          name="title"
                          value={assignmentForm.title}
                          onChange={handleAssignmentInputChange}
                          placeholder="Assignment title"
                          required
                        />
                      </div>
                      <div className="form-group">
                        <label>Max Marks</label>
                        <input
                          type="number"
                          name="maxMarks"
                          value={assignmentForm.maxMarks}
                          onChange={handleAssignmentInputChange}
                          placeholder="100"
                          min="1"
                          required
                        />
                      </div>
                    </div>
                    <div className="form-group">
                      <label>Description</label>
                      <textarea
                        name="description"
                        value={assignmentForm.description}
                        onChange={handleAssignmentInputChange}
                        placeholder="Assignment description and instructions"
                        rows="3"
                        required
                      />
                    </div>
                    <div className="form-row">
                      <div className="form-group">
                        <label>Due Date</label>
                        <input
                          type="datetime-local"
                          name="dueDate"
                          value={assignmentForm.dueDate}
                          onChange={handleAssignmentInputChange}
                          required
                        />
                      </div>
                      <div className="form-group file-upload">
                        <label>Assignment File (Optional)</label>
                        <input 
                          type="file" 
                          id="assignment-file-input" 
                          onChange={handleAssignmentFileChange} 
                          accept=".pdf,.ppt,.doc,.docx,.pptx" 
                        />
                        <label htmlFor="assignment-file-input" className="file-label">
                          {assignmentForm.file ? assignmentForm.file.name : 'Choose file...'}
                        </label>
                      </div>
                    </div>
                    <button type="submit" className="submit-button">
                      <FiUpload /> Create Assignment
                    </button>
                    {uploadProgress > 0 && (
                      <div className="progress-bar">
                        <div style={{ width: `${uploadProgress}%` }}>
                          {uploadProgress}%
                        </div>
                      </div>
                    )}
                  </form>
                </div>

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
                      <p>No assignments found for this filter.</p>
                    </div>
                  ) : (
                    <div className="assignments-list">
                      {assignments.map((assignment) => {
                        const isPastDue = new Date(assignment.dueDate) < new Date();
                        const isExpanded = expandedAssignments.includes(assignment._id);
                        
                        return (
                          <div key={assignment._id} className={`assignment-card ${isPastDue ? 'past-due' : ''}`}>
                            <div className="assignment-header">
                              <div className="assignment-title-container">
                                <h4>{assignment.title}</h4>
                                <div className="assignment-status-container">
                                  <span className={`status-badge ${isPastDue ? 'closed' : 'open'}`}>
                                    {isPastDue ? 'Closed' : 'Open'}
                                  </span>
                                  <button 
                                    onClick={() => toggleAssignmentExpand(assignment._id)}
                                    className="expand-button"
                                  >
                                    {isExpanded ? <FiChevronUp /> : <FiChevronDown />}
                                    <span>{assignment.submissions.length} Submissions</span>
                                  </button>
                                </div>
                              </div>
                            </div>
                            
                            <div className="assignment-details">
                              <p className="description">{assignment.description}</p>
                              
                              <div className="assignment-meta">
                                <div className="meta-item">
                                  <FaRegCalendarAlt /> 
                                  <strong>Due:</strong> {formatDate(assignment.dueDate)}
                                </div>
                                <div className="meta-item">
                                  <MdGrade /> 
                                  <strong>Max Marks:</strong> {assignment.maxMarks}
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

                            <div className="assignment-actions">
                              <button 
                                onClick={() => handleAssignmentDelete(assignment._id)}
                                className="delete-button"
                              >
                                <FiTrash2 /> Delete Assignment
                              </button>
                            </div>

                            {isExpanded && (
                              <div className="submissions-section">
                                <h5 className="submissions-title">
                                  <FaGraduationCap /> Submissions ({assignment.submissions.length})
                                </h5>
                                
                                {assignment.submissions.length === 0 ? (
                                  <div className="empty-state small">
                                    <p>No submissions received yet.</p>
                                  </div>
                                ) : (
                                  <div className="submissions-list">
                                    {assignment.submissions.map((submission) => (
                                      <div key={submission._id} className="submission-card">
                                        <div className="submission-header">
                                          <h6>{submission.student.name}</h6>
                                          <span className="submission-date">
                                            <FiClock /> {formatDate(submission.submittedAt)}
                                          </span>
                                        </div>
                                        
                                        <div className="submission-content">
                                          <a 
                                            href={`http://localhost:5000/${submission.filePath}`} 
                                            download
                                            className="download-submission"
                                          >
                                            <FiDownload /> Download Submission
                                          </a>
                                          
                                          <div className="grading-form">
                                            <div className="form-group">
                                              <label>Marks</label>
                                              <input
                                                type="number"
                                                defaultValue={submission.marks || ''}
                                                onChange={(e) => (submission.marks = e.target.value)}
                                                min="0"
                                                max={assignment.maxMarks}
                                                placeholder={`0-${assignment.maxMarks}`}
                                              />
                                            </div>
                                            <div className="form-group">
                                              <label>Feedback</label>
                                              <textarea
                                                defaultValue={submission.feedback || ''}
                                                onChange={(e) => (submission.feedback = e.target.value)}
                                                placeholder="Enter feedback for student"
                                                rows="2"
                                              />
                                            </div>
                                            <button
                                              onClick={() => handleGradeSubmission(
                                                assignment._id, 
                                                submission._id, 
                                                submission.marks, 
                                                submission.feedback
                                              )}
                                              className="grade-button"
                                            >
                                              <MdFeedback /> Submit Grade
                                            </button>
                                          </div>
                                          
                                          {submission.marks !== undefined && (
                                            <div className="grade-display">
                                              <strong>Current Grade:</strong> 
                                              <span className="grade-value">
                                                {submission.marks}/{assignment.maxMarks}
                                              </span>
                                              {submission.feedback && (
                                                <p className="feedback">
                                                  <strong>Feedback:</strong> {submission.feedback}
                                                </p>
                                              )}
                                            </div>
                                          )}
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </>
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

export default TeacherClassroom;