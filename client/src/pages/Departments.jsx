import React, { useState, useEffect } from 'react'

export default function Departments() {
  const [deptName, setDeptName] = useState('')
  const [deptIdInput, setDeptIdInput] = useState('')
  const [deptIdDirty, setDeptIdDirty] = useState(false)
  const [list, setList] = useState([])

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
      .then(d => Array.isArray(d) ? setList(d) : setList([]))
      .catch(() => setList([]))
  }, [])

  useEffect(() => {
    if (!deptIdDirty) setDeptIdInput(getNextId(list, 'dept_id', 'DEPT-', 4))
  }, [list, deptIdDirty])

  const submit = async (e) => {
    e.preventDefault()
    const res = await fetch('/api/departments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dept_id: deptIdInput.trim() || undefined, dept_name: deptName })
    })
    if (res.ok) {
      const r = await res.json()
      setList(prev => [...prev, r])
      setDeptName('')
      setDeptIdInput('')
      setDeptIdDirty(false)
    }
  }

  return (
    <section className="card">
      <h3 style={{ marginBottom: 0 }}>Departments</h3>
      <form onSubmit={submit}>
        <div className="form-group">
          <input
            placeholder="Department ID"
            value={deptIdInput}
            onChange={e => { setDeptIdInput(e.target.value); setDeptIdDirty(true) }}
            required
          />
        </div>
        <div className="form-group">
          <input
            placeholder="Department Name"
            value={deptName}
            onChange={e => setDeptName(e.target.value)}
            required
          />
        </div>
        <button type="submit" className="btn btn-primary">Add</button>
      </form>
      <ul style={{ marginTop: '1rem' }}>
        {list.map((d) => (
          <li key={d.dept_id} style={{ padding: '0.75rem', borderBottom: '1px solid var(--color-gray-100)' }}>
            {d.dept_id} - {d.dept_name}
          </li>
        ))}
      </ul>
    </section>
  )
}
