import React, { useState, useEffect } from 'react'

export default function Designations() {
  const [desigName, setDesigName] = useState('')
  const [deptId, setDeptId] = useState('')
  const [list, setList] = useState([])
  const [departments, setDepartments] = useState([])

  useEffect(() => {
    fetch('/api/departments')
      .then(r => r.json())
      .then(d => Array.isArray(d) ? setDepartments(d) : setDepartments([]))
      .catch(() => setDepartments([]))
  }, [])

  useEffect(() => {
    fetch('/api/designations')
      .then(r => r.json())
      .then(d => Array.isArray(d) ? setList(d) : setList([]))
      .catch(() => setList([]))
  }, [])

  const submit = async (e) => {
    e.preventDefault()
    const res = await fetch('/api/designations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ desig_name: desigName, dept_id: parseInt(deptId) })
    })
    if (res.ok) {
      const r = await res.json()
      setList(prev => [...prev, r])
      setDesigName('')
      setDeptId('')
    }
  }

  return (
    <div className="card">
      <h3>Designations</h3>
      <form onSubmit={submit} className="form">
        <input 
          placeholder="Designation Name" 
          value={desigName} 
          onChange={e => setDesigName(e.target.value)} 
          required
        />
        <select value={deptId} onChange={e => setDeptId(e.target.value)} required>
          <option value="">Select Department</option>
          {departments.map(dept => (
            <option key={dept.dept_id} value={dept.dept_id}>
              {dept.dept_name}
            </option>
          ))}
        </select>
        <button type="submit">Add</button>
      </form>
      <ul>
        {list.map((d) => (
          <li key={d.desig_id}>
            {d.desig_name} - {d.department?.dept_name || 'N/A'}
          </li>
        ))}
      </ul>
    </div>
  )
}
