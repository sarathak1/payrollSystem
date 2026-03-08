import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Calendar, DollarSign, Users, Settings } from 'lucide-react'

export default function Dashboard() {
  const navigate = useNavigate()
  const [groups, setGroups] = useState([])
  const [subCompanies, setSubCompanies] = useState([])
  const [branches, setBranches] = useState([])
  const [filterGroup, setFilterGroup] = useState('')
  const [filterSubCompany, setFilterSubCompany] = useState('')
  const [filterBranch, setFilterBranch] = useState('')

  useEffect(() => {
    const saved = JSON.parse(localStorage.getItem('screenFilters') || '{}')
    setFilterGroup(saved.g_cid || '')
    setFilterSubCompany(saved.s_cid || '')
    setFilterBranch(saved.brn_id ? String(saved.brn_id) : '')
    fetchFilterData()
  }, [])

  useEffect(() => {
    localStorage.setItem('screenFilters', JSON.stringify({
      g_cid: filterGroup || null,
      s_cid: filterSubCompany || null,
      brn_id: filterBranch ? parseInt(filterBranch) : null
    }))
  }, [filterGroup, filterSubCompany, filterBranch])

  const fetchFilterData = async () => {
    try {
      const [groupData, subData, branchData] = await Promise.all([
        fetch('/api/group-companies').then(r => r.json()),
        fetch('/api/sub-companies').then(r => r.json()),
        fetch('/api/branches').then(r => r.json())
      ])
      setGroups(Array.isArray(groupData) ? groupData : [])
      setSubCompanies(Array.isArray(subData) ? subData : [])
      setBranches(Array.isArray(branchData) ? branchData : [])
    } catch (err) {
      console.error('Error fetching filter data:', err)
    }
  }

  return (
    <div className="page-container">
      <div className="page-header">
        <h1>Dashboard</h1>
        <p>Welcome to your Payroll Management System</p>
      </div>

      <div className="filters-row">
        <select value={filterGroup} onChange={(e) => { setFilterGroup(e.target.value); setFilterSubCompany(''); setFilterBranch('') }}>
          <option value="">All Group Companies</option>
          {groups.map(g => (
            <option key={g.g_cid} value={g.g_cid}>{g.g_company_name}</option>
          ))}
        </select>
        <select value={filterSubCompany} onChange={(e) => { setFilterSubCompany(e.target.value); setFilterBranch('') }}>
          <option value="">All Sub Companies</option>
          {subCompanies
            .filter(sc => !filterGroup || sc.g_cid === filterGroup)
            .map(sc => (
              <option key={sc.s_cmp_id} value={sc.s_cmp_id}>{sc.s_company_name}</option>
            ))}
        </select>
        <select value={filterBranch} onChange={async (e) => {
          const val = e.target.value
          setFilterBranch(val)
          if (val) {
            try {
              const ctx = await fetch(`/api/filter-context?brn_id=${val}`).then(r => r.json())
              if (ctx.s_cid) setFilterSubCompany(ctx.s_cid)
              if (ctx.g_cid) setFilterGroup(ctx.g_cid)
            } catch {}
          }
        }}>
          <option value="">All Branches</option>
          {branches
            .filter(b => !filterSubCompany || b.s_cid === filterSubCompany)
            .map(b => (
              <option key={b.brn_id} value={b.brn_id}>{b.branch_name}</option>
            ))}
        </select>
      </div>
      
      <div className="dashboard-grid">
        <div className="dashboard-card" onClick={() => navigate('/attendance')}>
          <div className="dashboard-card-icon">
            <Calendar size={24} />
          </div>
          <h3>Attendance</h3>
          <p>Mark and manage employee attendance</p>
        </div>

        <div className="dashboard-card" onClick={() => navigate('/payroll')}>
          <div className="dashboard-card-icon">
            <DollarSign size={24} />
          </div>
          <h3>Payroll</h3>
          <p>Calculate and view payroll</p>
        </div>

        <div className="dashboard-card" onClick={() => navigate('/employees')}>
          <div className="dashboard-card-icon">
            <Users size={24} />
          </div>
          <h3>Employees</h3>
          <p>Manage employee records</p>
        </div>

        <div className="dashboard-card" onClick={() => navigate('/settings')}>
          <div className="dashboard-card-icon">
            <Settings size={24} />
          </div>
          <h3>Settings</h3>
          <p>System configuration</p>
        </div>
      </div>
    </div>
  )
}
