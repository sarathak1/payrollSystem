import React, { useState, useEffect } from 'react'

export default function Branches() {
  const [branchName, setBranchName] = useState('')
  const [scid, setScid] = useState('')
  const [list, setList] = useState([])
  const [subCompanies, setSubCompanies] = useState([])

  useEffect(() => {
    fetch('/api/sub-companies')
      .then(r => r.json())
      .then(d => Array.isArray(d) ? setSubCompanies(d) : setSubCompanies([]))
      .catch(() => setSubCompanies([]))
  }, [])

  useEffect(() => {
    fetch('/api/branches')
      .then(r => r.json())
      .then(d => Array.isArray(d) ? setList(d) : setList([]))
      .catch(() => setList([]))
  }, [])

  const submit = async (e) => {
    e.preventDefault()
    const res = await fetch('/api/branches', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ branch_name: branchName, s_cid: scid })
    })
    if (res.ok) {
      const r = await res.json()
      setList(prev => [...prev, r])
      setBranchName('')
      setScid('')
    }
  }

  return (
    <div className="card">
      <h3>Branches</h3>
      <form onSubmit={submit} className="form">
        <input 
          placeholder="Branch Name" 
          value={branchName} 
          onChange={e => setBranchName(e.target.value)} 
          required
        />
        <select value={scid} onChange={e => setScid(e.target.value)} required>
          <option value="">Select Sub Company</option>
          {subCompanies.map(sc => (
            <option key={sc.s_cmp_id} value={sc.s_cmp_id}>
              {sc.s_cmp_id} - {sc.s_company_name}
            </option>
          ))}
        </select>
        <button type="submit">Add</button>
      </form>
      <ul>
        {list.map((b) => (
          <li key={b.brn_id}>{b.branch_name} ({b.s_cid})</li>
        ))}
      </ul>
    </div>
  )
}
