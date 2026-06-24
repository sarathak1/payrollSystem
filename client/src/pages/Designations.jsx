import React, { useState, useEffect } from 'react'

export default function Designations() {
  const [desigName, setDesigName] = useState('')
  const [deptId, setDeptId] = useState('')
  const [desigIdInput, setDesigIdInput] = useState('')
  const [desigIdDirty, setDesigIdDirty] = useState(false)
  const [list, setList] = useState([])
  const [departments, setDepartments] = useState([])

  const getNextId = (items, key, prefix, pad) => {
    const maxValue = items.reduce((max, item) => {
      const raw = item?.[key]
      if (typeof raw !== 'string' || !raw.startsWith(prefix)) return max
      const parsed = parseInt(raw.slice(prefix.length), 10)
      if (Number.isNaN(parsed)) return max
      return Math.max(max, parsed)
    }, 0)
    return `${prefix}${String(maxValue + 1).padStart(pad, '0')}`
  }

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

  useEffect(() => {
    if (!desigIdDirty) setDesigIdInput(getNextId(list, 'desig_id', 'DESG-', 4))
  }, [list, desigIdDirty])

  const submit = async (e) => {
    e.preventDefault()
    const res = await fetch('/api/designations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ desig_id: desigIdInput.trim() || undefined, desig_name: desigName, dept_id: deptId })
    })
    if (res.ok) {
      const r = await res.json()
      setList(prev => [...prev, r])
      setDesigName('')
      setDeptId('')
      setDesigIdInput('')
      setDesigIdDirty(false)
    }
  }

  return (
    <section className="card">
      <h3 style={{ marginBottom: 0 }}>Designations</h3>
      <form onSubmit={submit}>
        <div className="form-group">
          <input placeholder="Designation ID" value={desigIdInput}
            onChange={e => { setDesigIdInput(e.target.value); setDesigIdDirty(true) }} required />
        </div>
        <div className="form-group">
          <input placeholder="Designation Name" value={desigName} onChange={e => setDesigName(e.target.value)} required />
        </div>
        <div className="form-group">
          <select value={deptId} onChange={e => setDeptId(e.target.value)} required>
            <option value="">Select Department</option>
            {departments.filter(dept => dept.is_active !== false).map(dept => (
              <option key={dept.dept_id} value={dept.dept_id}>
                {dept.dept_name}
              </option>
            ))}
          </select>
        </div>
        <button type="submit" className="btn btn-primary">Add</button>
      </form>
      <ul style={{ marginTop: '1rem' }}>
        {list.map((d) => (
          <li key={d.desig_id} style={{ padding: '0.75rem', borderBottom: '1px solid var(--color-gray-100)' }}>
            {d.desig_id} - {d.desig_name} - {d.department?.dept_name || `Dept: ${d.dept_id} (missing)`}
          </li>
        ))}
      </ul>
    </section>
  )
}
