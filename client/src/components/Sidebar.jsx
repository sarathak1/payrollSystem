import React from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import {
  LayoutDashboard,
  Users,
  Calendar,
  DollarSign,
  Settings,
  ChevronLeft,
  ChevronRight,
  LogOut,
  Wrench,
  FileText
} from 'lucide-react'

export default function Sidebar({ collapsed, onToggle, onLogout }) {
  const navigate = useNavigate()
  const location = useLocation()

  const menuItems = [
    { path: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { path: '/employees', label: 'Employees', icon: Users },
    { path: '/attendance', label: 'Attendance', icon: Calendar },
    { path: '/payroll', label: 'Payroll', icon: DollarSign },
    { path: '/payroll-methods', label: 'Method Setup', icon: Wrench },
    { path: '/pay-heads-config', label: 'Pay Head Config', icon: FileText },
    { path: '/employee-payroll', label: 'Employee Payroll', icon: Users },
    { path: '/settings', label: 'Settings', icon: Settings },
  ]

  const isActive = (path) => location.pathname === path

  return (
    <aside
      className={`bg-white border-r border-gray-200 flex flex-col transition-[width] duration-200 z-[100] ${
        collapsed ? 'w-[72px]' : 'w-[260px]'
      }`}
    >
      <div className="h-16 px-5 py-4 border-b border-gray-200 flex items-center justify-between">
        {!collapsed && <h2 className="text-xl text-blue-600 whitespace-nowrap">Payroll System</h2>}
        <button
          onClick={onToggle}
          className="bg-transparent border-0 text-gray-500 cursor-pointer p-2 rounded-md flex items-center justify-center transition-colors duration-150 hover:bg-gray-100 hover:text-gray-700"
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronRight size={20} /> : <ChevronLeft size={20} />}
        </button>
      </div>

      <nav className="flex-1 p-4 overflow-y-auto">
        {menuItems.map((item) => {
          const Icon = item.icon
          const active = isActive(item.path)
          return (
            <button
              key={item.path}
              onClick={() => navigate(item.path)}
              className={`flex items-center gap-3 px-4 py-3 mb-2 rounded-lg border-0 text-[0.9375rem] font-medium w-full text-left cursor-pointer transition-colors duration-150 ${
                collapsed ? 'justify-center p-3' : ''
              } ${
                active
                  ? 'bg-blue-50 text-blue-600'
                  : 'bg-transparent text-gray-700 hover:bg-gray-100 hover:text-gray-900'
              }`}
            >
              <Icon size={20} />
              {!collapsed && <span>{item.label}</span>}
            </button>
          )
        })}
      </nav>

      <div className="p-4 border-t border-gray-200">
        <button
          onClick={onLogout}
          className={`flex items-center gap-3 px-4 py-3 mb-2 rounded-lg border-0 text-[0.9375rem] font-medium w-full text-left cursor-pointer transition-colors duration-150 text-red-600 hover:bg-red-50 ${
            collapsed ? 'justify-center p-3' : ''
          }`}
        >
          <LogOut size={20} />
          {!collapsed && <span>Logout</span>}
        </button>
      </div>
    </aside>
  )
}
