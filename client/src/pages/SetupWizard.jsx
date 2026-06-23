import React from 'react'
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

  const handleStepClick = (stepPath) => {
    navigate(stepPath)
  }

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-[1200px] mx-auto mb-8 flex justify-between items-center">
        <h1 className="text-blue-600 text-[2rem]">Payroll System Setup</h1>
        <button
          onClick={handleLogout}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg text-[0.9375rem] font-medium border border-gray-300 bg-white text-gray-700 cursor-pointer transition-colors duration-150 hover:bg-gray-50 hover:border-gray-400"
        >
          Logout
        </button>
      </div>

      <div className="max-w-[1200px] mx-auto mb-10 flex justify-between relative">
        {steps.map((step, idx) => {
          const active = idx <= currentStep
          const completed = idx < currentStep
          return (
            <div
              key={step.path}
              onClick={() => handleStepClick(step.path)}
              style={{ cursor: 'pointer' }}
              className="flex-1 flex flex-col items-center gap-2 relative cursor-pointer hover:[&_.step-number]:scale-110 hover:[&_.step-label]:text-blue-600"
            >
              {/* Connector line */}
              {idx < steps.length - 1 && (
                <div
                  className={`absolute top-5 left-1/2 w-full h-0.5 -z-10 ${
                    active ? 'bg-blue-500' : 'bg-gray-300'
                  }`}
                />
              )}
              <div
                className={`step-number w-10 h-10 rounded-full border-2 flex items-center justify-center font-semibold z-10 transition-transform duration-200 ${
                  active
                    ? completed
                      ? 'bg-green-600 border-green-600 text-white'
                      : 'bg-blue-600 border-blue-600 text-white'
                    : 'bg-white border-gray-300 text-gray-500'
                }`}
              >
                {step.number}
              </div>
              <div
                className={`step-label text-sm font-medium ${
                  active ? 'text-gray-900' : 'text-gray-600'
                }`}
              >
                {step.label}
              </div>
            </div>
          )
        })}
      </div>

      <div className="max-w-[1200px] mx-auto bg-white rounded-2xl p-8 shadow-lg">
        <Outlet />
      </div>
    </div>
  )
}
