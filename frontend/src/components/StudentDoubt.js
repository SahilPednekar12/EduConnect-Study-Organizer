import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import axios from 'axios';
import io from 'socket.io-client';
import { 
  FiDownload, 
  FiMessageSquare, 
  FiPlus, 
  FiCheckCircle, 
  FiClock,
  FiSend,
  FiPaperclip,
  FiX,
  FiUser,
  FiAward
} from 'react-icons/fi';
import { BsCheckAll, BsThreeDotsVertical } from 'react-icons/bs';
import '../css/StudentDoubt.css';

const socket = io('http://localhost:5000');

const StudentDoubt = () => {
  const { department, year } = useParams();
  const navigate = useNavigate();
  const [studentData, setStudentData] = useState(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [doubts, setDoubts] = useState([]);
  const [selectedDoubt, setSelectedDoubt] = useState(null);
  const [formData, setFormData] = useState({ title: '', content: '', file: null });
  const [chatMessage, setChatMessage] = useState('');
  const [chatFile, setChatFile] = useState(null);
  const [message, setMessage] = useState({ text: '', type: '' });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef(null);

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

    const fetchDoubts = async () => {
      try {
        const token = localStorage.getItem('token');
        const response = await axios.get(`http://localhost:5000/api/doubt/student?department=${department}&year=${year}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        setDoubts(response.data);
      } catch (error) {
        if (error.response?.status === 401 || error.response?.status === 403) {
          localStorage.removeItem('token');
          navigate('/login');
        }
        setMessage({ text: error.response?.data?.message || 'Failed to fetch doubts', type: 'error' });
      }
    };

    fetchStudentData();
    fetchNotifications();
    fetchDoubts();

    socket.on('newDoubt', ({ doubtId }) => {
      fetchDoubts();
    });

    socket.on('newMessage', ({ doubtId, message }) => {
      setDoubts((prev) =>
        prev.map((doubt) =>
          doubt._id === doubtId
            ? { ...doubt, messages: [...doubt.messages, message] }
            : doubt
        )
      );
      if (selectedDoubt?._id === doubtId) {
        setSelectedDoubt(prev => ({ ...prev, messages: [...prev.messages, message] }));
      }
    });

    socket.on('doubtStatusUpdated', ({ doubtId, status }) => {
      setDoubts((prev) =>
        prev.map((doubt) =>
          doubt._id === doubtId ? { ...doubt, status } : doubt
        )
      );
      if (selectedDoubt?._id === doubtId) {
        setSelectedDoubt((prev) => ({ ...prev, status }));
      }
    });

    socket.on('typing', ({ doubtId, isTyping }) => {
      if (selectedDoubt?._id === doubtId) {
        setIsTyping(isTyping);
      }
    });

    return () => {
      socket.off('newDoubt');
      socket.off('newMessage');
      socket.off('doubtStatusUpdated');
      socket.off('typing');
    };
  }, [navigate, selectedDoubt, department, year]);

  const handleLogout = () => {
    localStorage.removeItem('token');
    navigate('/login');
  };

  useEffect(() => {
    scrollToBottom();
  }, [selectedDoubt?.messages]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleInputChange = (e) => {
    const { name, value, files } = e.target;
    if (name === 'file') {
      setFormData({ ...formData, file: files[0] });
    } else {
      setFormData({ ...formData, [name]: value });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.title || (!formData.content && !formData.file)) {
      setMessage({ text: 'Title and either content or file are required', type: 'error' });
      return;
    }
    
    setIsSubmitting(true);
    try {
      const token = localStorage.getItem('token');
      const formDataToSend = new FormData();
      formDataToSend.append('title', formData.title);
      formDataToSend.append('content', formData.content);
      formDataToSend.append('department', department);
      formDataToSend.append('year', year);
      if (formData.file) {
        formDataToSend.append('file', formData.file);
      }
      const response = await axios.post(
        'http://localhost:5000/api/doubt/create',
        formDataToSend,
        { headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'multipart/form-data' } }
      );
      setDoubts([...doubts, response.data.doubt]);
      setFormData({ title: '', content: '', file: null });
      setMessage({ text: response.data.message, type: 'success' });
      document.getElementById('file-input').value = null;
    } catch (error) {
      setMessage({ text: error.response?.data?.message || 'Failed to submit doubt', type: 'error' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSendMessage = async (doubtId) => {
    if (!chatMessage.trim() && !chatFile) {
      setMessage({ text: 'Either message content or a file is required', type: 'error' });
      return;
    }
    
    setIsSubmitting(true);
    try {
      const token = localStorage.getItem('token');
      const formDataToSend = new FormData();
      formDataToSend.append('content', chatMessage);
      if (chatFile) {
        formDataToSend.append('file', chatFile);
      }
      const response = await axios.post(
        `http://localhost:5000/api/doubt/${doubtId}/message`,
        formDataToSend,
        { headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'multipart/form-data' } }
      );
      setMessage({ text: response.data.message, type: 'success' });
      setChatMessage('');
      setChatFile(null);
      document.getElementById('chat-file-input').value = null;
      socket.emit('stopTyping', { doubtId });
    } catch (error) {
      setMessage({ text: error.response?.data?.message || 'Failed to send message', type: 'error' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleKeyDown = (doubtId) => {
    socket.emit('typing', { doubtId, isTyping: true });
  };

  const handleKeyUp = (doubtId) => {
    setTimeout(() => {
      if (!chatMessage) {
        socket.emit('stopTyping', { doubtId });
      }
    }, 2000);
  };

  const handleDownload = async (url, filename) => {
    try {
      const response = await axios.get(url, { responseType: 'blob' });
      const blob = new Blob([response.data], { type: response.headers['content-type'] });
      const link = document.createElement('a');
      link.href = window.URL.createObjectURL(blob);
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(link.href);
    } catch (error) {
      setMessage({ text: 'Failed to download file. Please try again.', type: 'error' });
    }
  };

  const unresolvedDoubts = doubts.filter((doubt) => doubt.status === 'unresolved');
  const resolvedDoubts = doubts.filter((doubt) => doubt.status === 'resolved');

  const formatDate = (dateString) => {
    const options = { hour: '2-digit', minute: '2-digit' };
    return new Date(dateString).toLocaleTimeString(undefined, options);
  };

  const formatMessageDate = (dateString) => {
    const date = new Date(dateString);
    const now = new Date();
    
    if (date.toDateString() === now.toDateString()) {
      return date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
    } else if (date.getFullYear() === now.getFullYear()) {
      return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    } else {
      return date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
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
              <li><Link to={`/student/doubt/${department}/${year}`} className="nav-link active">
                <i className="fas fa-comments nav-icon"></i>
                <span className="nav-text">Doubt Solving</span>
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
              <i className="fas fa-comments"></i> Doubt Resolution Portal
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

        <div className="doubt-content">
          <section className="doubt-form-section">
            <div className="section-header">
              <div className="section-icon-container">
                <FiPlus className="section-icon" />
              </div>
              <h2>Submit a New Doubt</h2>
            </div>
            <form onSubmit={handleSubmit} className="doubt-form">
              <div className="form-group">
                <label>Title*</label>
                <input
                  type="text"
                  name="title"
                  value={formData.title}
                  onChange={handleInputChange}
                  placeholder="Briefly describe your doubt"
                  required
                />
              </div>
              <div className="form-group">
                <label>Detailed Question</label>
                <textarea
                  name="content"
                  value={formData.content}
                  onChange={handleInputChange}
                  placeholder="Provide more details about your doubt..."
                  rows="4"
                />
              </div>
              <div className="form-group file-upload">
                <label>
                  <div className="upload-btn">
                    <FiPaperclip className="upload-icon" />
                    <span>Attach File (JPEG, PNG, PDF)</span>
                  </div>
                  <input
                    type="file"
                    id="file-input"
                    name="file"
                    accept="image/jpeg,image/png,application/pdf"
                    onChange={handleInputChange}
                    className="file-input"
                  />
                </label>
                {formData.file && (
                  <div className="file-preview">
                    <span>{formData.file.name}</span>
                    <button 
                      onClick={() => setFormData({...formData, file: null})} 
                      className="clear-file"
                    >
                      <FiX />
                    </button>
                  </div>
                )}
              </div>
              <button type="submit" className="submit-btn" disabled={isSubmitting}>
                {isSubmitting ? (
                  <span className="btn-loader"></span>
                ) : (
                  'Submit Doubt'
                )}
              </button>
            </form>
          </section>

          <div className="doubt-layout">
            <div className="doubt-list-container">
              <div className="doubt-list-section">
                <div className="section-header">
                  <div className="section-icon-container">
                    <FiClock className="section-icon" />
                  </div>
                  <h3>Active Doubts</h3>
                  <span className="badge">{unresolvedDoubts.length}</span>
                </div>
                {unresolvedDoubts.length === 0 ? (
                  <div className="empty-state">
                    <FiMessageSquare className="empty-icon" />
                    <p>No active doubts</p>
                  </div>
                ) : (
                  <div className="doubt-list">
                    {unresolvedDoubts.map((doubt) => (
                      <div
                        key={doubt._id}
                        className={`doubt-item ${selectedDoubt?._id === doubt._id ? 'selected' : ''}`}
                        onClick={() => setSelectedDoubt(doubt)}
                      >
                        <div className="doubt-item-header">
                          <h4>{doubt.title}</h4>
                          <span className={`status-badge ${doubt.status}`}>
                            {doubt.status.charAt(0).toUpperCase() + doubt.status.slice(1)}
                          </span>
                        </div>
                        <p className="doubt-meta">
                          <span>{formatDate(doubt.createdAt)}</span>
                          <span>{doubt.messages.length} messages</span>
                        </p>
                        {doubt.messages.length > 0 && (
                          <p className="last-message-preview">
                            {doubt.messages[doubt.messages.length - 1].content?.substring(0, 50) || 'File attachment'}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="doubt-list-section">
                <div className="section-header">
                  <div className="section-icon-container">
                    <FiCheckCircle className="section-icon" />
                  </div>
                  <h3>Resolved Doubts</h3>
                  <span className="badge">{resolvedDoubts.length}</span>
                </div>
                {resolvedDoubts.length === 0 ? (
                  <div className="empty-state">
                    <FiMessageSquare className="empty-icon" />
                    <p>No resolved doubts yet</p>
                  </div>
                ) : (
                  <div className="doubt-list">
                    {resolvedDoubts.map((doubt) => (
                      <div
                        key={doubt._id}
                        className={`doubt-item ${selectedDoubt?._id === doubt._id ? 'selected' : ''}`}
                        onClick={() => setSelectedDoubt(doubt)}
                      >
                        <div className="doubt-item-header">
                          <h4>{doubt.title}</h4>
                          <span className={`status-badge ${doubt.status}`}>
                            {doubt.status.charAt(0).toUpperCase() + doubt.status.slice(1)}
                          </span>
                        </div>
                        <p className="doubt-meta">
                          <span>{formatDate(doubt.createdAt)}</span>
                          <span>{doubt.messages.length} messages</span>
                        </p>
                        {doubt.messages.length > 0 && (
                          <p className="last-message-preview">
                            {doubt.messages[doubt.messages.length - 1].content?.substring(0, 50) || 'File attachment'}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {selectedDoubt ? (
              <div className="chat-container">
                <div className="chat-header">
                  <div className="chat-header-content">
                    <div className="chat-title-wrapper">
                      <h3>{selectedDoubt.title}</h3>
                      <div className={`status-indicator ${selectedDoubt.status}`}>
                        {selectedDoubt.status === 'unresolved' ? (
                          <FiClock className="status-icon" />
                        ) : (
                          <FiCheckCircle className="status-icon" />
                        )}
                        <span>{selectedDoubt.status.charAt(0).toUpperCase() + selectedDoubt.status.slice(1)}</span>
                      </div>
                    </div>
                    <p className="chat-subtitle">
                      {selectedDoubt.messages.length} messages • Created {formatMessageDate(selectedDoubt.createdAt)}
                    </p>
                  </div>
                  <button className="chat-menu-btn">
                    <BsThreeDotsVertical />
                  </button>
                </div>
                
                <div className="chat-messages">
                  {selectedDoubt.messages.length === 0 ? (
                    <div className="empty-chat">
                      <div className="empty-chat-icon">
                        <FiMessageSquare />
                      </div>
                      <h4>No messages yet</h4>
                      <p>Start the conversation by sending your first message</p>
                    </div>
                  ) : (
                    <div className="messages-container">
                      {selectedDoubt.messages.map((msg, index) => (
                        <div key={index} className={`message ${msg.senderModel === 'Student' ? 'student' : 'teacher'}`}>
                          <div className="message-avatar">
                            {msg.senderModel === 'Student' ? (
                              <FiUser className="avatar-icon" />
                            ) : (
                              <FiAward className="avatar-icon teacher" />
                            )}
                          </div>
                          <div className="message-content-wrapper">
                            <div className="message-header">
                              <strong>{msg.senderModel === 'Student' ? 'You' : 'Teacher'}</strong>
                              <span className="message-time">{formatMessageDate(msg.timestamp)}</span>
                            </div>
                            {msg.content && <div className="message-content">{msg.content}</div>}
                            {msg.file && (
                              <div className="message-file">
                                <div
                                  className="file-link"
                                  onClick={() => handleDownload(`http://localhost:5000${msg.file.url}`, msg.file.filename)}
                                  title="Click to download"
                                >
                                  {msg.file.url.match(/\.(jpeg|jpg|png|gif)$/i) ? (
                                    <div className="image-preview">
                                      <img src={`http://localhost:5000${msg.file.url}`} alt={msg.file.filename} />
                                      <div className="download-overlay">
                                        <FiDownload className="download-icon" />
                                      </div>
                                    </div>
                                  ) : (
                                    <div className="file-preview">
                                      <div className="file-icon-wrapper">
                                        <FiDownload className="file-icon" />
                                      </div>
                                      <div className="file-info">
                                        <span className="file-name">{msg.file.filename}</span>
                                        <span className="file-size">{(msg.file.size / 1024).toFixed(1)} KB</span>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              </div>
                            )}
                            <div className="message-status">
                              {msg.senderModel === 'Student' && (
                                <BsCheckAll className={`read-icon ${msg.read ? 'read' : ''}`} />
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                      {isTyping && (
                        <div className="typing-indicator">
                          <div className="typing-dots">
                            <div></div>
                            <div></div>
                            <div></div>
                          </div>
                          <span>Teacher is typing...</span>
                        </div>
                      )}
                      <div ref={messagesEndRef} />
                    </div>
                  )}
                </div>

                {selectedDoubt.status === 'unresolved' ? (
                  <div className="chat-input-container">
                    <label htmlFor="chat-file-input" className="file-upload-btn">
                      <FiPaperclip className="attach-icon" />
                      <input
                        type="file"
                        id="chat-file-input"
                        accept="image/jpeg,image/png,application/pdf"
                        onChange={(e) => setChatFile(e.target.files[0])}
                        className="file-input"
                      />
                    </label>
                    {chatFile && (
                      <div className="file-preview-chat">
                        <span>{chatFile.name}</span>
                        <button onClick={() => setChatFile(null)} className="clear-file">
                          <FiX />
                        </button>
                      </div>
                    )}
                    <div className="message-input-wrapper">
                      <input
                        type="text"
                        value={chatMessage}
                        onChange={(e) => setChatMessage(e.target.value)}
                        onKeyDown={() => handleKeyDown(selectedDoubt._id)}
                        onKeyUp={() => handleKeyUp(selectedDoubt._id)}
                        placeholder="Type your message..."
                        className="message-input"
                      />
                    </div>
                    <button 
                      onClick={() => handleSendMessage(selectedDoubt._id)} 
                      className="send-btn"
                      disabled={isSubmitting || (!chatMessage.trim() && !chatFile)}
                    >
                      {isSubmitting ? (
                        <span className="btn-loader small"></span>
                      ) : (
                        <FiSend className="send-icon" />
                      )}
                    </button>
                  </div>
                ) : (
                  <div className="resolved-notice">
                    <FiCheckCircle className="resolved-icon" />
                    <p>This doubt has been resolved and is closed for further messages.</p>
                  </div>
                )}
              </div>
            ) : (
              <div className="chat-placeholder">
                <div className="placeholder-icon-container">
                  <FiMessageSquare className="placeholder-icon" />
                </div>
                <h3>Select a doubt to view conversation</h3>
                <p>Choose from your active or resolved doubts to see the messages</p>
              </div>
            )}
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

export default StudentDoubt;