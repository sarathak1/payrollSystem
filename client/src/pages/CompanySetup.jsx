import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useToast } from '../components/Toast'
import ConfirmDialog from '../components/ConfirmDialog'

export default function CompanySetup() {
  const navigate = useNavigate()
  const toast = useToast()
  const [confirmDelete, setConfirmDelete] = useState(null)
  
  // Group Company State
  const [gcid, setGcid] = useState('')
  const [gname, setGname] = useState('')
  const [groupList, setGroupList] = useState([])

  // Sub Company State
  const [scid, setScid] = useState('')
  const [selectedGcid, setSelectedGcid] = useState('')
  const [sname, setSname] = useState('')
  const [country, setCountry] = useState('')
  const [address, setAddress] = useState('')
  const [state, setState] = useState('')
  const [pan, setPan] = useState('')
  const [tan, setTan] = useState('')
  const [subList, setSubList] = useState([])

  // Branch State
  const [branchName, setBranchName] = useState('')
  const [branchScid, setBranchScid] = useState('')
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

  const addGroupCompany = async (e) => {
    e.preventDefault()
    const res = await fetch('/api/group-companies', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ g_cid: gcid, g_company_name: gname })
    })
    if (res.ok) {
      const r = await res.json()
      setGroupList(prev => [...prev, r])
      setGcid('')
      setGname('')
    }
  }

  const addSubCompany = async (e) => {
    e.preventDefault()
    const res = await fetch('/api/sub-companies', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ 
        s_cmp_id: scid, 
        g_cid: selectedGcid, 
        s_company_name: sname,
        country,
        address,
        state,
        pan,
        tan
      })
    })
    if (res.ok) {
      const r = await res.json()
      setSubList(prev => [...prev, r])
      setScid('')
      setSelectedGcid('')
      setSname('')
      setCountry('')
      setAddress('')
      setState('')
      setPan('')
      setTan('')
    }
  }

  const addBranch = async (e) => {
    e.preventDefault()
    const res = await fetch('/api/branches', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ branch_name: branchName, s_cid: branchScid })
    })
    if (res.ok) {
      const r = await res.json()
      setBranchList(prev => [...prev, r])
      setBranchName('')
      setBranchScid('')
    }
  }

  const deleteGroupCompany = (gcid) => {
    setConfirmDelete({ type: 'group', id: gcid, name: 'group company' })
  }

  const deleteSubCompany = (scid) => {
    setConfirmDelete({ type: 'sub', id: scid, name: 'sub company' })
  }

  const deleteBranch = (brnId) => {
    setConfirmDelete({ type: 'branch', id: brnId, name: 'branch' })
  }

  const handleConfirmDelete = async () => {
    if (!confirmDelete) return
    
    let res
    if (confirmDelete.type === 'group') {
      res = await fetch(`/api/group-companies/${confirmDelete.id}`, { method: 'DELETE' })
      if (res.ok) {
        setGroupList(prev => prev.filter(g => g.g_cid !== confirmDelete.id))
        toast.success('Group company deleted successfully')
      } else {
        toast.error('Failed to delete group company')
      }
    } else if (confirmDelete.type === 'sub') {
      res = await fetch(`/api/sub-companies/${confirmDelete.id}`, { method: 'DELETE' })
      if (res.ok) {
        setSubList(prev => prev.filter(s => s.s_cmp_id !== confirmDelete.id))
        toast.success('Sub company deleted successfully')
      } else {
        toast.error('Failed to delete sub company')
      }
    } else if (confirmDelete.type === 'branch') {
      res = await fetch(`/api/branches/${confirmDelete.id}`, { method: 'DELETE' })
      if (res.ok) {
        setBranchList(prev => prev.filter(b => b.brn_id !== confirmDelete.id))
        toast.success('Branch deleted successfully')
      } else {
        toast.error('Failed to delete branch')
      }
    }
    setConfirmDelete(null)
  }

  const handleNext = () => {
    if (groupList.length > 0 && subList.length > 0 && branchList.length > 0) {
      navigate('/setup/masters')
    } else {
      toast.error('Please add at least one Group Company, Sub Company, and Branch before proceeding.')
    }
  }

  return (
    <div className="setup-page">
      <div className="setup-header">
        <h2>Company Setup</h2>
        <p>Set up your group companies, sub companies, and branches</p>
      </div>

      <div className="setup-grid">
        {/* Group Companies */}
        <div className="setup-section">
          <h3>Group Companies</h3>
          <form onSubmit={addGroupCompany} className="setup-form">
            <input placeholder="Group CID" value={gcid} onChange={e => setGcid(e.target.value)} required />
            <input placeholder="Company Name" value={gname} onChange={e => setGname(e.target.value)} required />
            <button type="submit" className="btn btn-primary">Add Group Company</button>
          </form>
          <div className="list-container">
            {groupList.map(g => (
              <div key={g.g_cid} className="list-item">
                <span><strong>{g.g_cid}</strong> - {g.g_company_name}</span>
                <button className="btn-icon btn-icon-danger" onClick={() => deleteGroupCompany(g.g_cid)}>×</button>
              </div>
            ))}
          </div>
        </div>

        {/* Sub Companies */}
        <div className="setup-section">
          <h3>Sub Companies</h3>
          <form onSubmit={addSubCompany} className="setup-form">
            <input placeholder="Sub CID" value={scid} onChange={e => setScid(e.target.value)} required />
            <select value={selectedGcid} onChange={e => setSelectedGcid(e.target.value)} required>
              <option value="">Select Group Company</option>
              {groupList.map(g => (
                <option key={g.g_cid} value={g.g_cid}>{g.g_cid} - {g.g_company_name}</option>
              ))}
            </select>
            <input placeholder="Sub Company Name" value={sname} onChange={e => setSname(e.target.value)} required />
            <input placeholder="Country" value={country} onChange={e => setCountry(e.target.value)} required />
            <input placeholder="Address" value={address} onChange={e => setAddress(e.target.value)} required />
            <input placeholder="State" value={state} onChange={e => setState(e.target.value)} required />
            <input placeholder="PAN" value={pan} onChange={e => setPan(e.target.value)} required />
            <input placeholder="TAN" value={tan} onChange={e => setTan(e.target.value)} required />
            <button type="submit" className="btn btn-primary">Add Sub Company</button>
          </form>
          <div className="list-container">
            {subList.map(s => (
              <div key={s.s_cmp_id} className="list-item">
                <span><strong>{s.s_cmp_id}</strong> - {s.s_company_name}</span>
                <button className="btn-icon btn-icon-danger" onClick={() => deleteSubCompany(s.s_cmp_id)}>×</button>
              </div>
            ))}
          </div>
        </div>

        {/* Branches */}
        <div className="setup-section">
          <h3>Branches</h3>
          <form onSubmit={addBranch} className="setup-form">
            <input placeholder="Branch Name" value={branchName} onChange={e => setBranchName(e.target.value)} required />
            <select value={branchScid} onChange={e => setBranchScid(e.target.value)} required>
              <option value="">Select Sub Company</option>
              {subList.map(s => (
                <option key={s.s_cmp_id} value={s.s_cmp_id}>{s.s_cmp_id} - {s.s_company_name}</option>
              ))}
            </select>
            <button type="submit" className="btn btn-primary">Add Branch</button>
          </form>
          <div className="list-container">
            {branchList.map(b => (
              <div key={b.brn_id} className="list-item">
                <span>{b.branch_name}</span>
                <button className="btn-icon btn-icon-danger" onClick={() => deleteBranch(b.brn_id)}>×</button>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="wizard-actions">
        <button onClick={handleNext} className="btn btn-primary">Next: Masters Setup →</button>
      </div>

      <ConfirmDialog
        isOpen={!!confirmDelete}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={handleConfirmDelete}
        title="Confirm Delete"
        message={`Are you sure you want to delete this ${confirmDelete?.name}?`}
        variant="danger"
        confirmText="Delete"
      />
    </div>
  )
}
