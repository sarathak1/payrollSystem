import React, { useState, useEffect } from 'react'

export default function OldPayHeads() {
  const [headName, setHeadName] = useState('')
  const [headType, setHeadType] = useState('Earning')
  const [list, setList] = useState([])

  useEffect(() => {
    fetch('/api/pay-heads')
      .then(r => r.json())
      .then(d => Array.isArray(d) ? setList(d) : setList([]))
      .catch(() => setList([]))
  }, [])

  const submit = async (e) => {
    e.preventDefault()
    const res = await fetch('/api/pay-heads', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ head_name: headName, head_type: headType })
    })
    if (res.ok) {
      const r = await res.json()
      setList(prev => [...prev, r])
      setHeadName('')
      setHeadType('Earning')
    }
  }

  return (
    <section className="card">
      <h3 style={{ marginBottom: 0 }}>Pay Heads</h3>
      <form onSubmit={submit}>
        <div className="form-group">
          <input
            placeholder="Pay Head Name"
            value={headName}
            onChange={e => setHeadName(e.target.value)}
            required
          />
        </div>
        <div className="form-group">
          <select value={headType} onChange={e => setHeadType(e.target.value)} required>
            <option value="Earning">Earning</option>
            <option value="Deduction">Deduction</option>
          </select>
        </div>
        <button type="submit" className="btn btn-primary">Add</button>
      </form>
      <ul style={{ marginTop: '1rem' }}>
        {list.map((p) => (
          <li key={p.pay_id} style={{ padding: '0.75rem', borderBottom: '1px solid var(--color-gray-100)' }}>
            {p.head_name} ({p.head_type})
          </li>
        ))}
      </ul>
    </section>
  )
}
