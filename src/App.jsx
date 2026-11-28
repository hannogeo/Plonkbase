import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './contexts/AuthContext'
import { ThemeProvider } from './contexts/ThemeContext'
import LoadingSpinner from './components/ui/LoadingSpinner'
import Home from './pages/Home'
import Login from './pages/Login'
import Signup from './pages/Signup'
import Dashboard from './pages/Dashboard'
import Discover from './pages/Discover'
import Collection from './pages/Collection'
import Profile from './pages/Profile'
import Trash from './pages/Trash'
import Settings from './pages/Settings'
import AdminUsers from './pages/AdminUsers'
import NotFound from './pages/NotFound'

function RouteGate({ children, mode }) {
  const { user, isAdmin, loading } = useAuth()
  if (loading) return <LoadingSpinner />
  if (mode === 'user') {
    if (!user) return <Navigate to="/login" replace />
    if (isAdmin) return <Navigate to="/admin" replace />
  } else if (mode === 'admin') {
    if (!user) return <Navigate to="/login" replace />
    if (!isAdmin) return <Navigate to="/dashboard" replace />
  } else if (mode === 'public' && isAdmin) {
    return <Navigate to="/admin" replace />
  }
  return children
}

function App() {
  return (
    <BrowserRouter>
      <ThemeProvider>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<Signup />} />
            <Route path="/dashboard" element={<RouteGate mode="user"><Dashboard /></RouteGate>} />
            <Route path="/discover" element={<RouteGate mode="public"><Discover /></RouteGate>} />
            <Route path="/trash" element={<RouteGate mode="user"><Trash /></RouteGate>} />
            <Route path="/settings" element={<RouteGate mode="user"><Settings /></RouteGate>} />
            <Route path="/admin" element={<RouteGate mode="admin"><AdminUsers /></RouteGate>} />
            <Route path="/:username/:collectionName" element={<RouteGate mode="public"><Collection /></RouteGate>} />
            <Route path="/:username" element={<RouteGate mode="public"><Profile /></RouteGate>} />
            <Route path="/" element={<RouteGate mode="public"><Home /></RouteGate>} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </AuthProvider>
      </ThemeProvider>
    </BrowserRouter>
  )
}

export default App
