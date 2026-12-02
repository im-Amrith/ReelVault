import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { StoreProvider, useStore } from "./store";
import Layout from "./components/Layout";
import Player from "./components/Player";
import AddReelModal from "./components/AddReelModal";
import { Atmosphere, ConfirmDialog, Spinner, Toasts } from "./components/ui";
import Login from "./pages/Login";
import Home from "./pages/Home";
import CategoryPage from "./pages/CategoryPage";
import Search from "./pages/Search";
import Reminders from "./pages/Reminders";
import Settings from "./pages/Settings";

function Root() {
  const { user, authLoading, addReelOpen } = useStore();

  if (authLoading) {
    return (
      <>
        <Atmosphere />
        <div className="boot"><Spinner /></div>
      </>
    );
  }
  if (!user) return <Login />;

  return (
    <>
      <Atmosphere />
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="category/:id" element={<CategoryPage />} />
          <Route path="search" element={<Search />} />
          <Route path="reminders" element={<Reminders />} />
          <Route path="settings" element={<Settings />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
      <Player />
      {addReelOpen && <AddReelModal />}
      <ConfirmDialog />
      <Toasts />
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <StoreProvider>
        <Root />
      </StoreProvider>
    </BrowserRouter>
  );
}
