import React, { useState, useEffect } from 'react'

export default function SubCompanies(){
  const [scid, setScid] = useState('')
  const [gcid, setGcid] = useState('')
  const [sname, setSname] = useState('')
  const [list, setList] = useState([])
  const [groups, setGroups] = useState([])

  useEffect(() => {
    fetch('/api/group-companies')
      .then(r => r.json())
      .then(d => Array.isArray(d) ? setGroups(d) : setGroups([]))
      .catch(() => setGroups([]))
  }, [])

  useEffect(() => {
    fetch('/api/sub-companies')
      .then(r => r.json())
      .then(d => Array.isArray(d) ? setList(d) : setList([]))
      .catch(() => setList([]))
  }, [])

  const submit = async (e) => {
    e.preventDefault()
    const res = await fetch('/api/sub-companies', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ s_cmp_id: scid, g_cid: gcid, s_company_name: sname })
    })
    if (res.ok) {
      const r = await res.json()
      setList(prev => [...prev, r])
      setScid('')
      setGcid('')
      setSname('')
    }
  }

  return (
    <div className="card">
      <h3>Sub Companies</h3>
      <form onSubmit={submit} className="form">
        <input placeholder="Sub CID" value={scid} onChange={e => setScid(e.target.value)} />
        <select value={gcid} onChange={e => setGcid(e.target.value)}>
          <option value="">Select Group CID</option>
          {groups.map(g => (<option key={g.g_cid} value={g.g_cid}>{g.g_cid} - {g.g_company_name}</option>))}
        </select>
        <input placeholder="Sub Company Name" value={sname} onChange={e => setSname(e.target.value)} />
        <button type="submit">Add</button>
      </form>
      <ul>
        {list.map((s) => (
          <li key={s.s_cmp_id}>{s.s_cmp_id} - {s.s_company_name}</li>
        ))}
      </ul>
    </div>
  )
}
