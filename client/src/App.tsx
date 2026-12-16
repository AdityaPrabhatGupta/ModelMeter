import { Route, Routes } from 'react-router-dom';
import { MarketingLayout } from './layouts/MarketingLayout';
import { AnalyzerPage } from './pages/AnalyzerPage';
import { LandingPage } from './pages/LandingPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { PublicReportPage } from './pages/PublicReportPage';

export default function App() { return <Routes><Route element={<MarketingLayout />}><Route path="/" element={<LandingPage />} /><Route path="/analyze" element={<AnalyzerPage />} /><Route path="/reports/:shareId" element={<PublicReportPage />} /><Route path="*" element={<NotFoundPage />} /></Route></Routes>; }
