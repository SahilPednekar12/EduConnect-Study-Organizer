import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import axios from 'axios';
import io from 'socket.io-client';
import { FiEdit2, FiTrash2, FiEye, FiFile, FiShare2, FiUser } from 'react-icons/fi';
import '../css/StudentNotes.css';

const socket = io('http://localhost:5000');

const StudentNotes = () => {
  const { department, year } = useParams();
  const navigate = useNavigate();
  const [studentData, setStudentData] = useState(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [ownNotes, setOwnNotes] = useState([]);
  const [sharedNotes, setSharedNotes] = useState([]);
  const [formData, setFormData] = useState({ 
    title: '', 
    content: '', 
    file: null, 
    shared: false,
    fileName: ''
  });
  const [editId, setEditId] = useState(null);
  const [message, setMessage] = useState({ text: '', type: '' });
  const [showPreview, setShowPreview] = useState(false);
  const [activeTab, setActiveTab] = useState('own');
  const [isFormVisible, setIsFormVisible] = useState(false);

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

    const fetchNotes = async () => {
      try {
        const token = localStorage.getItem('token');
        const ownResponse = await axios.get(`http://localhost:5000/api/note/own?department=${department}&year=${year}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        setOwnNotes(ownResponse.data);

        const sharedResponse = await axios.get(`http://localhost:5000/api/note/shared?department=${department}&year=${year}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        setSharedNotes(sharedResponse.data);
      } catch (error) {
        if (error.response?.status === 401 || error.response?.status === 403) {
          localStorage.removeItem('token');
          navigate('/login');
        }
        setMessage({ text: error.response?.data?.message || 'Failed to fetch notes', type: 'error' });
      }
    };

    fetchStudentData();
    fetchNotifications();
    fetchNotes();

    socket.on('newNote', ({ noteId }) => {
      fetchNotes();
    });

    return () => {
      socket.off('newNote');
    };
  }, [navigate, department, year]);

  const handleLogout = () => {
    localStorage.removeItem('token');
    navigate('/login');
  };

  const handleInputChange = (e) => {
    if (e.target.name === 'file') {
      setFormData({ 
        ...formData, 
        file: e.target.files[0],
        fileName: e.target.files[0]?.name || ''
      });
    } else if (e.target.name === 'shared') {
      setFormData({ ...formData, shared: e.target.checked });
    } else {
      setFormData({ ...formData, [e.target.name]: e.target.value });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.title.trim()) {
      setMessage({ text: 'Title is required', type: 'error' });
      return;
    }

    if (!formData.content.trim()) {
      setMessage({ text: 'Content is required', type: 'error' });
      return;
    }

    if (formData.file && formData.file.size > 5 * 1024 * 1024) {
      setMessage({ text: 'File size should not exceed 5MB', type: 'error' });
      return;
    }

    try {
      const token = localStorage.getItem('token');
      const data = new FormData();
      data.append('title', formData.title);
      data.append('content', formData.content);
      data.append('department', department);
      data.append('year', year);
      data.append('shared', formData.shared);
      if (formData.file) {
        data.append('file', formData.file);
      }

      let response;
      if (editId) {
        response = await axios.put(`http://localhost:5000/api/note/${editId}`, data, {
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'multipart/form-data' },
        });
        setOwnNotes(ownNotes.map((note) => (note._id === editId ? response.data.note : note)));
        setEditId(null);
      } else {
        response = await axios.post('http://localhost:5000/api/note/create', data, {
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'multipart/form-data' },
        });
        setOwnNotes([...ownNotes, response.data.note]);
      }

      if (formData.shared) {
        const sharedResponse = await axios.get(`http://localhost:5000/api/note/shared?department=${department}&year=${year}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        setSharedNotes(sharedResponse.data);
      }

      setMessage({ text: response.data.message, type: 'success' });
      setFormData({ title: '', content: '', file: null, shared: false, fileName: '' });
      setShowPreview(false);
      document.getElementById('file-input').value = null;
      setIsFormVisible(false);
    } catch (error) {
      setMessage({ text: error.response?.data?.message || 'Failed to save note', type: 'error' });
    }
  };

  const handleEdit = (note) => {
    setFormData({ 
      title: note.title, 
      content: note.content, 
      file: null, 
      shared: note.shared,
      fileName: note.filePath ? note.filePath.split('/').pop() : ''
    });
    setEditId(note._id);
    setShowPreview(false);
    setIsFormVisible(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this note?')) return;
    
    try {
      const token = localStorage.getItem('token');
      const response = await axios.delete(`http://localhost:5000/api/note/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setOwnNotes(ownNotes.filter((note) => note._id !== id));
      setSharedNotes(sharedNotes.filter((note) => note._id !== id));
      setMessage({ text: response.data.message, type: 'success' });
    } catch (error) {
      setMessage({ text: error.response?.data?.message || 'Failed to delete note', type: 'error' });
    }
  };

  const renderPreview = (content) => {
    let formatted = content
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.*?)\*/g, '<em>$1</em>')
      .replace(/^# (.*)$/gm, '<h3>$1</h3>')
      .replace(/\n/g, '<br />');
    return { __html: formatted };
  };

  const getFileIcon = (filename) => {
    if (!filename) return <FiFile />;
    const ext = filename.split('.').pop().toLowerCase();
    switch (ext) {
      case 'pdf': return <span className="file-icon pdf">PDF</span>;
      case 'doc':
      case 'docx': return <span className="file-icon doc">DOC</span>;
      case 'ppt':
      case 'pptx': return <span className="file-icon ppt">PPT</span>;
      case 'jpg':
      case 'jpeg':
      case 'png': return <span className="file-icon image">IMG</span>;
      default: return <FiFile />;
    }
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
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
              <li><Link to={`/student/notes/${department}/${year}`} className="nav-link active">
                <i className="fas fa-sticky-note nav-icon"></i>
                <span className="nav-text">Notes</span>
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
              <i className="fas fa-sticky-note"></i> Study Notes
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

        {message.text && (
          <div className={`message ${message.type}`}>
            {message.text}
            <button onClick={() => setMessage({ text: '', type: '' })}>×</button>
          </div>
        )}

        <div className="notes-controls">
          <button 
            className={`toggle-form-btn ${isFormVisible ? 'active' : ''}`}
            onClick={() => setIsFormVisible(!isFormVisible)}
          >
            {isFormVisible ? 'Hide Note Form' : 'Create New Note'}
          </button>

          <div className="tabs">
            <button 
              className={`tab ${activeTab === 'own' ? 'active' : ''}`}
              onClick={() => setActiveTab('own')}
            >
              My Notes ({ownNotes.length})
            </button>
            <button 
              className={`tab ${activeTab === 'shared' ? 'active' : ''}`}
              onClick={() => setActiveTab('shared')}
            >
              Shared Notes ({sharedNotes.length})
            </button>
          </div>
        </div>

        {isFormVisible && (
          <form onSubmit={handleSubmit} className="note-form">
            <h3>{editId ? 'Edit Note' : 'Create New Note'}</h3>
            
            <div className="form-group">
              <label>Title *</label>
              <input
                type="text"
                name="title"
                value={formData.title}
                onChange={handleInputChange}
                placeholder="Enter note title"
                required
              />
            </div>
            
            <div className="form-group">
              <div className="content-header">
                <label>Content *</label>
                <button
                  type="button"
                  className="preview-toggle"
                  onClick={() => setShowPreview(!showPreview)}
                >
                  <FiEye /> {showPreview ? 'Edit' : 'Preview'}
                </button>
              </div>
              
              {showPreview ? (
                <div
                  className="note-preview"
                  dangerouslySetInnerHTML={renderPreview(formData.content)}
                />
              ) : (
                <textarea
                  name="content"
                  value={formData.content}
                  onChange={handleInputChange}
                  required
                  placeholder="Use **bold**, *italic*, or # Heading for formatting"
                />
              )}
            </div>
            
            <div className="form-group">
              <label>Attach File (PDF, DOC, PPT, JPEG, PNG)</label>
              <div className="file-upload">
                <label htmlFor="file-input" className="file-upload-label">
                  <FiFile /> {formData.fileName || 'Choose file...'}
                </label>
                <input
                  type="file"
                  id="file-input"
                  name="file"
                  accept=".pdf,.doc,.docx,.ppt,.pptx,.jpeg,.jpg,.png"
                  onChange={handleInputChange}
                />
                {formData.fileName && (
                  <span className="file-name">{formData.fileName}</span>
                )}
              </div>
              <p className="file-hint">Max file size: 5MB</p>
            </div>
            
            <div className="form-group checkbox-group">
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  name="shared"
                  checked={formData.shared}
                  onChange={handleInputChange}
                />
                <span className="checkbox-custom"></span>
                <span className="share-text">
                  <FiShare2 /> Share with students in {department} {year}
                </span>
              </label>
            </div>
            
            <div className="form-actions">
              <button type="submit" className="submit-btn">
                {editId ? 'Update Note' : 'Create Note'}
              </button>
              {editId && (
                <button 
                  type="button" 
                  className="cancel-btn"
                  onClick={() => {
                    setEditId(null);
                    setFormData({ 
                      title: '', 
                      content: '', 
                      file: null, 
                      shared: false,
                      fileName: ''
                    });
                    setIsFormVisible(false);
                  }}
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        )}

        <div className="notes-content">
          {activeTab === 'own' ? (
            <div className="note-list">
              <h2 className="section-title">My Notes</h2>
              {ownNotes.length === 0 ? (
                <div className="empty-state">
                  <p>You haven't created any notes yet.</p>
                  <button 
                    className="create-note-btn"
                    onClick={() => setIsFormVisible(true)}
                  >
                    Create Your First Note
                  </button>
                </div>
              ) : (
                <div className="notes-grid">
                  {ownNotes.map((note) => (
                    <div key={note._id} className="note-card">
                      <div className="note-header">
                        <h3>{note.title}</h3>
                        <div className="note-actions">
                          <button 
                            className="edit-btn"
                            onClick={() => handleEdit(note)}
                            title="Edit"
                          >
                            <FiEdit2 />
                          </button>
                          <button 
                            className="delete-btn"
                            onClick={() => handleDelete(note._id)}
                            title="Delete"
                          >
                            <FiTrash2 />
                          </button>
                        </div>
                      </div>
                      
                      <div
                        className="note-content"
                        dangerouslySetInnerHTML={renderPreview(note.content.substring(0, 200) + (note.content.length > 200 ? '...' : ''))}
                      />
                      
                      {note.filePath && (
                        <div className="file-attachment">
                          {getFileIcon(note.filePath)}
                          <a
                            href={`http://localhost:5000/${note.filePath}`}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            {note.filePath.split('/').pop()}
                          </a>
                        </div>
                      )}
                      
                      <div className="note-footer">
                        <span className={`shared-status ${note.shared ? 'shared' : 'private'}`}>
                          {note.shared ? <FiShare2 /> : <FiUser />}
                          {note.shared ? 'Shared' : 'Private'}
                        </span>
                        <span className="update-date">
                          Updated: {formatDate(note.updatedAt)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="note-list">
              <h2 className="section-title">Shared Notes from Peers</h2>
              {sharedNotes.length === 0 ? (
                <div className="empty-state">
                  <p>No shared notes available from your peers.</p>
                </div>
              ) : (
                <div className="notes-grid">
                  {sharedNotes.map((note) => (
                    <div key={note._id} className="note-card">
                      <div className="note-header">
                        <h3>{note.title}</h3>
                        <div className="note-author">
                          <FiUser /> {note.student?.name || 'Anonymous'}
                        </div>
                      </div>
                      
                      <div
                        className="note-content"
                        dangerouslySetInnerHTML={renderPreview(note.content.substring(0, 200) + (note.content.length > 200 ? '...' : ''))}
                      />
                      
                      {note.filePath && (
                        <div className="file-attachment">
                          {getFileIcon(note.filePath)}
                          <a
                            href={`http://localhost:5000/${note.filePath}`}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            {note.filePath.split('/').pop()}
                          </a>
                        </div>
                      )}
                      
                      <div className="note-footer">
                        <span className="update-date">
                          Updated: {formatDate(note.updatedAt)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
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

export default StudentNotes;