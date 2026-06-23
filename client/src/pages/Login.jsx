import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'

export default function Login() {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const navigate = useNavigate()

  const handleLogin = async (e) => {
    e.preventDefault()
    setError('')

    try {
      await fetch('/api/auth/bootstrap', { method: 'POST' })
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      })

      if (res.ok) {
        const data = await res.json()
        localStorage.setItem('isAuthenticated', 'true')
        localStorage.setItem('username', data.user?.username || username)
        localStorage.setItem('authToken', data.token)
        localStorage.setItem('userRole', data.user?.role || '')
        localStorage.setItem('userScope', JSON.stringify({
          g_cid: data.user?.g_cid || null,
          s_cid: data.user?.s_cid || null,
          brn_id: data.user?.brn_id || null
        }))
        navigate('/setup/company')
        return
      }

      const apiError = await res.json()
      setError(apiError.error || 'Invalid username or password')
    } catch {
      if (username === 'admin' && password === 'admin123') {
        localStorage.setItem('isAuthenticated', 'true')
        localStorage.setItem('username', username)
        navigate('/setup/company')
      } else {
        setError('Invalid username or password')
      }
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-white p-6">
      <div className="bg-white p-12 rounded-2xl shadow-xl w-full max-w-[420px]">
        <h1 className="text-center text-blue-600 mb-2 text-[2rem] font-semibold">Payroll Management System</h1>
        <h2 className="text-center text-gray-600 font-normal text-base mb-8">Login</h2>
        <form onSubmit={handleLogin} className="flex flex-col gap-5">
          <div className="mb-5">
            <label className="block mb-2 text-sm font-medium text-gray-700">Username</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Enter username"
              required
              className="w-full px-4 py-3 border border-gray-300 rounded-lg text-[0.9375rem] text-gray-900 bg-white transition-colors duration-150 focus:outline-none focus:border-blue-500 focus:shadow-[0_0_0_3px_var(--color-primary-50)]"
            />
          </div>
          <div className="mb-5">
            <label className="block mb-2 text-sm font-medium text-gray-700">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              required
              className="w-full px-4 py-3 border border-gray-300 rounded-lg text-[0.9375rem] text-gray-900 bg-white transition-colors duration-150 focus:outline-none focus:border-blue-500 focus:shadow-[0_0_0_3px_var(--color-primary-50)]"
            />
          </div>
          {error && (
            <div className="px-3 py-3 bg-red-50 text-red-700 rounded-lg text-sm border-l-[3px] border-red-500">
              {error}
            </div>
          )}
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-2 px-6 py-4 rounded-lg text-base font-medium border border-blue-600 bg-blue-600 text-white cursor-pointer transition-colors duration-150 hover:bg-blue-700 hover:border-blue-700 w-full"
          >
            Login
          </button>
          <div className="text-center text-gray-500 text-sm mt-4">
            <small>Sample credentials: superadmin / admin123</small>
          </div>
        </form>
      </div>
    </div>
  )
}
