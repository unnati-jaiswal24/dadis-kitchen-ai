import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import HomePage from './pages/HomePage';
import RecordPage from './pages/RecordPage';
import RecipeResultPage from './pages/RecipeResultPage';
import VaultPage from './pages/VaultPage';
import ExploreIndiaPage from './pages/ExploreIndiaPage';

export default function App() {
  return (
    <BrowserRouter>
      <div className="flex min-h-screen flex-col bg-[#FFF8EE] text-[#38251C]">
        <Navbar />
        <main className="flex-1">
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/record" element={<RecordPage />} />
            <Route path="/recipe/:id" element={<RecipeResultPage />} />
            <Route path="/vault" element={<VaultPage />} />
            <Route path="/explore" element={<ExploreIndiaPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
        <Footer />
      </div>
    </BrowserRouter>
  );
}
