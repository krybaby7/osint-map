import { BrowserRouter, Route, Routes } from "react-router-dom";
import Dashboard from "./pages/Dashboard";
import MediaLibrary from "./pages/MediaLibrary";
import OutletDetail from "./pages/OutletDetail";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/media-library" element={<MediaLibrary />} />
        <Route path="/media-library/:slug" element={<OutletDetail />} />
      </Routes>
    </BrowserRouter>
  );
}
