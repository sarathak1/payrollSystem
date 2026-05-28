import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, Edit, Trash2, Building2, MapPin, Users, Clock, DollarSign, Briefcase, Home, Calendar, ListChecks, Code, Shield, Sliders } from 'lucide-react'
import { useToast } from '../components/Toast'
import ConfirmDialog from '../components/ConfirmDialog'

export default function Settings() {
  const navigate = useNavigate()
  const toast = useToast()
  const [activeTab, setActiveTab] = useState('groups')
  const [confirmDelete, setConfirmDelete] = useState(null)

  // Group Company State
  const [groupName, setGroupName] = useState('')
  const [groupCid, setGroupCid] = useState('')
  const [groupList, setGroupList] = useState([])
  const [editingGroup, setEditingGroup] = useState(null)

  // Sub Company State
  const [subCompanyId, setSubCompanyId] = useState('')
  const [subCompanyName, setSubCompanyName] = useState('')
  const [subGroupCid, setSubGroupCid] = useState('')
  const [subEmpPrefix, setSubEmpPrefix] = useState('')
  const [subEmpSuffix, setSubEmpSuffix] = useState('')
  const [subComPrefix, setSubComPrefix] = useState('')
  const [subComSuffix, setSubComSuffix] = useState('')
  const [subEmpIdStart, setSubEmpIdStart] = useState('')
  const [subCompanyList, setSubCompanyList] = useState([])
  const [editingSub, setEditingSub] = useState(null)

  // Department State
  const [deptName, setDeptName] = useState('')
  const [deptIdInput, setDeptIdInput] = useState('')
  const [deptIdDirty, setDeptIdDirty] = useState(false)
  const [deptList, setDeptList] = useState([])
  const [editingDept, setEditingDept] = useState(null)

  // Designation State
  const [desigName, setDesigName] = useState('')
  const [deptId, setDeptId] = useState('')
  const [desigIdInput, setDesigIdInput] = useState('')
  const [desigIdDirty, setDesigIdDirty] = useState(false)
  const [desigList, setDesigList] = useState([])
  const [editingDesig, setEditingDesig] = useState(null)

  // Shift State
  const [shiftName, setShiftName] = useState('')
  const [shiftIdInput, setShiftIdInput] = useState('')
  const [shiftIdDirty, setShiftIdDirty] = useState(false)
  const [startTime, setStartTime] = useState('')
  const [endTime, setEndTime] = useState('')
  const [minHrsHalfDay, setMinHrsHalfDay] = useState('')
  const [minHrsFullDay, setMinHrsFullDay] = useState('')
  const [lateAllowedMinutes, setLateAllowedMinutes] = useState('')
  const [shiftList, setShiftList] = useState([])
  const [editingShift, setEditingShift] = useState(null)

  // Pay Head State
  const [headName, setHeadName] = useState('')
  const [headType, setHeadType] = useState('Earning')
  const [headCodeInput, setHeadCodeInput] = useState('')
  const [headCodeDirty, setHeadCodeDirty] = useState(false)
  const [payHeadList, setPayHeadList] = useState([])
  const [editingPayHead, setEditingPayHead] = useState(null)

  // Branch State
  const [branchName, setBranchName] = useState('')
  const [branchScid, setBranchScid] = useState('')
  const [branchList, setBranchList] = useState([])
  const [editingBranch, setEditingBranch] = useState(null)
  const [subCompanies, setSubCompanies] = useState([])

  // Leave Types State
  const [leaveTypeName, setLeaveTypeName] = useState('')
  const [leaveTypeCode, setLeaveTypeCode] = useState('')
  const [leaveTypePaid, setLeaveTypePaid] = useState(false)
  const [leaveTypeLimit, setLeaveTypeLimit] = useState('')
  const [leaveTypeSubCid, setLeaveTypeSubCid] = useState('')
  const [leaveTypeList, setLeaveTypeList] = useState([])
  const [editingLeaveType, setEditingLeaveType] = useState(null)

  // Holiday State
  const [holidayDate, setHolidayDate] = useState('')
  const [holidayName, setHolidayName] = useState('')
  const [holidayPaid, setHolidayPaid] = useState(true)
  const [holidayGroupId, setHolidayGroupId] = useState('')
  const [holidayList, setHolidayList] = useState([])
  const [editingHoliday, setEditingHoliday] = useState(null)

  // Payroll Rule State
  const [ruleName, setRuleName] = useState('')
  const [ruleExpression, setRuleExpression] = useState('')
  const [ruleCondition, setRuleCondition] = useState('')
  const [ruleTargetPayId, setRuleTargetPayId] = useState('')
  const [ruleSubCid, setRuleSubCid] = useState('')
  const [ruleList, setRuleList] = useState([])
  const [editingRule, setEditingRule] = useState(null)
  const [ruleActive, setRuleActive] = useState(true)

  // Attendance Default Setting
  const [attendanceDefault, setAttendanceDefault] = useState('Present')

  // Role/User State
  const [roleList, setRoleList] = useState([])
  const [userList, setUserList] = useState([])
  const [newUserName, setNewUserName] = useState('')
  const [newUserPassword, setNewUserPassword] = useState('')
  const [newUserRoleId, setNewUserRoleId] = useState('')
  const [newUserGroupId, setNewUserGroupId] = useState('')
  const [newUserSubCid, setNewUserSubCid] = useState('')
  const [newUserBranchId, setNewUserBranchId] = useState('')
  const [selectedRoleId, setSelectedRoleId] = useState('')
  const [rolePermissionsText, setRolePermissionsText] = useState('')
  const [leaveTypeActive, setLeaveTypeActive] = useState(true)

  useEffect(() => {
    fetchData()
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
    if (!deptIdDirty) setDeptIdInput(getNextId(deptList, 'dept_id', 'DEPT-', 4))
  }, [deptList, deptIdDirty])

  useEffect(() => {
    if (!desigIdDirty) setDesigIdInput(getNextId(desigList, 'desig_id', 'DESG-', 4))
  }, [desigList, desigIdDirty])

  useEffect(() => {
    if (!shiftIdDirty) setShiftIdInput(getNextId(shiftList, 'shift_id', 'SHFT-', 4))
  }, [shiftList, shiftIdDirty])

  useEffect(() => {
    if (!headCodeDirty) setHeadCodeInput(getNextId(payHeadList, 'head_code', headType === 'Deduction' ? 'D' : 'E', 3))
  }, [payHeadList, headCodeDirty, headType])

  const fetchData = async () => {
    try {
      const [groups, subs, depts, desigs, shifts, payHeads, branches, leaveTypes, holidays, rules, roles, users, settings] = await Promise.all([
        fetch('/api/group-companies').then(r => r.json()),
        fetch('/api/sub-companies').then(r => r.json()),
        fetch('/api/departments').then(r => r.json()),
        fetch('/api/designations').then(r => r.json()),
        fetch('/api/shift-timings').then(r => r.json()),
        fetch('/api/pay-heads').then(r => r.json()),
        fetch('/api/branches').then(r => r.json()),
        fetch('/api/leave-types').then(r => r.json()),
        fetch('/api/holidays').then(r => r.json()),
        fetch('/api/payroll-rules').then(r => r.json()),
        fetch('/api/roles').then(r => r.json()),
        fetch('/api/users').then(r => r.json()),
        fetch('/api/settings').then(r => r.json())
      ])
      setGroupList(Array.isArray(groups) ? groups : [])
      setSubCompanyList(Array.isArray(subs) ? subs : [])
      setSubCompanies(Array.isArray(subs) ? subs : [])
      setDeptList(Array.isArray(depts) ? depts : [])
      setDesigList(Array.isArray(desigs) ? desigs : [])
      setShiftList(Array.isArray(shifts) ? shifts : [])
      setPayHeadList(Array.isArray(payHeads) ? payHeads : [])
      setBranchList(Array.isArray(branches) ? branches : [])
      setLeaveTypeList(Array.isArray(leaveTypes) ? leaveTypes : [])
      setHolidayList(Array.isArray(holidays) ? holidays : [])
      setRuleList(Array.isArray(rules) ? rules : [])
      setRoleList(Array.isArray(roles) ? roles : [])
      setUserList(Array.isArray(users) ? users : [])
      const settingList = Array.isArray(settings) ? settings : []
      const attendanceSetting = settingList.find(s => s.setting_key === 'attendance_default_status')
      if (attendanceSetting?.setting_value) setAttendanceDefault(attendanceSetting.setting_value)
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
      body: JSON.stringify({ g_cid: groupCid, g_company_name: groupName })
    })
    if (res.ok) {
      const r = await res.json()
      setGroupList(prev => [...prev, r])
      setGroupName('')
      setGroupCid('')
      toast.success('Group company added successfully')
    } else {
      toast.error('Failed to add group company')
    }
  }

  const updateGroup = async (e) => {
    e.preventDefault()
    if (!editingGroup) return
    const res = await fetch(`/api/group-companies/${editingGroup.g_cid}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ g_company_name: groupName })
    })
    if (res.ok) {
      const r = await res.json()
      setGroupList(prev => prev.map(g => g.g_cid === editingGroup.g_cid ? r : g))
      setGroupName('')
      setGroupCid('')
      setEditingGroup(null)
      toast.success('Group company updated successfully')
    } else {
      toast.error('Failed to update group company')
    }
  }

  const toggleGroupActive = async (grpId, isActive) => {
    const res = await fetch(`/api/group-companies/${grpId}/toggle-active`, { method: 'PUT' })
    if (res.ok) {
      setGroupList(prev => prev.map(g => g.g_cid === grpId ? { ...g, is_active: !isActive } : g))
      toast.success(isActive ? 'Record marked as inactive' : 'Record activated')
    } else {
      toast.error('Failed to update status')
    }
  }

  const startEditGroup = (group) => {
    setEditingGroup(group)
    setGroupName(group.g_company_name)
    setGroupCid(group.g_cid)
  }

  const cancelEditGroup = () => {
    setEditingGroup(null)
    setGroupName('')
    setGroupCid('')
  }

  // Sub Company Functions
  const resetSubForm = () => {
    setSubCompanyId('')
    setSubCompanyName('')
    setSubGroupCid('')
    setSubEmpPrefix('')
    setSubEmpSuffix('')
    setSubComPrefix('')
    setSubComSuffix('')
    setSubEmpIdStart('')
    setEditingSub(null)
  }

  const addSubCompany = async (e) => {
    e.preventDefault()
    const res = await fetch('/api/sub-companies', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        s_cmp_id: subCompanyId,
        g_cid: subGroupCid,
        s_company_name: subCompanyName,
        emp_prefix: subEmpPrefix || null,
        emp_suffix: subEmpSuffix || null,
        com_prefix: subComPrefix || null,
        com_suffix: subComSuffix || null,
        emp_id_start: subEmpIdStart ? parseInt(subEmpIdStart) : null
      })
    })
    if (res.ok) {
      const r = await res.json()
      setSubCompanyList(prev => [...prev, r])
      setSubCompanies(prev => [...prev, r])
      resetSubForm()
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
      body: JSON.stringify({
        g_cid: subGroupCid,
        s_company_name: subCompanyName,
        emp_prefix: subEmpPrefix || null,
        emp_suffix: subEmpSuffix || null,
        com_prefix: subComPrefix || null,
        com_suffix: subComSuffix || null,
        emp_id_start: subEmpIdStart ? parseInt(subEmpIdStart) : null
      })
    })
    if (res.ok) {
      const r = await res.json()
      setSubCompanyList(prev => prev.map(s => s.s_cmp_id === editingSub.s_cmp_id ? r : s))
      setSubCompanies(prev => prev.map(s => s.s_cmp_id === editingSub.s_cmp_id ? r : s))
      resetSubForm()
      toast.success('Sub company updated successfully')
    } else {
      toast.error('Failed to update sub company')
    }
  }

  const toggleSubCompanyActive = async (scmpId, isActive) => {
    const res = await fetch(`/api/sub-companies/${scmpId}/toggle-active`, { method: 'PUT' })
    if (res.ok) {
      setSubCompanyList(prev => prev.map(s => s.s_cmp_id === scmpId ? { ...s, is_active: !isActive } : s))
      setSubCompanies(prev => prev.map(s => s.s_cmp_id === scmpId ? { ...s, is_active: !isActive } : s))
      toast.success(isActive ? 'Record marked as inactive' : 'Record activated')
    } else {
      toast.error('Failed to update status')
    }
  }

  const startEditSub = (sub) => {
    setEditingSub(sub)
    setSubCompanyId(sub.s_cmp_id)
    setSubCompanyName(sub.s_company_name)
    setSubGroupCid(sub.g_cid)
    setSubEmpPrefix(sub.emp_prefix || '')
    setSubEmpSuffix(sub.emp_suffix || '')
    setSubComPrefix(sub.com_prefix || '')
    setSubComSuffix(sub.com_suffix || '')
    setSubEmpIdStart(sub.emp_id_start != null ? String(sub.emp_id_start) : '')
  }

  const cancelEditSub = () => { resetSubForm() }

  // Department Functions
  const addDepartment = async (e) => {
    e.preventDefault()
    const res = await fetch('/api/departments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        dept_id: deptIdInput.trim() || undefined,
        dept_name: deptName
      })
    })
    if (res.ok) {
      const r = await res.json()
      setDeptList(prev => [...prev, r])
      setDeptName('')
      setDeptIdInput('')
      setDeptIdDirty(false)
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

  const toggleDepartmentActive = async (deptId, isActive) => {
    const res = await fetch(`/api/departments/${deptId}/toggle-active`, { method: 'PUT' })
    if (res.ok) {
      setDeptList(prev => prev.map(d => d.dept_id === deptId ? { ...d, is_active: !isActive } : d))
      toast.success(isActive ? 'Record marked as inactive' : 'Record activated')
    } else {
      toast.error('Failed to update status')
    }
  }

  const startEditDept = (dept) => {
    setEditingDept(dept)
    setDeptName(dept.dept_name)
    setDeptIdInput(dept.dept_id)
    setDeptIdDirty(true)
  }

  const cancelEditDept = () => {
    setEditingDept(null)
    setDeptName('')
    setDeptIdInput('')
    setDeptIdDirty(false)
  }

  const addDesignation = async (e) => {
    e.preventDefault()
    const res = await fetch('/api/designations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        desig_id: desigIdInput.trim() || undefined,
        desig_name: desigName,
        dept_id: deptId
      })
    })
    if (res.ok) {
      const r = await res.json()
      setDesigList(prev => [...prev, r])
      setDesigName('')
      setDeptId('')
      setDesigIdInput('')
      setDesigIdDirty(false)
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
      body: JSON.stringify({ desig_name: desigName, dept_id: deptId })
    })
    if (res.ok) {
      const r = await res.json()
      setDesigList(prev => prev.map(d => d.desig_id === editingDesig.desig_id ? r : d))
      setDesigName('')
      setDeptId('')
      setDesigIdInput('')
      setDesigIdDirty(false)
      setEditingDesig(null)
      toast.success('Designation updated successfully')
    } else {
      toast.error('Failed to update designation')
    }
  }

  const toggleDesignationActive = async (desigId, isActive) => {
    const res = await fetch(`/api/designations/${desigId}/toggle-active`, { method: 'PUT' })
    if (res.ok) {
      setDesigList(prev => prev.map(d => d.desig_id === desigId ? { ...d, is_active: !isActive } : d))
      toast.success(isActive ? 'Record marked as inactive' : 'Record activated')
    } else {
      toast.error('Failed to update status')
    }
  }

  const startEditDesig = (desig) => {
    setEditingDesig(desig)
    setDesigName(desig.desig_name)
    setDeptId(desig.dept_id.toString())
    setDesigIdInput(desig.desig_id)
    setDesigIdDirty(true)
  }

  const cancelEditDesig = () => {
    setEditingDesig(null)
    setDesigName('')
    setDeptId('')
    setDesigIdInput('')
    setDesigIdDirty(false)
  }

  const addShift = async (e) => {
    e.preventDefault()
    const res = await fetch('/api/shift-timings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        shift_id: shiftIdInput.trim() || undefined,
        shift_name: shiftName,
        start_time: startTime,
        end_time: endTime,
        min_hrs_half_day: parseFloat(minHrsHalfDay),
        min_hrs_full_day: parseFloat(minHrsFullDay),
        late_allowed_minutes: lateAllowedMinutes === '' ? 0 : parseInt(lateAllowedMinutes, 10)
      })
    })
    if (res.ok) {
      const r = await res.json()
      setShiftList(prev => [...prev, r])
      setShiftName('')
      setShiftIdInput('')
      setShiftIdDirty(false)
      setStartTime('')
      setEndTime('')
      setMinHrsHalfDay('')
      setMinHrsFullDay('')
      setLateAllowedMinutes('')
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
        min_hrs_full_day: parseFloat(minHrsFullDay),
        late_allowed_minutes: lateAllowedMinutes === '' ? 0 : parseInt(lateAllowedMinutes, 10)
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
      setLateAllowedMinutes('')
      setShiftIdInput('')
      setShiftIdDirty(false)
      setEditingShift(null)
      toast.success('Shift updated successfully')
    } else {
      toast.error('Failed to update shift')
    }
  }

  const toggleShiftActive = async (shiftId, isActive) => {
    const res = await fetch(`/api/shift-timings/${shiftId}/toggle-active`, { method: 'PUT' })
    if (res.ok) {
      setShiftList(prev => prev.map(s => s.shift_id === shiftId ? { ...s, is_active: !isActive } : s))
      toast.success(isActive ? 'Record marked as inactive' : 'Record activated')
    } else {
      toast.error('Failed to update status')
    }
  }

  const startEditShift = (shift) => {
    setEditingShift(shift)
    setShiftName(shift.shift_name)
    setStartTime(formatTime(shift.start_time))
    setEndTime(formatTime(shift.end_time))
    setMinHrsHalfDay(shift.min_hrs_half_day.toString())
    setMinHrsFullDay(shift.min_hrs_full_day.toString())
    setLateAllowedMinutes(shift.late_allowed_minutes != null ? String(shift.late_allowed_minutes) : '')
    setShiftIdInput(shift.shift_id)
    setShiftIdDirty(true)
  }

  const cancelEditShift = () => {
    setEditingShift(null)
    setShiftName('')
    setStartTime('')
    setEndTime('')
    setMinHrsHalfDay('')
    setMinHrsFullDay('')
    setLateAllowedMinutes('')
    setShiftIdInput('')
    setShiftIdDirty(false)
  }

  const addPayHead = async (e) => {
    e.preventDefault()
    const res = await fetch('/api/pay-heads', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        head_code: headCodeInput.trim() || undefined,
        head_name: headName,
        head_type: headType
      })
    })
    if (res.ok) {
      const r = await res.json()
      setPayHeadList(prev => [...prev, r])
      setHeadName('')
      setHeadCodeInput('')
      setHeadCodeDirty(false)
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
      body: JSON.stringify({
        head_code: headCodeInput.trim() || undefined,
        head_name: headName,
        head_type: headType
      })
    })
    if (res.ok) {
      const r = await res.json()
      setPayHeadList(prev => prev.map(p => p.pay_id === editingPayHead.pay_id ? r : p))
      setHeadName('')
      setHeadCodeInput('')
      setHeadCodeDirty(false)
      setHeadType('Earning')
      setEditingPayHead(null)
      toast.success('Pay head updated successfully')
    } else {
      toast.error('Failed to update pay head')
    }
  }

  const togglePayHeadActive = async (payId, isActive) => {
    const res = await fetch(`/api/pay-heads/${payId}/toggle-active`, { method: 'PUT' })
    if (res.ok) {
      setPayHeadList(prev => prev.map(p => p.pay_id === payId ? { ...p, is_active: !isActive } : p))
      toast.success(isActive ? 'Record marked as inactive' : 'Record activated')
    } else {
      toast.error('Failed to update status')
    }
  }

  const startEditPayHead = (payhead) => {
    setEditingPayHead(payhead)
    setHeadName(payhead.head_name)
    setHeadType(payhead.head_type)
    setHeadCodeInput(payhead.head_code || '')
    setHeadCodeDirty(true)
  }

  const cancelEditPayHead = () => {
    setEditingPayHead(null)
    setHeadName('')
    setHeadCodeInput('')
    setHeadCodeDirty(false)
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

  const toggleBranchActive = async (brnId, isActive) => {
    const res = await fetch(`/api/branches/${brnId}/toggle-active`, { method: 'PUT' })
    if (res.ok) {
      setBranchList(prev => prev.map(b => b.brn_id === brnId ? { ...b, is_active: !isActive } : b))
      toast.success(isActive ? 'Record marked as inactive' : 'Record activated')
    } else {
      toast.error('Failed to update status')
    }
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

  const formatDate = (value) => {
    if (!value) return ''
    return value.slice(0, 10)
  }

  const resetLeaveTypeForm = () => {
    setLeaveTypeName('')
    setLeaveTypeCode('')
    setLeaveTypePaid(false)
    setLeaveTypeLimit('')
    setLeaveTypeSubCid('')
    setLeaveTypeActive(true)
    setEditingLeaveType(null)
  }

  const addLeaveType = async (e) => {
    e.preventDefault()
    const res = await fetch('/api/leave-types', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: leaveTypeName,
        code: leaveTypeCode,
        is_paid: leaveTypePaid,
        yearly_limit: leaveTypeLimit,
        s_cid: leaveTypeSubCid || null,
        is_active: leaveTypeActive
      })
    })
    if (res.ok) {
      const r = await res.json()
      setLeaveTypeList(prev => [...prev, r])
      resetLeaveTypeForm()
      toast.success('Leave type added successfully')
    } else {
      toast.error('Failed to add leave type')
    }
  }

  const updateLeaveType = async (e) => {
    e.preventDefault()
    if (!editingLeaveType) return
    const res = await fetch(`/api/leave-types/${editingLeaveType.leave_type_id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: leaveTypeName,
        code: leaveTypeCode,
        is_paid: leaveTypePaid,
        yearly_limit: leaveTypeLimit,
        s_cid: leaveTypeSubCid || null,
        is_active: leaveTypeActive
      })
    })
    if (res.ok) {
      const r = await res.json()
      setLeaveTypeList(prev => prev.map(l => l.leave_type_id === editingLeaveType.leave_type_id ? r : l))
      resetLeaveTypeForm()
      toast.success('Leave type updated successfully')
    } else {
      toast.error('Failed to update leave type')
    }
  }

  const toggleLeaveTypeActive = async (leaveTypeId, isActive) => {
    const res = await fetch(`/api/leave-types/${leaveTypeId}/toggle-active`, { method: 'PUT' })
    if (res.ok) {
      setLeaveTypeList(prev => prev.map(l => l.leave_type_id === leaveTypeId ? { ...l, is_active: !isActive } : l))
      toast.success(isActive ? 'Record marked as inactive' : 'Record activated')
    } else {
      toast.error('Failed to update status')
    }
  }

  const startEditLeaveType = (leaveType) => {
    setEditingLeaveType(leaveType)
    setLeaveTypeName(leaveType.name || '')
    setLeaveTypeCode(leaveType.code || '')
    setLeaveTypePaid(!!leaveType.is_paid)
    setLeaveTypeLimit(leaveType.yearly_limit === null ? '' : String(leaveType.yearly_limit))
    setLeaveTypeSubCid(leaveType.s_cid || '')
    setLeaveTypeActive(leaveType.is_active !== false)
  }

  const cancelEditLeaveType = () => {
    resetLeaveTypeForm()
  }

  const resetHolidayForm = () => {
    setHolidayDate('')
    setHolidayName('')
    setHolidayPaid(true)
    setHolidayGroupId('')
    setEditingHoliday(null)
  }

  const addHoliday = async (e) => {
    e.preventDefault()
    const res = await fetch('/api/holidays', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        g_cid: holidayGroupId,
        holiday_date: holidayDate,
        holiday_name: holidayName,
        is_paid: holidayPaid
      })
    })
    if (res.ok) {
      const r = await res.json()
      setHolidayList(prev => [...prev, r])
      resetHolidayForm()
      toast.success('Holiday added successfully')
    } else {
      toast.error('Failed to add holiday')
    }
  }

  const updateHoliday = async (e) => {
    e.preventDefault()
    if (!editingHoliday) return
    const res = await fetch(`/api/holidays/${editingHoliday.holiday_id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        g_cid: holidayGroupId,
        holiday_date: holidayDate,
        holiday_name: holidayName,
        is_paid: holidayPaid
      })
    })
    if (res.ok) {
      const r = await res.json()
      setHolidayList(prev => prev.map(h => h.holiday_id === editingHoliday.holiday_id ? r : h))
      resetHolidayForm()
      toast.success('Holiday updated successfully')
    } else {
      toast.error('Failed to update holiday')
    }
  }

  const toggleHolidayActive = async (holidayId, isActive) => {
    const res = await fetch(`/api/holidays/${holidayId}/toggle-active`, { method: 'PUT' })
    if (res.ok) {
      setHolidayList(prev => prev.map(h => h.holiday_id === holidayId ? { ...h, is_active: !isActive } : h))
      toast.success(isActive ? 'Record marked as inactive' : 'Record activated')
    } else {
      toast.error('Failed to update status')
    }
  }

  const startEditHoliday = (holiday) => {
    setEditingHoliday(holiday)
    setHolidayDate(formatDate(holiday.holiday_date))
    setHolidayName(holiday.holiday_name || '')
    setHolidayPaid(holiday.is_paid !== false)
    setHolidayGroupId(holiday.g_cid || '')
  }

  const cancelEditHoliday = () => {
    resetHolidayForm()
  }

  const resetPayrollRuleForm = () => {
    setRuleName('')
    setRuleExpression('')
    setRuleCondition('')
    setRuleTargetPayId('')
    setRuleSubCid('')
    setRuleActive(true)
    setEditingRule(null)
  }

  const addPayrollRule = async (e) => {
    e.preventDefault()
    const res = await fetch('/api/payroll-rules', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        s_cid: ruleSubCid,
        rule_name: ruleName,
        expression_text: ruleExpression,
        condition_expression: ruleCondition || null,
        target_pay_id: ruleTargetPayId || null,
        is_active: ruleActive
      })
    })
    if (res.ok) {
      const r = await res.json()
      setRuleList(prev => [r, ...prev])
      resetPayrollRuleForm()
      toast.success('Payroll rule added successfully')
    } else {
      toast.error('Failed to add payroll rule')
    }
  }

  const updatePayrollRule = async (e) => {
    e.preventDefault()
    if (!editingRule) return
    const res = await fetch(`/api/payroll-rules/${editingRule.payroll_rule_id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        s_cid: ruleSubCid,
        rule_name: ruleName,
        expression_text: ruleExpression,
        condition_expression: ruleCondition || null,
        target_pay_id: ruleTargetPayId || null,
        is_active: ruleActive
      })
    })
    if (res.ok) {
      const r = await res.json()
      setRuleList(prev => prev.map(pr => pr.payroll_rule_id === editingRule.payroll_rule_id ? r : pr))
      resetPayrollRuleForm()
      toast.success('Payroll rule updated successfully')
    } else {
      toast.error('Failed to update payroll rule')
    }
  }

  const togglePayrollRuleActive = async (ruleId, isActive) => {
    const res = await fetch(`/api/payroll-rules/${ruleId}/toggle-active`, { method: 'PUT' })
    if (res.ok) {
      setRuleList(prev => prev.map(pr => pr.payroll_rule_id === ruleId ? { ...pr, is_active: !isActive } : pr))
      toast.success(isActive ? 'Record marked as inactive' : 'Record activated')
    } else {
      toast.error('Failed to update status')
    }
  }

  const startEditPayrollRule = (rule) => {
    setEditingRule(rule)
    setRuleName(rule.rule_name || '')
    setRuleExpression(rule.expression_text || '')
    setRuleCondition(rule.condition_expression || '')
    setRuleTargetPayId(rule.target_pay_id ? String(rule.target_pay_id) : '')
    setRuleSubCid(rule.s_cid || '')
    setRuleActive(rule.is_active !== false)
  }

  const cancelEditPayrollRule = () => {
    resetPayrollRuleForm()
  }

  const addUser = async (e) => {
    e.preventDefault()
    const res = await fetch('/api/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: newUserName,
        password: newUserPassword,
        role_id: newUserRoleId,
        g_cid: newUserGroupId || null,
        s_cid: newUserSubCid || null,
        brn_id: newUserBranchId || null
      })
    })
    if (res.ok) {
      const r = await res.json()
      setUserList(prev => [...prev, r])
      setNewUserName('')
      setNewUserPassword('')
      setNewUserRoleId('')
      setNewUserGroupId('')
      setNewUserSubCid('')
      setNewUserBranchId('')
      toast.success('User created successfully')
    } else {
      toast.error('Failed to create user')
    }
  }

  const handleSelectRole = (roleId) => {
    setSelectedRoleId(roleId)
    const role = roleList.find(r => String(r.role_id) === String(roleId))
    if (!role) {
      setRolePermissionsText('')
      return
    }
    if (role.permissions_json) {
      try {
        const parsed = JSON.parse(role.permissions_json)
        setRolePermissionsText(JSON.stringify(parsed, null, 2))
      } catch (err) {
        setRolePermissionsText(role.permissions_json)
      }
    } else {
      setRolePermissionsText('{}')
    }
  }

  const saveRolePermissions = async (e) => {
    e.preventDefault()
    if (!selectedRoleId) return
    let parsed
    try {
      parsed = rolePermissionsText ? JSON.parse(rolePermissionsText) : {}
    } catch (err) {
      toast.error('Permissions must be valid JSON')
      return
    }
    const res = await fetch(`/api/roles/${selectedRoleId}/permissions`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ permissions: parsed })
    })
    if (res.ok) {
      const r = await res.json()
      setRoleList(prev => prev.map(role => role.role_id === r.role_id ? r : role))
      toast.success('Permissions updated')
    } else {
      toast.error('Failed to update permissions')
    }
  }

  const saveAttendanceDefault = async (e) => {
    e.preventDefault()
    const res = await fetch('/api/settings/attendance_default_status', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ setting_value: attendanceDefault })
    })
    if (res.ok) {
      toast.success('Attendance default updated')
    } else {
      toast.error('Failed to update attendance default')
    }
  }

  // Central confirm delete handler
  const handleConfirmDelete = async () => {
    if (!confirmDelete) return
    switch (confirmDelete.type) {
      case 'group': return toggleGroupActive(confirmDelete.id, confirmDelete.isActive)
      case 'leaveType': return toggleLeaveTypeActive(confirmDelete.id, confirmDelete.isActive)
      case 'holiday': return toggleHolidayActive(confirmDelete.id, confirmDelete.isActive)
      case 'rule': return togglePayrollRuleActive(confirmDelete.id, confirmDelete.isActive)
      default: setConfirmDelete(null)
    }
  }

  const availableBranches = newUserSubCid
    ? branchList.filter(b => String(b.s_cid) === String(newUserSubCid))
    : branchList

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
        <button 
          className={`tab ${activeTab === 'leaveTypes' ? 'active' : ''}`}
          onClick={() => setActiveTab('leaveTypes')}
        >
          <ListChecks size={18} />
          <span>Leave Types</span>
        </button>
        <button 
          className={`tab ${activeTab === 'holidays' ? 'active' : ''}`}
          onClick={() => setActiveTab('holidays')}
        >
          <Calendar size={18} />
          <span>Holidays</span>
        </button>
        <button 
          className={`tab ${activeTab === 'payrollRules' ? 'active' : ''}`}
          onClick={() => setActiveTab('payrollRules')}
        >
          <Code size={18} />
          <span>Payroll Rules</span>
        </button>
        <button 
          className={`tab ${activeTab === 'access' ? 'active' : ''}`}
          onClick={() => setActiveTab('access')}
        >
          <Shield size={18} />
          <span>Access Control</span>
        </button>
        <button 
          className={`tab ${activeTab === 'defaults' ? 'active' : ''}`}
          onClick={() => setActiveTab('defaults')}
        >
          <Sliders size={18} />
          <span>Defaults</span>
        </button>
      </div>

      <div className="tab-content">
        {activeTab === 'groups' && (
          <div className="settings-section">
            <h2>Group Companies</h2>
            <form onSubmit={editingGroup ? updateGroup : addGroup} className="inline-form">
              <input 
                placeholder="Group CID" 
                value={groupCid} 
                onChange={e => setGroupCid(e.target.value)} 
                required 
                disabled={!!editingGroup}
              />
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
                  <div key={g.g_cid} className="item-card">
                    <span>{g.g_cid} - {g.g_company_name || 'Unnamed Group'}</span>
                    {g.is_active === false && <span className="badge-inactive">Inactive</span>}
                    <div className="item-actions">
                      <button className="btn-icon" onClick={() => startEditGroup(g)} title="Edit">
                        <Edit size={16} />
                      </button>
                      <button
                        className="btn btn-secondary btn-sm"
                        onClick={() => toggleGroupActive(g.g_cid, g.is_active !== false)}
                      >
                        {g.is_active === false ? 'Activate' : 'Deactivate'}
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
                placeholder="Sub Company ID" 
                value={subCompanyId} 
                onChange={e => setSubCompanyId(e.target.value)} 
                required 
                disabled={!!editingSub}
              />
              <input 
                placeholder="Sub Company Name" 
                value={subCompanyName} 
                onChange={e => setSubCompanyName(e.target.value)} 
                required 
              />
              <select value={subGroupCid} onChange={e => setSubGroupCid(e.target.value)} required>
                <option value="">Select Group Company</option>
                {groupList.filter(g => g.is_active !== false).map(g => (
                  <option key={g.g_cid} value={g.g_cid}>{g.g_cid} - {g.g_company_name}</option>
                ))}
              </select>
              <input
                placeholder="Employee ID Prefix (optional)"
                value={subEmpPrefix}
                onChange={e => setSubEmpPrefix(e.target.value.toUpperCase().slice(0, 4))}
                maxLength={4}
                title="Up to 4 chars prepended to each employee ID"
              />
              <input
                placeholder="Employee ID Suffix (optional)"
                value={subEmpSuffix}
                onChange={e => setSubEmpSuffix(e.target.value.toUpperCase().slice(0, 4))}
                maxLength={4}
                title="Up to 4 chars appended to each employee ID"
              />
              <input
                placeholder="Company Prefix (optional)"
                value={subComPrefix}
                onChange={e => setSubComPrefix(e.target.value.toUpperCase().slice(0, 4))}
                maxLength={4}
              />
              <input
                placeholder="Company Suffix (optional)"
                value={subComSuffix}
                onChange={e => setSubComSuffix(e.target.value.toUpperCase().slice(0, 4))}
                maxLength={4}
              />
              <input
                type="number"
                placeholder="Employee ID Start Number (optional)"
                value={subEmpIdStart}
                onChange={e => setSubEmpIdStart(e.target.value)}
                min={1}
              />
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
                const groupCompany = groupList.find(g => g.g_cid === s.g_cid);
                return (
                  <div key={s.s_cmp_id} className="item-card">
                    <span>
                      {s.s_cmp_id} - {s.s_company_name} - {groupCompany?.g_company_name || 'N/A'}
                      {(s.emp_prefix || s.emp_suffix) ? ` [${s.emp_prefix || ''}...${s.emp_suffix || ''}]` : ''}
                    </span>
                    {s.is_active === false && <span className="badge-inactive">Inactive</span>}
                    <div className="item-actions">
                      <button className="btn-icon" onClick={() => startEditSub(s)} title="Edit">
                        <Edit size={16} />
                      </button>
                      <button
                        className="btn btn-secondary btn-sm"
                        onClick={() => toggleSubCompanyActive(s.s_cmp_id, s.is_active !== false)}
                      >
                        {s.is_active === false ? 'Activate' : 'Deactivate'}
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
                {subCompanies.filter(sc => sc.is_active !== false).map(sc => (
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
                  {b.is_active === false && <span className="badge-inactive">Inactive</span>}
                  <div className="item-actions">
                    <button className="btn-icon" onClick={() => startEditBranch(b)} title="Edit">
                      <Edit size={16} />
                    </button>
                    <button
                      className="btn btn-secondary btn-sm"
                      onClick={() => toggleBranchActive(b.brn_id, b.is_active !== false)}
                    >
                      {b.is_active === false ? 'Activate' : 'Deactivate'}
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
                placeholder="Department ID"
                value={deptIdInput}
                onChange={e => {
                  setDeptIdInput(e.target.value)
                  setDeptIdDirty(true)
                }}
                disabled={!!editingDept}
                required
              />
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
                  <span>{d.dept_id} - {d.dept_name}</span>
                  {d.is_active === false && <span className="badge-inactive">Inactive</span>}
                  <div className="item-actions">
                    <button className="btn-icon" onClick={() => startEditDept(d)} title="Edit">
                      <Edit size={16} />
                    </button>
                    <button
                      className="btn btn-secondary btn-sm"
                      onClick={() => toggleDepartmentActive(d.dept_id, d.is_active !== false)}
                    >
                      {d.is_active === false ? 'Activate' : 'Deactivate'}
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
                placeholder="Designation ID"
                value={desigIdInput}
                onChange={e => {
                  setDesigIdInput(e.target.value)
                  setDesigIdDirty(true)
                }}
                disabled={!!editingDesig}
                required
              />
              <input 
                placeholder="Designation Name" 
                value={desigName} 
                onChange={e => setDesigName(e.target.value)} 
                required 
              />
              <select value={deptId} onChange={e => setDeptId(e.target.value)} required>
                <option value="">Select Department</option>
                {deptList.filter(d => d.is_active !== false).map(d => (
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
                  <span>{d.desig_id} - {d.desig_name} - {d.department?.dept_name || `Dept: ${d.dept_id}`}</span>
                  {d.is_active === false && <span className="badge-inactive">Inactive</span>}
                  <div className="item-actions">
                    <button className="btn-icon" onClick={() => startEditDesig(d)} title="Edit">
                      <Edit size={16} />
                    </button>
                    <button
                      className="btn btn-secondary btn-sm"
                      onClick={() => toggleDesignationActive(d.desig_id, d.is_active !== false)}
                    >
                      {d.is_active === false ? 'Activate' : 'Deactivate'}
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
                placeholder="Shift ID"
                value={shiftIdInput}
                onChange={e => {
                  setShiftIdInput(e.target.value)
                  setShiftIdDirty(true)
                }}
                disabled={!!editingShift}
                required
              />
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
              <input
                type="number"
                step="1"
                min="0"
                placeholder="Late Allowed Minutes"
                value={lateAllowedMinutes}
                onChange={e => setLateAllowedMinutes(e.target.value)}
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
                  <span>{s.shift_id} - {s.shift_name} ({formatTime(s.start_time)} - {formatTime(s.end_time)}) Late: {s.late_allowed_minutes || 0}min</span>
                  {s.is_active === false && <span className="badge-inactive">Inactive</span>}
                  <div className="item-actions">
                    <button className="btn-icon" onClick={() => startEditShift(s)} title="Edit">
                      <Edit size={16} />
                    </button>
                    <button
                      className="btn btn-secondary btn-sm"
                      onClick={() => toggleShiftActive(s.shift_id, s.is_active !== false)}
                    >
                      {s.is_active === false ? 'Activate' : 'Deactivate'}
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
                placeholder="Head Code (e.g. E001)"
                value={headCodeInput}
                onChange={e => { setHeadCodeInput(e.target.value.toUpperCase()); setHeadCodeDirty(true) }}
              />
              <input
                placeholder="Pay Head Name"
                value={headName}
                onChange={e => setHeadName(e.target.value)}
                required
              />
              <select value={headType} onChange={e => { setHeadType(e.target.value); setHeadCodeDirty(false) }} required>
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
                  <span>{p.head_code} - {p.head_name} ({p.head_type})</span>
                  {p.is_active === false && <span className="badge-inactive">Inactive</span>}
                  <div className="item-actions">
                    <button className="btn-icon" onClick={() => startEditPayHead(p)} title="Edit">
                      <Edit size={16} />
                    </button>
                    <button
                      className="btn btn-secondary btn-sm"
                      onClick={() => togglePayHeadActive(p.pay_id, p.is_active !== false)}
                    >
                      {p.is_active === false ? 'Activate' : 'Deactivate'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'leaveTypes' && (
          <div className="settings-section">
            <h2>Leave Types</h2>
            <form onSubmit={editingLeaveType ? updateLeaveType : addLeaveType} className="inline-form">
              <input 
                placeholder="Leave Name"
                value={leaveTypeName}
                onChange={e => setLeaveTypeName(e.target.value)}
                required
              />
              <input 
                placeholder="Code"
                value={leaveTypeCode}
                onChange={e => setLeaveTypeCode(e.target.value)}
                required
              />
              <select value={leaveTypeSubCid} onChange={e => setLeaveTypeSubCid(e.target.value)}>
                <option value="">All Sub Companies</option>
                {subCompanyList.filter(sc => sc.is_active !== false).map(sc => (
                  <option key={sc.s_cmp_id} value={sc.s_cmp_id}>{sc.s_company_name}</option>
                ))}
              </select>
              <input 
                type="number"
                placeholder="Yearly Limit"
                value={leaveTypeLimit}
                onChange={e => setLeaveTypeLimit(e.target.value)}
                min="0"
              />
              <label className="checkbox-inline">
                <input 
                  type="checkbox"
                  checked={leaveTypePaid}
                  onChange={e => setLeaveTypePaid(e.target.checked)}
                />
                Paid
              </label>
              <label className="checkbox-inline">
                <input 
                  type="checkbox"
                  checked={leaveTypeActive}
                  onChange={e => setLeaveTypeActive(e.target.checked)}
                />
                Active
              </label>
              <div className="inline-form-actions">
                <button type="submit" className="btn btn-primary">
                  {editingLeaveType ? 'Update' : 'Add'} Leave Type
                </button>
                {editingLeaveType && (
                  <button type="button" onClick={cancelEditLeaveType} className="btn btn-secondary">Cancel</button>
                )}
              </div>
            </form>
            <div className="items-grid">
              {leaveTypeList.length === 0 ? (
                <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '2rem', color: 'var(--gray-500)' }}>
                  No leave types added yet
                </div>
              ) : (
                leaveTypeList.map(l => (
                  <div key={l.leave_type_id} className="item-card">
                    <span>
                      {l.leave_type_id} - {l.name} ({l.code}) {l.is_paid ? 'Paid' : 'Unpaid'}
                      {l.yearly_limit !== null ? ` - ${l.yearly_limit}/yr` : ''}
                    </span>
                    {l.is_active === false && <span className="badge-inactive">Inactive</span>}
                    <div className="item-actions">
                      <button className="btn-icon" onClick={() => startEditLeaveType(l)} title="Edit">
                        <Edit size={16} />
                      </button>
                      <button
                        className="btn btn-secondary btn-sm"
                        onClick={() => toggleLeaveTypeActive(l.leave_type_id, l.is_active !== false)}
                      >
                        {l.is_active === false ? 'Activate' : 'Deactivate'}
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {activeTab === 'holidays' && (
          <div className="settings-section">
            <h2>Holidays</h2>
            <form onSubmit={editingHoliday ? updateHoliday : addHoliday} className="inline-form">
              <input 
                type="date"
                value={holidayDate}
                onChange={e => setHolidayDate(e.target.value)}
                required
              />
              <input 
                placeholder="Holiday Name"
                value={holidayName}
                onChange={e => setHolidayName(e.target.value)}
                required
              />
              <select value={holidayGroupId} onChange={e => setHolidayGroupId(e.target.value)} required>
                <option value="">Select Group Company</option>
                {groupList.filter(g => g.is_active !== false).map(g => (
                  <option key={g.g_cid} value={g.g_cid}>{g.g_company_name}</option>
                ))}
              </select>
              <label className="checkbox-inline">
                <input 
                  type="checkbox"
                  checked={holidayPaid}
                  onChange={e => setHolidayPaid(e.target.checked)}
                />
                Paid
              </label>
              <div className="inline-form-actions">
                <button type="submit" className="btn btn-primary">
                  {editingHoliday ? 'Update' : 'Add'} Holiday
                </button>
                {editingHoliday && (
                  <button type="button" onClick={cancelEditHoliday} className="btn btn-secondary">Cancel</button>
                )}
              </div>
            </form>
            <div className="items-grid">
              {holidayList.length === 0 ? (
                <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '2rem', color: 'var(--gray-500)' }}>
                  No holidays added yet
                </div>
              ) : (
                holidayList.map(h => (
                  <div key={h.holiday_id} className="item-card">
                    <span>
                      {h.holiday_id} - {formatDate(h.holiday_date)} - {h.holiday_name} ({h.is_paid ? 'Paid' : 'Unpaid'})
                    </span>
                    {h.is_active === false && <span className="badge-inactive">Inactive</span>}
                    <div className="item-actions">
                      <button className="btn-icon" onClick={() => startEditHoliday(h)} title="Edit">
                        <Edit size={16} />
                      </button>
                      <button
                        className="btn btn-secondary btn-sm"
                        onClick={() => toggleHolidayActive(h.holiday_id, h.is_active !== false)}
                      >
                        {h.is_active === false ? 'Activate' : 'Deactivate'}
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {activeTab === 'payrollRules' && (
          <div className="settings-section">
            <h2>Payroll Rules</h2>
            <form onSubmit={editingRule ? updatePayrollRule : addPayrollRule} className="inline-form">
              <input 
                placeholder="Rule Name"
                value={ruleName}
                onChange={e => setRuleName(e.target.value)}
                required
              />
              <select value={ruleSubCid} onChange={e => setRuleSubCid(e.target.value)} required>
                <option value="">Select Sub Company</option>
                {subCompanyList.filter(sc => sc.is_active !== false).map(sc => (
                  <option key={sc.s_cmp_id} value={sc.s_cmp_id}>{sc.s_company_name}</option>
                ))}
              </select>
              <select value={ruleTargetPayId} onChange={e => setRuleTargetPayId(e.target.value)}>
                <option value="">Target Pay Head</option>
                {payHeadList.filter(p => p.is_active !== false).map(p => (
                  <option key={p.pay_id} value={p.pay_id}>{p.head_name}</option>
                ))}
              </select>
              <div className="rule-builder" style={{width:'100%',background:'var(--gray-50)',border:'1px solid var(--gray-200)',borderRadius:'8px',padding:'12px',marginTop:'4px'}}>
                <div style={{marginBottom:'8px',fontWeight:500,fontSize:'0.85rem',color:'var(--gray-600)'}}>Expression Builder</div>

                <div style={{marginBottom:'8px'}}>
                  <div style={{fontSize:'0.78rem',color:'var(--gray-500)',marginBottom:'4px'}}>System Variables</div>
                  <div style={{display:'flex',flexWrap:'wrap',gap:'4px'}}>
                    {['BASIC','HRA','DA','DAYS_PRESENT','TOTAL_DAYS','ABSENT_DAYS','PROFESSIONAL_TAX'].map(v => (
                      <button key={v} type="button"
                        onClick={() => setRuleExpression(prev => (prev ? prev + ' ' : '') + v)}
                        style={{padding:'2px 8px',borderRadius:'12px',border:'1px solid var(--primary)',background:'var(--primary-light,#eff6ff)',color:'var(--primary)',fontSize:'0.78rem',cursor:'pointer'}}>
                        {v}
                      </button>
                    ))}
                  </div>
                </div>

                {payHeadList.length > 0 && (
                  <div style={{marginBottom:'8px'}}>
                    <div style={{fontSize:'0.78rem',color:'var(--gray-500)',marginBottom:'4px'}}>Pay Heads</div>
                    <div style={{display:'flex',flexWrap:'wrap',gap:'4px'}}>
                      {payHeadList.map(p => (
                        <button key={p.pay_id} type="button"
                          onClick={() => setRuleExpression(prev => (prev ? prev + ' ' : '') + p.head_name)}
                          style={{padding:'2px 8px',borderRadius:'12px',border:'1px solid var(--success,#10b981)',background:'#f0fdf4',color:'#065f46',fontSize:'0.78rem',cursor:'pointer'}}>
                          {p.head_name}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div style={{marginBottom:'8px'}}>
                  <div style={{fontSize:'0.78rem',color:'var(--gray-500)',marginBottom:'4px'}}>Operators</div>
                  <div style={{display:'flex',gap:'4px',flexWrap:'wrap'}}>
                    {['+','-','*','/','(',')','0.01','0.12','100'].map(op => (
                      <button key={op} type="button"
                        onClick={() => setRuleExpression(prev => (prev ? prev + ' ' : '') + op)}
                        style={{padding:'2px 10px',borderRadius:'6px',border:'1px solid var(--gray-300)',background:'#fff',fontSize:'0.85rem',cursor:'pointer',fontFamily:'monospace'}}>
                        {op}
                      </button>
                    ))}
                    <button type="button"
                      onClick={() => setRuleExpression(prev => prev.trimEnd().replace(/\S+$/, '').trimEnd())}
                      style={{padding:'2px 10px',borderRadius:'6px',border:'1px solid #fca5a5',background:'#fef2f2',color:'#991b1b',fontSize:'0.78rem',cursor:'pointer'}}>
                      ⌫
                    </button>
                    <button type="button"
                      onClick={() => setRuleExpression('')}
                      style={{padding:'2px 10px',borderRadius:'6px',border:'1px solid #fca5a5',background:'#fef2f2',color:'#991b1b',fontSize:'0.78rem',cursor:'pointer'}}>
                      Clear
                    </button>
                  </div>
                </div>

                <div>
                  <div style={{fontSize:'0.78rem',color:'var(--gray-500)',marginBottom:'4px'}}>Expression Preview</div>
                  <input
                    value={ruleExpression}
                    onChange={e => setRuleExpression(e.target.value)}
                    placeholder="e.g. BASIC * 0.12"
                    required
                    style={{width:'100%',fontFamily:'monospace',fontSize:'0.9rem'}}
                  />
                </div>
              </div>

              {/* Condition Builder */}
              <div style={{width:'100%',background:'#fffbeb',border:'1px solid #fde68a',borderRadius:'8px',padding:'12px',marginTop:'4px'}}>
                <div style={{marginBottom:'8px',fontWeight:500,fontSize:'0.85rem',color:'#92400e'}}>Condition (Optional) — Rule only applies when this is true</div>
                <div style={{marginBottom:'8px',fontSize:'0.78rem',color:'#78350f'}}>
                  e.g. <code>GENDER == 'Female' &amp;&amp; GROSS_EARNINGS &lt; 25000</code>
                </div>
                <div style={{marginBottom:'8px'}}>
                  <div style={{fontSize:'0.78rem',color:'var(--gray-500)',marginBottom:'4px'}}>Condition Variables</div>
                  <div style={{display:'flex',flexWrap:'wrap',gap:'4px'}}>
                    {['GENDER','GROSS_EARNINGS','BASIC','DAYS_PRESENT','ABSENT_DAYS','TOTAL_DAYS'].map(v => (
                      <button key={v} type="button"
                        onClick={() => setRuleCondition(prev => (prev ? prev + ' ' : '') + v)}
                        style={{padding:'2px 8px',borderRadius:'12px',border:'1px solid #f59e0b',background:'#fef3c7',color:'#92400e',fontSize:'0.78rem',cursor:'pointer'}}>
                        {v}
                      </button>
                    ))}
                  </div>
                </div>
                <div style={{marginBottom:'8px'}}>
                  <div style={{fontSize:'0.78rem',color:'var(--gray-500)',marginBottom:'4px'}}>Comparisons &amp; Logic</div>
                  <div style={{display:'flex',gap:'4px',flexWrap:'wrap'}}>
                    {["==", "!=", "<", ">", "<=", ">=", "&&", "||", "(", ")"].map(op => (
                      <button key={op} type="button"
                        onClick={() => setRuleCondition(prev => (prev ? prev + ' ' : '') + op)}
                        style={{padding:'2px 10px',borderRadius:'6px',border:'1px solid #d97706',background:'#fff',fontSize:'0.85rem',cursor:'pointer',fontFamily:'monospace'}}>
                        {op}
                      </button>
                    ))}
                    {["'Male'", "'Female'"].map(v => (
                      <button key={v} type="button"
                        onClick={() => setRuleCondition(prev => (prev ? prev + ' ' : '') + v)}
                        style={{padding:'2px 8px',borderRadius:'12px',border:'1px solid #d97706',background:'#fef3c7',color:'#78350f',fontSize:'0.78rem',cursor:'pointer',fontFamily:'monospace'}}>
                        {v}
                      </button>
                    ))}
                    <button type="button"
                      onClick={() => setRuleCondition(prev => prev.trimEnd().replace(/\S+$/, '').trimEnd())}
                      style={{padding:'2px 10px',borderRadius:'6px',border:'1px solid #fca5a5',background:'#fef2f2',color:'#991b1b',fontSize:'0.78rem',cursor:'pointer'}}>
                      ⌫
                    </button>
                    <button type="button"
                      onClick={() => setRuleCondition('')}
                      style={{padding:'2px 10px',borderRadius:'6px',border:'1px solid #fca5a5',background:'#fef2f2',color:'#991b1b',fontSize:'0.78rem',cursor:'pointer'}}>
                      Clear
                    </button>
                  </div>
                </div>
                <div>
                  <input
                    value={ruleCondition}
                    onChange={e => setRuleCondition(e.target.value)}
                    placeholder="Leave empty to always apply"
                    style={{width:'100%',fontFamily:'monospace',fontSize:'0.9rem'}}
                  />
                </div>
              </div>
              <label className="checkbox-inline">
                <input 
                  type="checkbox"
                  checked={ruleActive}
                  onChange={e => setRuleActive(e.target.checked)}
                />
                Active
              </label>
              <div className="inline-form-actions">
                <button type="submit" className="btn btn-primary">
                  {editingRule ? 'Update' : 'Add'} Rule
                </button>
                {editingRule && (
                  <button type="button" onClick={cancelEditPayrollRule} className="btn btn-secondary">Cancel</button>
                )}
              </div>
            </form>
            <div className="items-grid">
              {ruleList.length === 0 ? (
                <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '2rem', color: 'var(--gray-500)' }}>
                  No payroll rules added yet
                </div>
              ) : (
                ruleList.map(r => (
                  <div key={r.payroll_rule_id} className="item-card">
                    <span>
                      {r.payroll_rule_id} - {r.rule_name} — {r.expression_text}
                      {r.condition_expression ? ` (if: ${r.condition_expression})` : ''}
                      {r.targetPayHead?.head_name ? ` → ${r.targetPayHead.head_name}` : ''}
                    </span>
                    {r.is_active === false && <span className="badge-inactive">Inactive</span>}
                    <div className="item-actions">
                      <button className="btn-icon" onClick={() => startEditPayrollRule(r)} title="Edit">
                        <Edit size={16} />
                      </button>
                      <button
                        className="btn btn-secondary btn-sm"
                        onClick={() => togglePayrollRuleActive(r.payroll_rule_id, r.is_active !== false)}
                      >
                        {r.is_active === false ? 'Activate' : 'Deactivate'}
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {activeTab === 'access' && (
          <div className="settings-section">
            <h2>Access Control</h2>
            <div className="settings-section">
              <h3>Create User</h3>
              <form onSubmit={addUser} className="inline-form">
                <input 
                  placeholder="Username" 
                  value={newUserName} 
                  onChange={e => setNewUserName(e.target.value)}
                  required
                />
                <input 
                  type="password"
                  placeholder="Password" 
                  value={newUserPassword} 
                  onChange={e => setNewUserPassword(e.target.value)}
                  required
                />
                <select value={newUserRoleId} onChange={e => setNewUserRoleId(e.target.value)} required>
                  <option value="">Select Role</option>
                  {roleList.map(role => (
                    <option key={role.role_id} value={role.role_id}>{role.role_name}</option>
                  ))}
                </select>
                <select value={newUserGroupId} onChange={e => setNewUserGroupId(e.target.value)}>
                  <option value="">Group (Optional)</option>
                  {groupList.filter(g => g.is_active !== false).map(g => (
                    <option key={g.g_cid} value={g.g_cid}>{g.g_company_name}</option>
                  ))}
                </select>
                <select value={newUserSubCid} onChange={e => setNewUserSubCid(e.target.value)}>
                  <option value="">Sub Company (Optional)</option>
                  {subCompanyList.filter(sc => sc.is_active !== false).map(sc => (
                    <option key={sc.s_cmp_id} value={sc.s_cmp_id}>{sc.s_company_name}</option>
                  ))}
                </select>
                <select value={newUserBranchId} onChange={e => setNewUserBranchId(e.target.value)}>
                  <option value="">Branch (Optional)</option>
                  {availableBranches.filter(b => b.is_active !== false).map(b => (
                    <option key={b.brn_id} value={b.brn_id}>{b.branch_name}</option>
                  ))}
                </select>
                <div className="inline-form-actions">
                  <button type="submit" className="btn btn-primary">Create User</button>
                </div>
              </form>
              <div className="items-grid">
                {userList.length === 0 ? (
                  <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '2rem', color: 'var(--gray-500)' }}>
                    No users found
                  </div>
                ) : (
                  userList.map(u => (
                    <div key={u.user_id} className="item-card">
                      <span>
                        {u.username} - {u.role?.role_name || 'Role'}
                        {u.g_cid ? ` | ${u.g_cid}` : ''}
                        {u.s_cid ? ` | ${u.s_cid}` : ''}
                        {u.brn_id ? ` | ${u.brn_id}` : ''}
                        {u.is_active === false ? ' (Inactive)' : ''}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="settings-section">
              <h3>Role Permissions</h3>
              <form onSubmit={saveRolePermissions} className="inline-form">
                <select value={selectedRoleId} onChange={e => handleSelectRole(e.target.value)} required>
                  <option value="">Select Role</option>
                  {roleList.map(role => (
                    <option key={role.role_id} value={role.role_id}>{role.role_name}</option>
                  ))}
                </select>
                <textarea
                  rows="6"
                  placeholder="Permissions JSON"
                  value={rolePermissionsText}
                  onChange={e => setRolePermissionsText(e.target.value)}
                  style={{ width: '100%' }}
                />
                <div className="inline-form-actions">
                  <button type="submit" className="btn btn-primary">Save Permissions</button>
                </div>
              </form>
            </div>
          </div>
        )}

        {activeTab === 'defaults' && (
          <div className="settings-section">
            <h2>Defaults</h2>
            <form onSubmit={saveAttendanceDefault} className="inline-form">
              <label className="checkbox-inline">Attendance Default Status</label>
              <select value={attendanceDefault} onChange={e => setAttendanceDefault(e.target.value)} required>
                <option value="Present">Present</option>
                <option value="Absent">Absent</option>
                <option value="WFH">WFH</option>
                <option value="Leave">Leave</option>
                <option value="Holiday">Holiday</option>
              </select>
              <div className="inline-form-actions">
                <button type="submit" className="btn btn-primary">Save Default</button>
              </div>
            </form>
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
