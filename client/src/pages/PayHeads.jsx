import React, { useState, useEffect } from 'react'

export default function PayHeads() {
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
    <div className="card">
      <h3>Pay Heads</h3>
      <form onSubmit={submit} className="form">
        <input 
          placeholder="Pay Head Name" 
          value={headName} 
          onChange={e => setHeadName(e.target.value)} 
          required
        />
        <select value={headType} onChange={e => setHeadType(e.target.value)} required>
          <option value="Earning">Earning</option>
          <option value="Deduction">Deduction</option>
        </select>
        <button type="submit">Add</button>
      </form>
      <ul>
        {list.map((p) => (
          <li key={p.pay_id}>
            {p.head_name} ({p.head_type})
          </li>
        ))}
      </ul>
    </div>
  )
}
