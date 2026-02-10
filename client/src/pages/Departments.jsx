import React, { useState, useEffect } from 'react'

export default function Departments() {
  const [deptName, setDeptName] = useState('')
  const [list, setList] = useState([])

  useEffect(() => {
    fetch('/api/departments')
      .then(r => r.json())
      .then(d => Array.isArray(d) ? setList(d) : setList([]))
      .catch(() => setList([]))
  }, [])

  const submit = async (e) => {
    e.preventDefault()
    const res = await fetch('/api/departments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dept_name: deptName })
    })
    if (res.ok) {
      const r = await res.json()
      setList(prev => [...prev, r])
      setDeptName('')
    }
  }

  return (
    <div className="card">
      <h3>Departments</h3>
      <form onSubmit={submit} className="form">
        <input 
          placeholder="Department Name" 
          value={deptName} 
          onChange={e => setDeptName(e.target.value)} 
          required
        />
        <button type="submit">Add</button>
      </form>
      <ul>
        {list.map((d) => (
          <li key={d.dept_id}>{d.dept_name}</li>
        ))}
      </ul>
    </div>
  )
}
