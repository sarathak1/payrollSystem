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
    <div className="card">
      <h3>Group Companies</h3>
      <form onSubmit={submit} className="form">
        <input placeholder="G CID" value={gcid} onChange={e => setGcid(e.target.value)} />
        <input placeholder="Company Name" value={gname} onChange={e => setGname(e.target.value)} />
        <button type="submit">Add</button>
      </form>
      <ul>
        {list.map((g) => (
          <li key={g.g_cid}>{g.g_cid} - {g.g_company_name}</li>
        ))}
      </ul>
    </div>
  )
}
