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

  // Reusable styles for the filter <select> (matches original .filters-row select)
  const selectClass =
    'w-full px-4 py-3 border border-gray-300 rounded-lg bg-white text-gray-900 text-[0.9375rem] appearance-none cursor-pointer focus:outline-none focus:border-blue-500 focus:shadow-[0_0_0_3px_var(--color-primary-50)]'

  return (
    <div className="max-w-[1400px] mx-auto">
      <div className="flex justify-between items-center mb-8 gap-4 flex-wrap">
        <div>
          <h1 className="text-gray-900 mb-0">Dashboard</h1>
          <p className="text-gray-600 text-[0.9375rem]">Welcome to your Payroll Management System</p>
        </div>
      </div>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-3 mb-6">
        <select
          value={filterGroup}
          onChange={(e) => { setFilterGroup(e.target.value); setFilterSubCompany(''); setFilterBranch('') }}
          className={selectClass}
          style={{
            backgroundImage:
              "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath fill='%236B7280' d='M6 9L1 4h10z'/%3E%3C/svg%3E\")",
            backgroundRepeat: 'no-repeat',
            backgroundPosition: 'right 0.75rem center',
            paddingRight: '2rem'
          }}
        >
          <option value="">All Group Companies</option>
          {groups.map(g => (
            <option key={g.g_cid} value={g.g_cid}>{g.g_company_name}</option>
          ))}
        </select>

        <select
          value={filterSubCompany}
          onChange={(e) => { setFilterSubCompany(e.target.value); setFilterBranch('') }}
          className={selectClass}
          style={{
            backgroundImage:
              "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath fill='%236B7280' d='M6 9L1 4h10z'/%3E%3C/svg%3E\")",
            backgroundRepeat: 'no-repeat',
            backgroundPosition: 'right 0.75rem center',
            paddingRight: '2rem'
          }}
        >
          <option value="">All Sub Companies</option>
          {subCompanies
            .filter(sc => !filterGroup || sc.g_cid === filterGroup)
            .map(sc => (
              <option key={sc.s_cmp_id} value={sc.s_cmp_id}>{sc.s_company_name}</option>
            ))}
        </select>

        <select
          value={filterBranch}
          onChange={async (e) => {
            const val = e.target.value
            setFilterBranch(val)
            if (val) {
              try {
                const ctx = await fetch(`/api/filter-context?brn_id=${val}`).then(r => r.json())
                if (ctx.s_cid) setFilterSubCompany(ctx.s_cid)
                if (ctx.g_cid) setFilterGroup(ctx.g_cid)
              } catch {}
            }
          }}
          className={selectClass}
          style={{
            backgroundImage:
              "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath fill='%236B7280' d='M6 9L1 4h10z'/%3E%3C/svg%3E\")",
            backgroundRepeat: 'no-repeat',
            backgroundPosition: 'right 0.75rem center',
            paddingRight: '2rem'
          }}
        >
          <option value="">All Branches</option>
          {branches
            .filter(b => !filterSubCompany || b.s_cid === filterSubCompany)
            .map(b => (
              <option key={b.brn_id} value={b.brn_id}>{b.branch_name}</option>
            ))}
        </select>
      </div>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(280px,1fr))] gap-6">
        <button
          type="button"
          onClick={() => navigate('/attendance')}
          className="bg-white p-6 rounded-xl border border-gray-200 cursor-pointer transition-all duration-200 text-left hover:-translate-y-1 hover:shadow-lg hover:border-blue-300"
        >
          <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center mb-4">
            <Calendar size={24} />
          </div>
          <h3 className="mb-2 text-gray-900">Attendance</h3>
          <p className="text-gray-600 text-sm m-0">Mark and manage employee attendance</p>
        </button>

        <button
          type="button"
          onClick={() => navigate('/payroll')}
          className="bg-white p-6 rounded-xl border border-gray-200 cursor-pointer transition-all duration-200 text-left hover:-translate-y-1 hover:shadow-lg hover:border-blue-300"
        >
          <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center mb-4">
            <DollarSign size={24} />
          </div>
          <h3 className="mb-2 text-gray-900">Payroll</h3>
          <p className="text-gray-600 text-sm m-0">Calculate and view payroll</p>
        </button>

        <button
          type="button"
          onClick={() => navigate('/employees')}
          className="bg-white p-6 rounded-xl border border-gray-200 cursor-pointer transition-all duration-200 text-left hover:-translate-y-1 hover:shadow-lg hover:border-blue-300"
        >
          <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center mb-4">
            <Users size={24} />
          </div>
          <h3 className="mb-2 text-gray-900">Employees</h3>
          <p className="text-gray-600 text-sm m-0">Manage employee records</p>
        </button>

        <button
          type="button"
          onClick={() => navigate('/settings')}
          className="bg-white p-6 rounded-xl border border-gray-200 cursor-pointer transition-all duration-200 text-left hover:-translate-y-1 hover:shadow-lg hover:border-blue-300"
        >
          <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center mb-4">
            <Settings size={24} />
          </div>
          <h3 className="mb-2 text-gray-900">Settings</h3>
          <p className="text-gray-600 text-sm m-0">System configuration</p>
        </button>
      </div>
    </div>
  )
}
