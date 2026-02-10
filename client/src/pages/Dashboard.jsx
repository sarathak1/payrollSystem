import React from 'react'
import { useNavigate } from 'react-router-dom'
import { Calendar, DollarSign, Users, Settings } from 'lucide-react'

export default function Dashboard() {
  const navigate = useNavigate()

  return (
    <div className="page-container">
      <div className="page-header">
        <h1>Dashboard</h1>
        <p>Welcome to your Payroll Management System</p>
      </div>
      
      <div className="dashboard-grid">
        <div className="dashboard-card" onClick={() => navigate('/attendance')}>
          <div className="dashboard-card-icon">
            <Calendar size={24} />
          </div>
          <h3>Attendance</h3>
          <p>Mark and manage employee attendance</p>
        </div>

        <div className="dashboard-card" onClick={() => navigate('/payroll')}>
          <div className="dashboard-card-icon">
            <DollarSign size={24} />
          </div>
          <h3>Payroll</h3>
          <p>Calculate and view payroll</p>
        </div>

        <div className="dashboard-card" onClick={() => navigate('/employees')}>
          <div className="dashboard-card-icon">
            <Users size={24} />
          </div>
          <h3>Employees</h3>
          <p>Manage employee records</p>
        </div>

        <div className="dashboard-card" onClick={() => navigate('/settings')}>
          <div className="dashboard-card-icon">
            <Settings size={24} />
          </div>
          <h3>Settings</h3>
          <p>System configuration</p>
        </div>
      </div>
    </div>
  )
}
