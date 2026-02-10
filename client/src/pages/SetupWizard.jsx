import React, { useState } from 'react'
import { Outlet, useNavigate, useLocation } from 'react-router-dom'

export default function SetupWizard() {
  const navigate = useNavigate()
  const location = useLocation()

  const steps = [
    { path: '/setup/company', label: 'Company Setup', number: 1 },
    { path: '/setup/masters', label: 'Masters Setup', number: 2 },
    { path: '/setup/employees', label: 'Employee Setup', number: 3 },
    { path: '/dashboard', label: 'Dashboard', number: 4 }
  ]

  const currentStepIndex = steps.findIndex(s => s.path === location.pathname)
  const currentStep = currentStepIndex >= 0 ? currentStepIndex : 0

  const handleLogout = () => {
    localStorage.removeItem('isAuthenticated')
    localStorage.removeItem('username')
    navigate('/')
  }

  const handleStepClick = (stepPath, idx) => {
    // Only allow navigation to completed steps or current step
    if (idx <= currentStep) {
      navigate(stepPath)
    }
  }

  return (
    <div className="wizard-container">
      <div className="wizard-header">
        <h1>Payroll System Setup</h1>
        <button onClick={handleLogout} className="btn btn-secondary">Logout</button>
      </div>
      
      <div className="wizard-progress">
        {steps.map((step, idx) => (
          <div 
            key={step.path} 
            className={`progress-step ${idx <= currentStep ? 'active' : ''} ${idx < currentStep ? 'completed' : ''} ${idx <= currentStep ? 'clickable' : ''}`}
            onClick={() => handleStepClick(step.path, idx)}
            style={{ cursor: idx <= currentStep ? 'pointer' : 'default' }}
          >
            <div className="step-number">{step.number}</div>
            <div className="step-label">{step.label}</div>
          </div>
        ))}
      </div>

      <div className="wizard-content">
        <Outlet />
      </div>
    </div>
  )
}
