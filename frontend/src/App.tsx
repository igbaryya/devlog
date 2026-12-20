import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { Backdrop } from '@/components/Backdrop';
import { Layout } from '@/components/Layout';
import { NoticeBar } from '@/components/NoticeBar';
import { Bugs } from '@/pages/Bugs';
import { Changelog } from '@/pages/Changelog';
import { Journal } from '@/pages/Journal';
import { Milestones } from '@/pages/Milestones';
import { Overview } from '@/pages/Overview';
import { Settings } from '@/pages/Settings';
import { Start } from '@/pages/Start';
import { Tasks } from '@/pages/Tasks';

export default function App() {
  return (
    <BrowserRouter>
      <Backdrop />
      <Routes>
        <Route path="/" element={<Start />} />
        <Route path="/:slug" element={<Layout />}>
          <Route index element={<Overview />} />
          <Route path="journal/:date?" element={<Journal />} />
          <Route path="tasks" element={<Tasks />} />
          <Route path="bugs" element={<Bugs />} />
          <Route path="milestones/:id?" element={<Milestones />} />
          <Route path="changelog" element={<Changelog />} />
          <Route path="settings" element={<Settings />} />
        </Route>
      </Routes>
      <NoticeBar />
    </BrowserRouter>
  );
}
