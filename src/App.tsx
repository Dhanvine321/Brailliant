import { Route, Routes } from "react-router-dom";

export default function App() {
  return (
    <Routes>
      <Route
        path="*"
        element={
          <main className="p-10">
            <h1 className="text-2xl font-bold">Braille Blocks</h1>
            <p className="text-slate-600">Parent app scaffold.</p>
          </main>
        }
      />
    </Routes>
  );
}
