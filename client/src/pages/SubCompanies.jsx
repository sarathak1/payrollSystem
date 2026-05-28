import React, { useState, useEffect } from 'react'
import { useToast } from '../components/Toast'

export default function SubCompanies(){
  const toast = useToast()
  const [gcid, setGcid] = useState('')
  const [sname, setSname] = useState('')
  const [list, setList] = useState([])
  const [groups, setGroups] = useState([])
  const [nameError, setNameError] = useState('')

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

  const checkNameExists = async (name, groupCid) => {
    if (!name || !groupCid) {
      setNameError('')
      return
    }
    try {
      const res = await fetch(`/api/sub-companies/check?name=${encodeURIComponent(name)}&gcid=${groupCid}`)
      const data = await res.json()
      if (data.exists) {
        setNameError('A sub company with this name already exists in the selected group')
      } else {
        setNameError('')
      }
    } catch (err) {
      console.error('Error checking name:', err)
    }
  }

  const handleNameChange = (e) => {
    setSname(e.target.value)
    setNameError('')
    // Debounce the check
    clearTimeout(window.nameCheckTimeout)
    window.nameCheckTimeout = setTimeout(() => {
      checkNameExists(e.target.value, gcid)
    }, 500)
  }

  const handleGroupChange = (e) => {
    setGcid(e.target.value)
    // Re-check name with new group
    if (sname) {
      clearTimeout(window.nameCheckTimeout)
      window.nameCheckTimeout = setTimeout(() => {
        checkNameExists(sname, e.target.value)
      }, 500)
    }
  }

  const submit = async (e) => {
    e.preventDefault()
    if (nameError) {
      toast.error('Please fix the error before submitting')
      return
    }
    const res = await fetch('/api/sub-companies', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ g_cid: gcid, s_company_name: sname })
    })
    if (res.ok) {
      const r = await res.json()
      setList(prev => [...prev, r])
      setGcid('')
      setSname('')
      setNameError('')
      toast.success('Sub company added successfully')
    } else {
      const err = await res.json().catch(() => ({}))
      toast.error(err.message || 'Failed to add sub company')
    }
  }

  const toggleActive = async (sCmpId, isActive) => {
    const res = await fetch(`/api/sub-companies/${sCmpId}/toggle-active`, { method: 'PUT' })
    if (res.ok) {
      setList(prev => prev.map(s => s.s_cmp_id === sCmpId ? { ...s, is_active: !isActive } : s))
      toast.success(isActive ? 'Record marked as inactive' : 'Record activated')
    } else {
      toast.error('Failed to update status')
    }
  }

  const filterValue = sname.trim().toLowerCase()
  const filteredList = filterValue
    ? list.filter(s => s.s_company_name?.toLowerCase().includes(filterValue))
    : list

  return (
    <div className="card">
      <h3>Sub Companies</h3>
      <form onSubmit={submit} className="form">
        <select value={gcid} onChange={handleGroupChange} required>
          <option value="">Select Group CID</option>
          {groups.map(g => (<option key={g.g_cid} value={g.g_cid}>{g.g_cid} - {g.g_company_name}</option>))}
        </select>
        <input
          placeholder="Sub Company Name"
          value={sname}
          onChange={handleNameChange}
          required
        />
        {nameError && <span className="error-text">{nameError}</span>}
        <button type="submit" disabled={!!nameError}>Add</button>
      </form>
      <ul>
        {filteredList.map((s) => (
          <li key={s.s_cmp_id} className={`list-item ${s.is_active === false ? 'inactive-item' : ''}`}>
            <span>{s.s_cmp_id} - {s.s_company_name}</span>
            {s.is_active === false && <span className="badge-inactive">Inactive</span>}
            <button
              className="btn btn-secondary btn-sm"
              onClick={() => toggleActive(s.s_cmp_id, s.is_active !== false)}
            >
              {s.is_active === false ? 'Activate' : 'Deactivate'}
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}