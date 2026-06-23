import React from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import Login from './pages/Login'
import SetupWizard from './pages/SetupWizard'
import CompanySetup from './pages/CompanySetup'
import MastersSetup from './pages/MastersSetup'
import EmployeeSetup from './pages/EmployeeSetup'
import Dashboard from './pages/Dashboard'
import Attendance from './pages/Attendance'
import Payroll from './pages/Payroll'
import Employees from './pages/Employees'
import Settings from './pages/Settings'
import PayrollMethodSetup from './pages/PayrollMethodSetup'
import PayHeadConfig from './pages/PayHeadConfig'
import EmployeePayroll from './pages/EmployeePayroll'
import Layout from './components/Layout'
import { ToastProvider } from './components/Toast'
import './tailwind.css'
import './styles.css'

// Protected Route Component
function ProtectedRoute({ children }) {
  const isAuthenticated = localStorage.getItem('isAuthenticated') === 'true'
  return isAuthenticated ? children : <Navigate to="/" replace />
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <Routes>
          <Route path="/" element={<Login />} />
          
          <Route path="/setup" element={
            <ProtectedRoute>
              <SetupWizard />
            </ProtectedRoute>
          }>
            <Route path="company" element={<CompanySetup />} />
            <Route path="masters" element={<MastersSetup />} />
            <Route path="employees" element={<EmployeeSetup />} />
          </Route>

          <Route path="/dashboard" element={
            <ProtectedRoute>
              <Layout><Dashboard /></Layout>
            </ProtectedRoute>
          } />

          <Route path="/attendance" element={
            <ProtectedRoute>
              <Layout><Attendance /></Layout>
            </ProtectedRoute>
          } />

          <Route path="/payroll" element={
            <ProtectedRoute>
              <Layout><Payroll /></Layout>
            </ProtectedRoute>
          } />

          <Route path="/employees" element={
            <ProtectedRoute>
              <Layout><Employees /></Layout>
            </ProtectedRoute>
          } />

          <Route path="/settings" element={
            <ProtectedRoute>
              <Layout><Settings /></Layout>
            </ProtectedRoute>
          } />

          <Route path="/payroll-methods" element={
            <ProtectedRoute>
              <Layout><PayrollMethodSetup /></Layout>
            </ProtectedRoute>
          } />

          <Route path="/pay-heads-config" element={
            <ProtectedRoute>
              <Layout><PayHeadConfig /></Layout>
            </ProtectedRoute>
          } />

          <Route path="/employee-payroll" element={
            <ProtectedRoute>
              <Layout><EmployeePayroll /></Layout>
            </ProtectedRoute>
          } />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </ToastProvider>
    </BrowserRouter>
  )
}
