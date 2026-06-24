import React, { useState, useEffect } from 'react'

export default function GroupCompanies() {
  const [gcid, setGcid] = useState('')
  const [gname, setGname] = useState('')
  const [list, setList] = useState([])

  useEffect(() => {
    fetch('/api/group-companies')
      .then(r => r.json())
      .then(d => Array.isArray(d) ? setList(d) : setList([]))
      .catch(() => setList([]))
  }, [])

  const submit = async (e) => {
    e.preventDefault()
    const res = await fetch('/api/group-companies', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ g_cid: gcid, g_company_name: gname })
    })
    if (res.ok) {
      const r = await res.json()
      setList(prev => [...prev, r])
      setGcid('')
      setGname('')
    }
  }

  return (
    <section className="card">
      <h3 style={{ marginBottom: 0 }}>Group Companies</h3>
      <form onSubmit={submit}>
        <div className="form-group">
          <input placeholder="G CID" value={gcid} onChange={e => setGcid(e.target.value)} />
        </div>
        <div className="form-group">
          <input placeholder="Company Name" value={gname} onChange={e => setGname(e.target.value)} />
        </div>
        <button type="submit" className="btn btn-primary">Add</button>
      </form>
      <ul style={{ marginTop: '1rem' }}>
        {list.map((g) => (
          <li key={g.g_cid} style={{ padding: '0.75rem', borderBottom: '1px solid var(--color-gray-100)' }}>
            {g.g_cid} - {g.g_company_name}
          </li>
        ))}
      </ul>
    </section>
  )
}
