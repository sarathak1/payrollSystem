import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, Edit, Trash2, Building2, MapPin, Users, Clock, DollarSign, Briefcase, Home } from 'lucide-react'
import { useToast } from '../components/Toast'
import ConfirmDialog from '../components/ConfirmDialog'

export default function Settings() {
  const navigate = useNavigate()
  const toast = useToast()
  const [activeTab, setActiveTab] = useState('groups')
  const [confirmDelete, setConfirmDelete] = useState(null)

  // Group Company State
  const [groupName, setGroupName] = useState('')
  const [groupList, setGroupList] = useState([])
  const [editingGroup, setEditingGroup] = useState(null)

  // Sub Company State
  const [subCompanyName, setSubCompanyName] = useState('')
  const [subGroupId, setSubGroupId] = useState('')
  const [subCompanyList, setSubCompanyList] = useState([])
  const [editingSub, setEditingSub] = useState(null)

  // Department State
  const [deptName, setDeptName] = useState('')
  const [deptList, setDeptList] = useState([])
  const [editingDept, setEditingDept] = useState(null)

  // Designation State
  const [desigName, setDesigName] = useState('')
  const [deptId, setDeptId] = useState('')
  const [desigList, setDesigList] = useState([])
  const [editingDesig, setEditingDesig] = useState(null)

  // Shift State
  const [shiftName, setShiftName] = useState('')
  const [startTime, setStartTime] = useState('')
  const [endTime, setEndTime] = useState('')
  const [minHrsHalfDay, setMinHrsHalfDay] = useState('')
  const [minHrsFullDay, setMinHrsFullDay] = useState('')
  const [shiftList, setShiftList] = useState([])
  const [editingShift, setEditingShift] = useState(null)

  // Pay Head State
  const [headName, setHeadName] = useState('')
  const [headType, setHeadType] = useState('Earning')
  const [payHeadList, setPayHeadList] = useState([])
  const [editingPayHead, setEditingPayHead] = useState(null)

  // Branch State
  const [branchName, setBranchName] = useState('')
  const [branchScid, setBranchScid] = useState('')
  const [branchList, setBranchList] = useState([])
  const [editingBranch, setEditingBranch] = useState(null)
  const [subCompanies, setSubCompanies] = useState([])

  useEffect(() => {
    fetchData()
  }, [])

  const fetchData = async () => {
    try {
      const [groups, subs, depts, desigs, shifts, payHeads, branches] = await Promise.all([
        fetch('/api/group-companies').then(r => r.json()),
        fetch('/api/sub-companies').then(r => r.json()),
        fetch('/api/departments').then(r => r.json()),
        fetch('/api/designations').then(r => r.json()),
        fetch('/api/shift-timings').then(r => r.json()),
        fetch('/api/pay-heads').then(r => r.json()),
        fetch('/api/branches').then(r => r.json())
      ])
      setGroupList(Array.isArray(groups) ? groups : [])
      setSubCompanyList(Array.isArray(subs) ? subs : [])
      setSubCompanies(Array.isArray(subs) ? subs : [])
      setDeptList(Array.isArray(depts) ? depts : [])
      setDesigList(Array.isArray(desigs) ? desigs : [])
      setShiftList(Array.isArray(shifts) ? shifts : [])
      setPayHeadList(Array.isArray(payHeads) ? payHeads : [])
      setBranchList(Array.isArray(branches) ? branches : [])
    } catch (err) {
      console.error('Error fetching data:', err)
      toast.error('Failed to load settings data')
    }
  }

  // Group Company Functions
  const addGroup = async (e) => {
    e.preventDefault()
    const res = await fetch('/api/group-companies', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ grp_company_name: groupName })
    })
    if (res.ok) {
      const r = await res.json()
      setGroupList(prev => [...prev, r])
      setGroupName('')
      toast.success('Group company added successfully')
    } else {
      toast.error('Failed to add group company')
    }
  }

  const updateGroup = async (e) => {
    e.preventDefault()
    if (!editingGroup) return
    const res = await fetch(`/api/group-companies/${editingGroup.grp_id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ grp_company_name: groupName })
    })
    if (res.ok) {
      const r = await res.json()
      setGroupList(prev => prev.map(g => g.grp_id === editingGroup.grp_id ? r : g))
      setGroupName('')
      setEditingGroup(null)
      toast.success('Group company updated successfully')
    } else {
      toast.error('Failed to update group company')
    }
  }

  const deleteGroup = (grpId) => {
    setConfirmDelete({ type: 'group', id: grpId })
  }

  const handleConfirmDeleteGroup = async () => {
    const grpId = confirmDelete.id
    const res = await fetch(`/api/group-companies/${grpId}`, { method: 'DELETE' })
    if (res.ok) {
      setGroupList(prev => prev.filter(g => g.grp_id !== grpId))
      toast.success('Group company deleted successfully')
    } else {
      toast.error('Failed to delete group company')
    }
    setConfirmDelete(null)
  }

  const startEditGroup = (group) => {
    setEditingGroup(group)
    setGroupName(group.grp_company_name)
  }

  const cancelEditGroup = () => {
    setEditingGroup(null)
    setGroupName('')
  }

  // Sub Company Functions
  const addSubCompany = async (e) => {
    e.preventDefault()
    const res = await fetch('/api/sub-companies', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ s_company_name: subCompanyName, grp_id: parseInt(subGroupId) })
    })
    if (res.ok) {
      const r = await res.json()
      setSubCompanyList(prev => [...prev, r])
      setSubCompanies(prev => [...prev, r])
      setSubCompanyName('')
      setSubGroupId('')
      toast.success('Sub company added successfully')
    } else {
      toast.error('Failed to add sub company')
    }
  }

  const updateSubCompany = async (e) => {
    e.preventDefault()
    if (!editingSub) return
    const res = await fetch(`/api/sub-companies/${editingSub.s_cmp_id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ s_company_name: subCompanyName, grp_id: parseInt(subGroupId) })
    })
    if (res.ok) {
      const r = await res.json()
      setSubCompanyList(prev => prev.map(s => s.s_cmp_id === editingSub.s_cmp_id ? r : s))
      setSubCompanies(prev => prev.map(s => s.s_cmp_id === editingSub.s_cmp_id ? r : s))
      setSubCompanyName('')
      setSubGroupId('')
      setEditingSub(null)
      toast.success('Sub company updated successfully')
    } else {
      toast.error('Failed to update sub company')
    }
  }

  const deleteSubCompany = (scmpId) => {
    setConfirmDelete({ type: 'subcompany', id: scmpId })
  }

  const handleConfirmDeleteSubCompany = async () => {
    const scmpId = confirmDelete.id
    const res = await fetch(`/api/sub-companies/${scmpId}`, { method: 'DELETE' })
    if (res.ok) {
      setSubCompanyList(prev => prev.filter(s => s.s_cmp_id !== scmpId))
      setSubCompanies(prev => prev.filter(s => s.s_cmp_id !== scmpId))
      toast.success('Sub company deleted successfully')
    } else {
      toast.error('Failed to delete sub company')
    }
    setConfirmDelete(null)
  }

  const startEditSub = (sub) => {
    setEditingSub(sub)
    setSubCompanyName(sub.s_company_name)
    setSubGroupId(sub.grp_id.toString())
  }

  const cancelEditSub = () => {
    setEditingSub(null)
    setSubCompanyName('')
    setSubGroupId('')
  }

  // Department Functions
  const addDepartment = async (e) => {
    e.preventDefault()
    const res = await fetch('/api/departments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dept_name: deptName })
    })
    if (res.ok) {
      const r = await res.json()
      setDeptList(prev => [...prev, r])
      setDeptName('')
      toast.success('Department added successfully')
    } else {
      toast.error('Failed to add department')
    }
  }

  const updateDepartment = async (e) => {
    e.preventDefault()
    if (!editingDept) return
    const res = await fetch(`/api/departments/${editingDept.dept_id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dept_name: deptName })
    })
    if (res.ok) {
      const r = await res.json()
      setDeptList(prev => prev.map(d => d.dept_id === editingDept.dept_id ? r : d))
      setDeptName('')
      setEditingDept(null)
      toast.success('Department updated successfully')
    } else {
      toast.error('Failed to update department')
    }
  }

  const deleteDepartment = (deptId) => {
    setConfirmDelete({ type: 'department', id: deptId })
  }

  const handleConfirmDeleteDepartment = async () => {
    const deptId = confirmDelete.id
    const res = await fetch(`/api/departments/${deptId}`, { method: 'DELETE' })
    if (res.ok) {
      setDeptList(prev => prev.filter(d => d.dept_id !== deptId))
      toast.success('Department deleted successfully')
    } else {
      toast.error('Failed to delete department')
    }
    setConfirmDelete(null)
  }

  const startEditDept = (dept) => {
    setEditingDept(dept)
    setDeptName(dept.dept_name)
  }

  const cancelEditDept = () => {
    setEditingDept(null)
    setDeptName('')
  }

  const addDesignation = async (e) => {
    e.preventDefault()
    const res = await fetch('/api/designations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ desig_name: desigName, dept_id: parseInt(deptId) })
    })
    if (res.ok) {
      const r = await res.json()
      setDesigList(prev => [...prev, r])
      setDesigName('')
      setDeptId('')
      toast.success('Designation added successfully')
    } else {
      toast.error('Failed to add designation')
    }
  }

  const updateDesignation = async (e) => {
    e.preventDefault()
    if (!editingDesig) return
    const res = await fetch(`/api/designations/${editingDesig.desig_id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ desig_name: desigName, dept_id: parseInt(deptId) })
    })
    if (res.ok) {
      const r = await res.json()
      setDesigList(prev => prev.map(d => d.desig_id === editingDesig.desig_id ? r : d))
      setDesigName('')
      setDeptId('')
      setEditingDesig(null)
      toast.success('Designation updated successfully')
    } else {
      toast.error('Failed to update designation')
    }
  }

  const deleteDesignation = (desigId) => {
    setConfirmDelete({ type: 'designation', id: desigId })
  }

  const handleConfirmDeleteDesignation = async () => {
    const desigId = confirmDelete.id
    const res = await fetch(`/api/designations/${desigId}`, { method: 'DELETE' })
    if (res.ok) {
      setDesigList(prev => prev.filter(d => d.desig_id !== desigId))
      toast.success('Designation deleted successfully')
    } else {
      toast.error('Failed to delete designation')
    }
    setConfirmDelete(null)
  }

  const startEditDesig = (desig) => {
    setEditingDesig(desig)
    setDesigName(desig.desig_name)
    setDeptId(desig.dept_id.toString())
  }

  const cancelEditDesig = () => {
    setEditingDesig(null)
    setDesigName('')
    setDeptId('')
  }

  const addShift = async (e) => {
    e.preventDefault()
    const res = await fetch('/api/shift-timings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        shift_name: shiftName,
        start_time: startTime,
        end_time: endTime,
        min_hrs_half_day: parseFloat(minHrsHalfDay),
        min_hrs_full_day: parseFloat(minHrsFullDay)
      })
    })
    if (res.ok) {
      const r = await res.json()
      setShiftList(prev => [...prev, r])
      setShiftName('')
      setStartTime('')
      setEndTime('')
      setMinHrsHalfDay('')
      setMinHrsFullDay('')
      toast.success('Shift added successfully')
    } else {
      toast.error('Failed to add shift')
    }
  }

  const updateShift = async (e) => {
    e.preventDefault()
    if (!editingShift) return
    const res = await fetch(`/api/shift-timings/${editingShift.shift_id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        shift_name: shiftName,
        start_time: startTime,
        end_time: endTime,
        min_hrs_half_day: parseFloat(minHrsHalfDay),
        min_hrs_full_day: parseFloat(minHrsFullDay)
      })
    })
    if (res.ok) {
      const r = await res.json()
      setShiftList(prev => prev.map(s => s.shift_id === editingShift.shift_id ? r : s))
      setShiftName('')
      setStartTime('')
      setEndTime('')
      setMinHrsHalfDay('')
      setMinHrsFullDay('')
      setEditingShift(null)
      toast.success('Shift updated successfully')
    } else {
      toast.error('Failed to update shift')
    }
  }

  const deleteShift = (shiftId) => {
    setConfirmDelete({ type: 'shift', id: shiftId })
  }

  const handleConfirmDeleteShift = async () => {
    const shiftId = confirmDelete.id
    const res = await fetch(`/api/shift-timings/${shiftId}`, { method: 'DELETE' })
    if (res.ok) {
      setShiftList(prev => prev.filter(s => s.shift_id !== shiftId))
      toast.success('Shift deleted successfully')
    } else {
      toast.error('Failed to delete shift')
    }
    setConfirmDelete(null)
  }

  const startEditShift = (shift) => {
    setEditingShift(shift)
    setShiftName(shift.shift_name)
    setStartTime(formatTime(shift.start_time))
    setEndTime(formatTime(shift.end_time))
    setMinHrsHalfDay(shift.min_hrs_half_day.toString())
    setMinHrsFullDay(shift.min_hrs_full_day.toString())
  }

  const cancelEditShift = () => {
    setEditingShift(null)
    setShiftName('')
    setStartTime('')
    setEndTime('')
    setMinHrsHalfDay('')
    setMinHrsFullDay('')
  }

  const addPayHead = async (e) => {
    e.preventDefault()
    const res = await fetch('/api/pay-heads', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ head_name: headName, head_type: headType })
    })
    if (res.ok) {
      const r = await res.json()
      setPayHeadList(prev => [...prev, r])
      setHeadName('')
      setHeadType('Earning')
      toast.success('Pay head added successfully')
    } else {
      toast.error('Failed to add pay head')
    }
  }

  const updatePayHead = async (e) => {
    e.preventDefault()
    if (!editingPayHead) return
    const res = await fetch(`/api/pay-heads/${editingPayHead.pay_id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ head_name: headName, head_type: headType })
    })
    if (res.ok) {
      const r = await res.json()
      setPayHeadList(prev => prev.map(p => p.pay_id === editingPayHead.pay_id ? r : p))
      setHeadName('')
      setHeadType('Earning')
      setEditingPayHead(null)
      toast.success('Pay head updated successfully')
    } else {
      toast.error('Failed to update pay head')
    }
  }

  const deletePayHead = (payId) => {
    setConfirmDelete({ type: 'payhead', id: payId })
  }

  const handleConfirmDeletePayHead = async () => {
    const payId = confirmDelete.id
    const res = await fetch(`/api/pay-heads/${payId}`, { method: 'DELETE' })
    if (res.ok) {
      setPayHeadList(prev => prev.filter(p => p.pay_id !== payId))
      toast.success('Pay head deleted successfully')
    } else {
      toast.error('Failed to delete pay head')
    }
    setConfirmDelete(null)
  }

  const startEditPayHead = (payhead) => {
    setEditingPayHead(payhead)
    setHeadName(payhead.head_name)
    setHeadType(payhead.head_type)
  }

  const cancelEditPayHead = () => {
    setEditingPayHead(null)
    setHeadName('')
    setHeadType('Earning')
  }

  const formatTime = (dateTime) => {
    if (!dateTime) return ''
    return dateTime.slice(11, 16)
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
      toast.success('Branch added successfully')
    } else {
      toast.error('Failed to add branch')
    }
  }

  const updateBranch = async (e) => {
    e.preventDefault()
    if (!editingBranch) return
    const res = await fetch(`/api/branches/${editingBranch.brn_id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ branch_name: branchName, s_cid: branchScid })
    })
    if (res.ok) {
      const r = await res.json()
      setBranchList(prev => prev.map(b => b.brn_id === editingBranch.brn_id ? r : b))
      setBranchName('')
      setBranchScid('')
      setEditingBranch(null)
      toast.success('Branch updated successfully')
    } else {
      toast.error('Failed to update branch')
    }
  }

  const deleteBranch = (brnId) => {
    setConfirmDelete({ type: 'branch', id: brnId })
  }

  const handleConfirmDeleteBranch = async () => {
    const brnId = confirmDelete.id
    const res = await fetch(`/api/branches/${brnId}`, { method: 'DELETE' })
    if (res.ok) {
      setBranchList(prev => prev.filter(b => b.brn_id !== brnId))
      toast.success('Branch deleted successfully')
    } else {
      toast.error('Failed to delete branch')
    }
    setConfirmDelete(null)
  }

  const startEditBranch = (branch) => {
    setEditingBranch(branch)
    setBranchName(branch.branch_name)
    setBranchScid(branch.s_cid.toString())
  }

  const cancelEditBranch = () => {
    setEditingBranch(null)
    setBranchName('')
    setBranchScid('')
  }

  // Central confirm delete handler
  const handleConfirmDelete = async () => {
    if (!confirmDelete) return
    switch (confirmDelete.type) {
      case 'group': return handleConfirmDeleteGroup()
      case 'subcompany': return handleConfirmDeleteSubCompany()
      case 'department': return handleConfirmDeleteDepartment()
      case 'designation': return handleConfirmDeleteDesignation()
      case 'shift': return handleConfirmDeleteShift()
      case 'payhead': return handleConfirmDeletePayHead()
      case 'branch': return handleConfirmDeleteBranch()
      default: setConfirmDelete(null)
    }
  }

  return (
    <div className="page-container">
      <div className="page-header">
        <h1>Settings & Masters</h1>
      </div>

      <div className="tabs">
        <button 
          className={`tab ${activeTab === 'groups' ? 'active' : ''}`}
          onClick={() => setActiveTab('groups')}
        >
          <Building2 size={18} />
          <span>Group Companies</span>
        </button>
        <button 
          className={`tab ${activeTab === 'subcompanies' ? 'active' : ''}`}
          onClick={() => setActiveTab('subcompanies')}
        >
          <Home size={18} />
          <span>Sub Companies</span>
        </button>
        <button 
          className={`tab ${activeTab === 'branches' ? 'active' : ''}`}
          onClick={() => setActiveTab('branches')}
        >
          <MapPin size={18} />
          <span>Branches</span>
        </button>
        <button 
          className={`tab ${activeTab === 'departments' ? 'active' : ''}`}
          onClick={() => setActiveTab('departments')}
        >
          <Briefcase size={18} />
          <span>Departments</span>
        </button>
        <button 
          className={`tab ${activeTab === 'designations' ? 'active' : ''}`}
          onClick={() => setActiveTab('designations')}
        >
          <Users size={18} />
          <span>Designations</span>
        </button>
        <button 
          className={`tab ${activeTab === 'shifts' ? 'active' : ''}`}
          onClick={() => setActiveTab('shifts')}
        >
          <Clock size={18} />
          <span>Shift Timings</span>
        </button>
        <button 
          className={`tab ${activeTab === 'payheads' ? 'active' : ''}`}
          onClick={() => setActiveTab('payheads')}
        >
          <DollarSign size={18} />
          <span>Pay Heads</span>
        </button>
      </div>

      <div className="tab-content">
        {activeTab === 'groups' && (
          <div className="settings-section">
            <h2>Group Companies</h2>
            <form onSubmit={editingGroup ? updateGroup : addGroup} className="inline-form">
              <input 
                placeholder="Group Company Name" 
                value={groupName} 
                onChange={e => setGroupName(e.target.value)} 
                required 
              />
              <div className="inline-form-actions">
                <button type="submit" className="btn btn-primary">
                  {editingGroup ? 'Update' : 'Add'} Group
                </button>
                {editingGroup && (
                  <button type="button" onClick={cancelEditGroup} className="btn btn-secondary">Cancel</button>
                )}
              </div>
            </form>
            <div className="items-grid">
              {groupList.length === 0 ? (
                <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '2rem', color: 'var(--gray-500)' }}>
                  No group companies added yet
                </div>
              ) : (
                groupList.map(g => (
                  <div key={g.grp_id} className="item-card">
                    <span>{g.grp_company_name || 'Unnamed Group'}</span>
                    <div className="item-actions">
                      <button className="btn-icon" onClick={() => startEditGroup(g)} title="Edit">
                        <Edit size={16} />
                      </button>
                      <button className="btn-icon btn-icon-danger" onClick={() => deleteGroup(g.grp_id)} title="Delete">
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {activeTab === 'subcompanies' && (
          <div className="settings-section">
            <h2>Sub Companies</h2>
            <form onSubmit={editingSub ? updateSubCompany : addSubCompany} className="inline-form">
              <input 
                placeholder="Sub Company Name" 
                value={subCompanyName} 
                onChange={e => setSubCompanyName(e.target.value)} 
                required 
              />
              <select value={subGroupId} onChange={e => setSubGroupId(e.target.value)} required>
                <option value="">Select Group Company</option>
                {groupList.map(g => (
                  <option key={g.grp_id} value={g.grp_id}>{g.grp_company_name}</option>
                ))}
              </select>
              <div className="inline-form-actions">
                <button type="submit" className="btn btn-primary">
                  {editingSub ? 'Update' : 'Add'} Sub Company
                </button>
                {editingSub && (
                  <button type="button" onClick={cancelEditSub} className="btn btn-secondary">Cancel</button>
                )}
              </div>
            </form>
            <div className="items-grid">
              {subCompanyList.map(s => {
                const groupCompany = groupList.find(g => g.grp_id === s.grp_id);
                return (
                  <div key={s.s_cmp_id} className="item-card">
                    <span>{s.s_company_name} - {groupCompany?.grp_company_name || 'N/A'}</span>
                    <div className="item-actions">
                      <button className="btn-icon" onClick={() => startEditSub(s)} title="Edit">
                        <Edit size={16} />
                      </button>
                      <button className="btn-icon btn-icon-danger" onClick={() => deleteSubCompany(s.s_cmp_id)} title="Delete">
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === 'branches' && (
          <div className="settings-section">
            <h2>Branches</h2>
            <form onSubmit={editingBranch ? updateBranch : addBranch} className="inline-form">
              <input 
                placeholder="Branch Name" 
                value={branchName} 
                onChange={e => setBranchName(e.target.value)} 
                required 
              />
              <select value={branchScid} onChange={e => setBranchScid(e.target.value)} required>
                <option value="">Select Sub Company</option>
                {subCompanies.map(sc => (
                  <option key={sc.s_cmp_id} value={sc.s_cmp_id}>{sc.s_company_name}</option>
                ))}
              </select>
              <div className="inline-form-actions">
                <button type="submit" className="btn btn-primary">
                  {editingBranch ? 'Update' : 'Add'} Branch
                </button>
                {editingBranch && (
                  <button type="button" onClick={cancelEditBranch} className="btn btn-secondary">Cancel</button>
                )}
              </div>
            </form>
            <div className="items-grid">
              {branchList.map(b => (
                <div key={b.brn_id} className="item-card">
                  <span>{b.branch_name} - {b.subCompany?.s_company_name || 'N/A'}</span>
                  <div className="item-actions">
                    <button className="btn-icon" onClick={() => startEditBranch(b)} title="Edit">
                      <Edit size={16} />
                    </button>
                    <button className="btn-icon btn-icon-danger" onClick={() => deleteBranch(b.brn_id)} title="Delete">
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'departments' && (
          <div className="settings-section">
            <h2>Departments</h2>
            <form onSubmit={editingDept ? updateDepartment : addDepartment} className="inline-form">
              <input 
                placeholder="Department Name" 
                value={deptName} 
                onChange={e => setDeptName(e.target.value)} 
                required 
              />
              <div className="inline-form-actions">
                <button type="submit" className="btn btn-primary">
                  {editingDept ? 'Update' : 'Add'} Department
                </button>
                {editingDept && (
                  <button type="button" onClick={cancelEditDept} className="btn btn-secondary">Cancel</button>
                )}
              </div>
            </form>
            <div className="items-grid">
              {deptList.map(d => (
                <div key={d.dept_id} className="item-card">
                  <span>{d.dept_name}</span>
                  <div className="item-actions">
                    <button className="btn-icon" onClick={() => startEditDept(d)} title="Edit">
                      <Edit size={16} />
                    </button>
                    <button className="btn-icon btn-icon-danger" onClick={() => deleteDepartment(d.dept_id)} title="Delete">
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'designations' && (
          <div className="settings-section">
            <h2>Designations</h2>
            <form onSubmit={editingDesig ? updateDesignation : addDesignation} className="inline-form">
              <input 
                placeholder="Designation Name" 
                value={desigName} 
                onChange={e => setDesigName(e.target.value)} 
                required 
              />
              <select value={deptId} onChange={e => setDeptId(e.target.value)} required>
                <option value="">Select Department</option>
                {deptList.map(d => (
                  <option key={d.dept_id} value={d.dept_id}>{d.dept_name}</option>
                ))}
              </select>
              <div className="inline-form-actions">
                <button type="submit" className="btn btn-primary">
                  {editingDesig ? 'Update' : 'Add'} Designation
                </button>
                {editingDesig && (
                  <button type="button" onClick={cancelEditDesig} className="btn btn-secondary">Cancel</button>
                )}
              </div>
            </form>
            <div className="items-grid">
              {desigList.map(d => (
                <div key={d.desig_id} className="item-card">
                  <span>{d.desig_name} - {d.department?.dept_name || 'N/A'}</span>
                  <div className="item-actions">
                    <button className="btn-icon" onClick={() => startEditDesig(d)} title="Edit">
                      <Edit size={16} />
                    </button>
                    <button className="btn-icon btn-icon-danger" onClick={() => deleteDesignation(d.desig_id)} title="Delete">
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'shifts' && (
          <div className="settings-section">
            <h2>Shift Timings</h2>
            <form onSubmit={editingShift ? updateShift : addShift} className="shift-form">
              <input 
                placeholder="Shift Name" 
                value={shiftName} 
                onChange={e => setShiftName(e.target.value)} 
                required 
              />
              <input 
                type="time" 
                value={startTime} 
                onChange={e => setStartTime(e.target.value)} 
                required 
              />
              <input 
                type="time" 
                value={endTime} 
                onChange={e => setEndTime(e.target.value)} 
                required 
              />
              <input 
                type="number" 
                step="0.5" 
                placeholder="Min Hrs Half Day" 
                value={minHrsHalfDay} 
                onChange={e => setMinHrsHalfDay(e.target.value)} 
                required 
              />
              <input 
                type="number" 
                step="0.5" 
                placeholder="Min Hrs Full Day" 
                value={minHrsFullDay} 
                onChange={e => setMinHrsFullDay(e.target.value)} 
                required 
              />
              <div className="inline-form-actions">
                <button type="submit" className="btn btn-primary">
                  {editingShift ? 'Update' : 'Add'} Shift
                </button>
                {editingShift && (
                  <button type="button" onClick={cancelEditShift} className="btn btn-secondary">Cancel</button>
                )}
              </div>
            </form>
            <div className="items-grid">
              {shiftList.map(s => (
                <div key={s.shift_id} className="item-card">
                  <span>{s.shift_name} ({formatTime(s.start_time)} - {formatTime(s.end_time)})</span>
                  <div className="item-actions">
                    <button className="btn-icon" onClick={() => startEditShift(s)} title="Edit">
                      <Edit size={16} />
                    </button>
                    <button className="btn-icon btn-icon-danger" onClick={() => deleteShift(s.shift_id)} title="Delete">
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'payheads' && (
          <div className="settings-section">
            <h2>Pay Heads</h2>
            <form onSubmit={editingPayHead ? updatePayHead : addPayHead} className="inline-form">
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
              <div className="inline-form-actions">
                <button type="submit" className="btn btn-primary">
                  {editingPayHead ? 'Update' : 'Add'} Pay Head
                </button>
                {editingPayHead && (
                  <button type="button" onClick={cancelEditPayHead} className="btn btn-secondary">Cancel</button>
                )}
              </div>
            </form>
            <div className="items-grid">
              {payHeadList.map(p => (
                <div key={p.pay_id} className="item-card">
                  <span>{p.head_name} ({p.head_type})</span>
                  <div className="item-actions">
                    <button className="btn-icon" onClick={() => startEditPayHead(p)} title="Edit">
                      <Edit size={16} />
                    </button>
                    <button className="btn-icon btn-icon-danger" onClick={() => deletePayHead(p.pay_id)} title="Delete">
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <ConfirmDialog
        isOpen={!!confirmDelete}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={handleConfirmDelete}
        title="Confirm Delete"
        message={`Are you sure you want to delete this ${confirmDelete?.type}?`}
        variant="danger"
        confirmText="Delete"
      />
    </div>
  )
}
