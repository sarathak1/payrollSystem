import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useToast } from '../components/Toast'

export default function CompanySetup() {
  const navigate = useNavigate()
  const toast = useToast()

  // Group Company State
  const [gcidInput, setGcidInput] = useState('')
  const [gcidDirty, setGcidDirty] = useState(false)
  const [gname, setGname] = useState('')
  const [groupList, setGroupList] = useState([])

  // Sub Company State
  const [scidInput, setScidInput] = useState('')
  const [scidDirty, setScidDirty] = useState(false)
  const [selectedGcid, setSelectedGcid] = useState('')
  const [sname, setSname] = useState('')
  const [country, setCountry] = useState('')
  const [address, setAddress] = useState('')
  const [stateVal, setStateVal] = useState('')
  const [pan, setPan] = useState('')
  const [tan, setTan] = useState('')
  const [subList, setSubList] = useState([])

  // Branch State
  const [branchName, setBranchName] = useState('')
  const [branchScid, setBranchScid] = useState('')
  const [brnIdInput, setBrnIdInput] = useState('')
  const [brnIdDirty, setBrnIdDirty] = useState(false)
  const [branchList, setBranchList] = useState([])

  useEffect(() => {
    fetchData()
  }, [])

  const fetchData = async () => {
    try {
      const [groups, subs, branches] = await Promise.all([
        fetch('/api/group-companies').then(r => r.json()),
        fetch('/api/sub-companies').then(r => r.json()),
        fetch('/api/branches').then(r => r.json())
      ])
      setGroupList(Array.isArray(groups) ? groups : [])
      setSubList(Array.isArray(subs) ? subs : [])
      setBranchList(Array.isArray(branches) ? branches : [])
    } catch (err) {
      console.error('Error fetching data:', err)
    }
  }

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
    if (!brnIdDirty) setBrnIdInput(getNextId(branchList, 'brn_id', 'BR-', 4))
  }, [branchList, brnIdDirty])

  useEffect(() => {
    if (!gcidDirty) setGcidInput(getNextId(groupList, 'g_cid', 'GC-', 4))
  }, [groupList, gcidDirty])

  useEffect(() => {
    if (!scidDirty) setScidInput(getNextId(subList, 's_cmp_id', 'SC-', 4))
  }, [subList, scidDirty])

  const addGroupCompany = async (e) => {
    e.preventDefault()
    const res = await fetch('/api/group-companies', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ g_cid: gcidInput.trim() || undefined, g_company_name: gname })
    })
    if (res.ok) {
      const r = await res.json()
      setGroupList(prev => [...prev, r])
      setGcidInput('')
      setGcidDirty(false)
      setGname('')
    }
  }

  const addSubCompany = async (e) => {
    e.preventDefault()
    const res = await fetch('/api/sub-companies', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        s_cmp_id: scidInput.trim() || undefined,
        g_cid: selectedGcid,
        s_company_name: sname,
        country,
        address,
        state: stateVal,
        pan,
        tan
      })
    })
    if (res.ok) {
      const r = await res.json()
      setSubList(prev => [...prev, r])
      setScidInput('')
      setScidDirty(false)
      setSelectedGcid('')
      setSname('')
      setCountry('')
      setAddress('')
      setStateVal('')
      setPan('')
      setTan('')
    }
  }

  const addBranch = async (e) => {
    e.preventDefault()
    const res = await fetch('/api/branches', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ brn_id: brnIdInput.trim() || undefined, branch_name: branchName, s_cid: branchScid })
    })
    if (res.ok) {
      const r = await res.json()
      setBranchList(prev => [...prev, r])
      setBranchName('')
      setBrnIdInput('')
      setBrnIdDirty(false)
      setBranchScid('')
    }
  }

  const toggleGroupActive = async (gcid, isActive) => {
    const res = await fetch(`/api/group-companies/${gcid}/toggle-active`, { method: 'PUT' })
    if (res.ok) {
      setGroupList(prev => prev.map(g => g.g_cid === gcid ? { ...g, is_active: !isActive } : g))
      toast.success(isActive ? 'Group marked inactive' : 'Group activated')
    } else {
      toast.error('Failed to update status')
    }
  }

  const toggleSubActive = async (scid, isActive) => {
    const res = await fetch(`/api/sub-companies/${scid}/toggle-active`, { method: 'PUT' })
    if (res.ok) {
      setSubList(prev => prev.map(s => s.s_cmp_id === scid ? { ...s, is_active: !isActive } : s))
      toast.success(isActive ? 'Sub company marked inactive' : 'Sub company activated')
    } else {
      toast.error('Failed to update status')
    }
  }

  const toggleBranchActive = async (brnId, isActive) => {
    const res = await fetch(`/api/branches/${brnId}/toggle-active`, { method: 'PUT' })
    if (res.ok) {
      setBranchList(prev => prev.map(b => b.brn_id === brnId ? { ...b, is_active: !isActive } : b))
      toast.success(isActive ? 'Branch marked inactive' : 'Branch activated')
    } else {
      toast.error('Failed to update status')
    }
  }

  const handleNext = () => {
    if (groupList.length > 0 && subList.length > 0 && branchList.length > 0) {
      navigate('/setup/masters')
    } else {
      toast.error('Please add at least one Group Company, Sub Company, and Branch before proceeding.')
    }
  }

  // Filtered lists
  const filteredGroups = gname.trim()
    ? groupList.filter(g => g.g_company_name?.toLowerCase().includes(gname.trim().toLowerCase()))
    : groupList
  const filteredSubs = sname.trim()
    ? subList.filter(s => s.s_company_name?.toLowerCase().includes(sname.trim().toLowerCase()))
    : subList
  const filteredBranches = branchName.trim()
    ? branchList.filter(b => b.branch_name?.toLowerCase().includes(branchName.trim().toLowerCase()))
    : branchList

  return (
    <div>
      <div className="setup-header">
        <h2>Company Setup</h2>
        <p>Set up your group companies, sub companies, and branches</p>
      </div>

      <div className="form-row" style={{ marginBottom: '2rem' }}>
        {/* Group Companies */}
        <div className="card">
          <h3>Group Companies</h3>
          <form onSubmit={addGroupCompany}>
            <div className="form-group">
              <input
                placeholder="Group CID (e.g. GC-0001)"
                value={gcidInput}
                onChange={e => { setGcidInput(e.target.value.toUpperCase()); setGcidDirty(true) }}
                required
              />
            </div>
            <div className="form-group">
              <input
                placeholder="Company Name"
                value={gname}
                onChange={e => setGname(e.target.value)}
                required
              />
            </div>
            <button type="submit" className="btn btn-primary">Add Group Company</button>
          </form>
          <div className="max-h-[300px] overflow-y-auto bg-white rounded-lg border border-gray-200 p-2">
            {filteredGroups.map(g => (
              <div
                key={g.g_cid}
                style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', padding: '0.75rem', borderBottom: '1px solid var(--color-gray-100)', opacity: g.is_active === false ? 0.65 : 1 }}
              >
                <span><strong>{g.g_cid}</strong> - {g.g_company_name}</span>
                {g.is_active === false && (
                  <span className="badge badge-warning">Inactive</span>
                )}
                <button className="btn btn-secondary btn-sm" onClick={() => toggleGroupActive(g.g_cid, g.is_active !== false)}>
                  {g.is_active === false ? 'Activate' : 'Deactivate'}
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Sub Companies */}
        <div className="card">
          <h3>Sub Companies</h3>
          <form onSubmit={addSubCompany}>
            <div className="form-group">
              <input
                placeholder="Sub CID (e.g. SC-0001)"
                value={scidInput}
                onChange={e => { setScidInput(e.target.value.toUpperCase()); setScidDirty(true) }}
                required
              />
            </div>
            <div className="form-group">
              <select
                value={selectedGcid}
                onChange={e => setSelectedGcid(e.target.value)}
                required
              >
                <option value="">Select Group Company</option>
                {groupList.filter(g => g.is_active !== false).map(g => (
                  <option key={g.g_cid} value={g.g_cid}>{g.g_cid} - {g.g_company_name}</option>
                ))}
              </select>
            </div>
            <div className="form-group"><input placeholder="Sub Company Name" value={sname} onChange={e => setSname(e.target.value)} required /></div>
            <div className="form-group"><input placeholder="Country" value={country} onChange={e => setCountry(e.target.value)} required /></div>
            <div className="form-group"><input placeholder="Address" value={address} onChange={e => setAddress(e.target.value)} required /></div>
            <div className="form-group"><input placeholder="State" value={stateVal} onChange={e => setStateVal(e.target.value)} required /></div>
            <div className="form-group"><input placeholder="PAN" value={pan} onChange={e => setPan(e.target.value)} required /></div>
            <div className="form-group"><input placeholder="TAN" value={tan} onChange={e => setTan(e.target.value)} required /></div>
            <button type="submit" className="btn btn-primary">Add Sub Company</button>
          </form>
          <div className="max-h-[300px] overflow-y-auto bg-white rounded-lg border border-gray-200 p-2">
            {filteredSubs.map(s => (
              <div
                key={s.s_cmp_id}
                style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', padding: '0.75rem', borderBottom: '1px solid var(--color-gray-100)', opacity: s.is_active === false ? 0.65 : 1 }}
              >
                <span><strong>{s.s_cmp_id}</strong> - {s.s_company_name}</span>
                {s.is_active === false && (
                  <span className="badge badge-warning">Inactive</span>
                )}
                <button className="btn btn-secondary btn-sm" onClick={() => toggleSubActive(s.s_cmp_id, s.is_active !== false)}>
                  {s.is_active === false ? 'Activate' : 'Deactivate'}
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Branches */}
        <div className="card">
          <h3>Branches</h3>
          <form onSubmit={addBranch}>
            <div className="form-group">
              <input
                placeholder="Branch ID (e.g. BR-0001)"
                value={brnIdInput}
                onChange={e => { setBrnIdInput(e.target.value.toUpperCase()); setBrnIdDirty(true) }}
              />
            </div>
            <div className="form-group">
              <input placeholder="Branch Name" value={branchName} onChange={e => setBranchName(e.target.value)} required />
            </div>
            <div className="form-group">
              <select value={branchScid} onChange={e => setBranchScid(e.target.value)} required>
                <option value="">Select Sub Company</option>
                {subList.filter(s => s.is_active !== false).map(s => (
                  <option key={s.s_cmp_id} value={s.s_cmp_id}>{s.s_cmp_id} - {s.s_company_name}</option>
                ))}
              </select>
            </div>
            <button type="submit" className="btn btn-primary">Add Branch</button>
          </form>
          <div className="max-h-[300px] overflow-y-auto bg-white rounded-lg border border-gray-200 p-2">
            {filteredBranches.map(b => (
              <div
                key={b.brn_id}
                style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', padding: '0.75rem', borderBottom: '1px solid var(--color-gray-100)', opacity: b.is_active === false ? 0.65 : 1 }}
              >
                <span>{b.brn_id} - {b.branch_name}</span>
                {b.is_active === false && (
                  <span className="badge badge-warning">Inactive</span>
                )}
                <button className="btn btn-secondary btn-sm" onClick={() => toggleBranchActive(b.brn_id, b.is_active !== false)}>
                  {b.is_active === false ? 'Activate' : 'Deactivate'}
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="flex justify-between pt-6" style={{ borderTop: '1px solid var(--color-gray-200)' }}>
        <button onClick={handleNext} className="btn btn-primary">Next: Masters Setup →</button>
      </div>
    </div>
  )
}
