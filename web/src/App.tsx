import { lazy, Suspense, useEffect, type ReactNode } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { StoreProvider, useStore } from "./store";
import Layout from "./components/Layout";
import { Atmosphere, ConfirmDialog, Spinner, Toasts } from "./components/ui";
import Login from "./pages/Login";
import Home from "./pages/Home";

// Everything off the first screen loads in its own chunk, fetched in the
// background once the vault is on screen, so the first paint stays small.
const loadPlayer = () => import("./components/Player");
const loadAddReel = () => import("./components/AddReelModal");
const loadCategory = () => import("./pages/CategoryPage");
const loadSearch = () => import("./pages/Search");
const loadReminders = () => import("./pages/Reminders");
const loadSettings = () => import("./pages/Settings");

const Player = lazy(loadPlayer);
const AddReelModal = lazy(loadAddReel);
const CategoryPage = lazy(loadCategory);
const Search = lazy(loadSearch);
const Reminders = lazy(loadReminders);
const Settings = lazy(loadSettings);

function prefetchRest() {
  for (const load of [loadPlayer, loadAddReel, loadCategory, loadSearch, loadReminders, loadSettings]) {
    load().catch(() => {});
  }
}

const page = (el: ReactNode) => <Suspense fallback={<Spinner />}>{el}</Suspense>;

function Root() {
  const { user, authLoading, addReelOpen, activeReel } = useStore();

  useEffect(() => {
    if (!user) return;
    const idle = window.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 1200));
    const id = idle(prefetchRest);
    return () => (window.cancelIdleCallback ?? window.clearTimeout)(id);
  }, [user]);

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
          <Route path="category/:id" element={page(<CategoryPage />)} />
          <Route path="search" element={page(<Search />)} />
          <Route path="reminders" element={page(<Reminders />)} />
          <Route path="settings" element={page(<Settings />)} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
      <Suspense fallback={null}>
        {activeReel && <Player />}
        {addReelOpen && <AddReelModal />}
      </Suspense>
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
