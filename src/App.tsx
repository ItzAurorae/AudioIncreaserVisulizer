import { Suspense } from "react";
import { Routes, Route } from "react-router-dom";
import SettingsPage from "./components/settings-page";
import VisualizerPage from "./components/visualizer-page";

function App() {
  return (
    <Suspense fallback={<p>Loading...</p>}>
      <Routes>
        <Route path="/" element={<SettingsPage />} />
        <Route path="/visualizer" element={<VisualizerPage />} />
      </Routes>
    </Suspense>
  );
}

export default App;