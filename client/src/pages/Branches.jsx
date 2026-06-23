import React, { useState, useEffect } from 'react'
import { useToast } from '../components/Toast'

export default function Branches() {
  const toast = useToast()
  const [branchName, setBranchName] = useState('')
  const [scid, setScid] = useState('')
  const [brnIdInput, setBrnIdInput] = useState('')
  const [brnIdDirty, setBrnIdDirty] = useState(false)
  const [list, setList] = useState([])
  const [subCompanies, setSubCompanies] = useState([])
  const [nameError, setNameError] = useState('')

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
    if (!brnIdDirty) setBrnIdInput(getNextId(list, 'brn_id', 'BR-', 4))
  }, [list, brnIdDirty])

  const checkNameExists = async (name, subCid) => {
    if (!name || !subCid) {
      setNameError('')
      return
    }
    try {
      const res = await fetch(`/api/branches/check?name=${encodeURIComponent(name)}&scid=${subCid}`)
      const data = await res.json()
      if (data.exists) {
        setNameError('A branch with this name already exists in the selected sub company')
      } else {
        setNameError('')
      }
    } catch (err) {
      console.error('Error checking name:', err)
    }
  }

  const handleNameChange = (e) => {
    setBranchName(e.target.value)
    setNameError('')
    clearTimeout(window.nameCheckTimeout)
    window.nameCheckTimeout = setTimeout(() => {
      checkNameExists(e.target.value, scid)
    }, 500)
  }

  const handleSubCompanyChange = (e) => {
    setScid(e.target.value)
    if (branchName) {
      clearTimeout(window.nameCheckTimeout)
      window.nameCheckTimeout = setTimeout(() => {
        checkNameExists(branchName, e.target.value)
      }, 500)
    }
  }

  const submit = async (e) => {
    e.preventDefault()
    if (nameError) {
      toast.error('Please fix the error before submitting')
      return
    }
    const res = await fetch('/api/branches', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ brn_id: brnIdInput.trim() || undefined, branch_name: branchName, s_cid: scid })
    })
    if (res.ok) {
      const r = await res.json()
      setList(prev => [...prev, r])
      setBranchName('')
      setBrnIdInput('')
      setBrnIdDirty(false)
      setScid('')
      setNameError('')
      toast.success('Branch added successfully')
    } else {
      const err = await res.json().catch(() => ({}))
      toast.error(err.message || 'Failed to add branch')
    }
  }

  const toggleActive = async (brnId, isActive) => {
    const res = await fetch(`/api/branches/${brnId}/toggle-active`, { method: 'PUT' })
    if (res.ok) {
      setList(prev => prev.map(b => b.brn_id === brnId ? { ...b, is_active: !isActive } : b))
      toast.success(isActive ? 'Record marked as inactive' : 'Record activated')
    } else {
      toast.error('Failed to update status')
    }
  }

  const filterValue = branchName.trim().toLowerCase()
  const filteredList = filterValue
    ? list.filter(b => b.branch_name?.toLowerCase().includes(filterValue))
    : list

  return (
    <section className="card">
      <h3 style={{ marginBottom: 0 }}>Branches</h3>
      <form onSubmit={submit}>
        <div className="form-group">
          <input
            placeholder="Branch ID (e.g. BR-0001)"
            value={brnIdInput}
            onChange={e => { setBrnIdInput(e.target.value.toUpperCase()); setBrnIdDirty(true) }}
          />
        </div>
        <div className="form-group">
          <input
            placeholder="Branch Name"
            value={branchName}
            onChange={handleNameChange}
            required
          />
        </div>
        {nameError && <div className="form-error">{nameError}</div>}
        <div className="form-group">
          <select value={scid} onChange={handleSubCompanyChange} required>
            <option value="">Select Sub Company</option>
            {subCompanies.filter(sc => sc.is_active !== false).map(sc => (
              <option key={sc.s_cmp_id} value={sc.s_cmp_id}>
                {sc.s_cmp_id} - {sc.s_company_name}
              </option>
            ))}
          </select>
        </div>
        <div style={{ marginTop: '0.5rem' }}>
          <button type="submit" disabled={!!nameError} className="btn btn-primary">Add</button>
        </div>
      </form>
      <ul className="mt-4">
        {filteredList.map((b) => (
          <li
            key={b.brn_id}
            className={`flex justify-between items-center gap-3 py-3 px-3 border-b border-gray-100 last:border-b-0 ${b.is_active === false ? 'opacity-65' : ''}`}
          >
            <span>{b.brn_id} - {b.branch_name} ({b.s_cid})</span>
            {b.is_active === false && (
              <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-amber-50 text-amber-600 border border-amber-500 text-xs font-semibold">
                Inactive
              </span>
            )}
            <button
              onClick={() => toggleActive(b.brn_id, b.is_active !== false)}
              className="btn-icon"
              title={b.is_active === false ? 'Activate' : 'Deactivate'}
            >
              {b.is_active === false ? '↻' : '✕'}
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
