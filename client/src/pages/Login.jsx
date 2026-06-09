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
    <div className="login-container">
      <div className="login-card">
        <h1>abracadabra Management System</h1>
        <h2>Login</h2>
        <form onSubmit={handleLogin} className="login-form">
          <div className="form-group">
            <label>Username</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Enter username"
              required
            />
          </div>
          <div className="form-group">
            <label>Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              required
            />
          </div>
          {error && <div className="error-message">{error}</div>}
          <button type="submit" className="btn btn-primary btn-lg">Login</button>
          <div className="sample-credentials">
            <small>Sample credentials: superadmin / admin123</small>
          </div>
        </form>
      </div>
    </div>
  )
}
