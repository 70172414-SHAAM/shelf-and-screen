import { Navigate, Route, Routes } from 'react-router-dom';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import AuthModal from './components/AuthModal';
import DiscoverPage from './pages/DiscoverPage';
import VibeMatcherPage from './pages/VibeMatcherPage';
import DetailPage from './pages/DetailPage';
import MyShelfPage from './pages/MyShelfPage';
import ProfilePage from './pages/ProfilePage';

export default function App() {
  return (
    <div className="flex min-h-screen flex-col bg-[#0b0d10] text-[#edeae4]">
      <Navbar />
      <main className="flex-1">
        <Routes>
          <Route path="/" element={<DiscoverPage />} />
          <Route path="/vibe" element={<VibeMatcherPage />} />
          <Route path="/media/:id" element={<DetailPage />} />
          <Route path="/shelf" element={<MyShelfPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <Footer />
      <AuthModal />
    </div>
  );
}
