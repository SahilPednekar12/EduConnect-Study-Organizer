import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import LandingPage from './components/LandingPage';
import Register from './components/Register';
import Login from './components/Login';
import TeacherDashboard from './components/TeacherDashboard';
import StudentDashboard from './components/StudentDashboard';
import TeacherClassroom from './components/TeacherClassroom';
import TeacherQuiz from './components/TeacherQuiz';
import TeacherDoubt from './components/TeacherDoubt';
import TeacherProgress from './components/TeacherProgress';
import StudentTaskPlanner from './components/StudentTaskPlanner';
import StudentClassroom from './components/StudentClassroom';
import StudentQuiz from './components/StudentQuiz';
import StudentDoubt from './components/StudentDoubt';
import StudentNotes from './components/StudentNotes';
import Profile from './components/Profile';
import Settings from './components/Settings';
import Notifications from './components/Notifications'; 
import { library } from '@fortawesome/fontawesome-svg-core';
import { fas } from '@fortawesome/free-solid-svg-icons';
import { far } from '@fortawesome/free-regular-svg-icons';

// Add all icons to the library so you can use them without importing individually
library.add(fas, far);

function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/register" element={<Register />} />
        <Route path="/login" element={<Login />} />
        <Route path="/teacher-dashboard/:department/:year" element={<TeacherDashboard />} />
        <Route path="/student-dashboard/:department/:year" element={<StudentDashboard />} />
        <Route path="/teacher/classroom/:department/:year" element={<TeacherClassroom />} />
        <Route path="/teacher/quiz/:department/:year" element={<TeacherQuiz />} />
        <Route path="/teacher/doubt/:department/:year" element={<TeacherDoubt />} />
        <Route path="/teacher/progress/:department/:year" element={<TeacherProgress />} />
        <Route path="/student/task-planner/:department/:year" element={<StudentTaskPlanner />} />
        <Route path="/student/classroom/:department/:year" element={<StudentClassroom />} />
        <Route path="/student/quiz/:department/:year" element={<StudentQuiz />} />
        <Route path="/student/doubt/:department/:year" element={<StudentDoubt />} />
        <Route path="/student/notes/:department/:year" element={<StudentNotes />} />
        <Route path="/profile/:department/:year" element={<Profile />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/notifications/:department/:year" element={<Notifications />} /> {/* Added route for Notifications */}
      </Routes>
    </Router>
  );
}

export default App;