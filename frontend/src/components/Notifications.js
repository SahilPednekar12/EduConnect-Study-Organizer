import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import axios from 'axios';
import io from 'socket.io-client';
import { FiBell, FiCheck, FiCheckCircle, FiChevronLeft, FiClock, FiTrash2 } from 'react-icons/fi';
import '../css/Notifications.css';

const socket = io('http://localhost:5000');

const Notifications = () => {
  const { department, year } = useParams();
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    const fetchNotifications = async () => {
      try {
        const token = localStorage.getItem('token');
        const response = await axios.get('http://localhost:5000/api/notification', {
          headers: { Authorization: `Bearer ${token}` },
          params: { department, year },
        });
        setNotifications(response.data);
        setUnreadCount(response.data.filter((notif) => !notif.isRead).length);
      } catch (error) {
        if (error.response?.status === 401 || error.response?.status === 403) {
          localStorage.removeItem('token');
          navigate('/login');
        }
        console.error('Failed to fetch notifications:', error);
      }
    };

    fetchNotifications();

    socket.on('newNotification', (data) => {
      if (data.department === department && data.year === year) {
        setNotifications((prev) => [{ ...data, isRead: false, createdAt: new Date() }, ...prev]);
        setUnreadCount((prev) => prev + 1);
      }
    });

    return () => {
      socket.off('newNotification');
    };
  }, [navigate, department, year]);

  const handleMarkAsRead = async (id) => {
    try {
      const token = localStorage.getItem('token');
      await axios.put(`http://localhost:5000/api/notification/${id}/read`, {}, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setNotifications((prev) =>
        prev.map((notif) =>
          notif._id === id ? { ...notif, isRead: true } : notif
        )
      );
      setUnreadCount((prev) => prev - 1);
    } catch (error) {
      console.error('Failed to mark notification as read:', error);
    }
  };

  const handleMarkAllAsRead = async () => {
    try {
      const token = localStorage.getItem('token');
      await axios.put('http://localhost:5000/api/notification/read-all', {}, {
        headers: { Authorization: `Bearer ${token}` },
        params: { department, year },
      });
      setNotifications((prev) => prev.map((notif) => ({ ...notif, isRead: true })));
      setUnreadCount(0);
    } catch (error) {
      console.error('Failed to mark all notifications as read:', error);
    }
  };

  const handleClearNotifications = async () => {
    try {
      const token = localStorage.getItem('token');
      await axios.delete('http://localhost:5000/api/notification/clear', {
        headers: { Authorization: `Bearer ${token}` },
        params: { department, year },
      });
      setNotifications([]);
      setUnreadCount(0);
    } catch (error) {
      console.error('Failed to clear notifications:', error);
    }
  };

  const handleNotificationClick = (notification) => {
    if (!notification.isRead) {
      handleMarkAsRead(notification._id);
    }
    if (notification.type === 'quiz') {
      navigate(`/student/quiz/${department}/${year}`);
    } else if (notification.type === 'doubt') {
      navigate(`/student/doubt/${department}/${year}`);
    }
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffInHours = (now - date) / (1000 * 60 * 60);

    if (diffInHours < 24) {
      return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } else {
      return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
    }
  };

  return (
    <div className="notifications-container">
      <div className="notifications-header">
        <Link to={`/student-dashboard/${department}/${year}`} className="back-btn">
          <FiChevronLeft size={20} />
        </Link>
        <div className="header-content">
          <FiBell size={24} className="bell-icon" />
          <h2>Notifications</h2>
          {unreadCount > 0 && (
            <span className="unread-badge">{unreadCount}</span>
          )}
        </div>
        <div className="header-buttons">
          <button onClick={handleMarkAllAsRead} className="mark-all-read-btn">
            <FiCheck size={16} />
            <span>Mark all as read</span>
          </button>
          <button onClick={handleClearNotifications} className="clear-notifications-btn">
            <FiTrash2 size={16} />
            <span>Clear notifications</span>
          </button>
        </div>
      </div>

      <div className="notifications-list">
        {notifications.length === 0 ? (
          <div className="empty-state">
            <FiBell size={48} className="empty-icon" />
            <p>No notifications yet</p>
            <small>You'll see notifications here when you receive them</small>
          </div>
        ) : (
          notifications.map((notification) => (
            <div
              key={notification._id}
              className={`notification-item ${notification.isRead ? 'read' : 'unread'}`}
              onClick={() => handleNotificationClick(notification)}
            >
              <div className="notification-content">
                <div className="notification-message">
                  {!notification.isRead && <div className="unread-indicator"></div>}
                  <p>{notification.message}</p>
                </div>
                <div className="notification-meta">
                  <span className="notification-time">
                    <FiClock size={12} />
                    {formatDate(notification.createdAt)}
                  </span>
                  {!notification.isRead && (
                    <button 
                      className="mark-read-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleMarkAsRead(notification._id);
                      }}
                    >
                      <FiCheckCircle size={16} />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default Notifications;