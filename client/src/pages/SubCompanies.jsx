import React, { useState, useEffect } from 'react'
import { Edit, Trash2 } from 'lucide-react'
import { useToast } from '../components/Toast'
import ConfirmDialog from '../components/ConfirmDialog'

export default function SubCompanies() {
  const toast = useToast()

  const [groups, setGroups] = useState([])
  const [list, setList] = useState([])

  // Form fields
  const [scid, setScid] = useState('')
  const [gcid, setGcid] = useState('')
  const [sname, setSname] = useState('')
  const [empPrefix, setEmpPrefix] = useState('')
  const [empSuffix, setEmpSuffix] = useState('')
  const [comPrefix, setComPrefix] = useState('')
  const [comSuffix, setComSuffix] = useState('')
  const [empIdStart, setEmpIdStart] = useState('')

  const [editing, setEditing] = useState(null)
  const [confirmDelete, setConfirmDelete] = useState(null)

  useEffect(() => {
    fetch('/api/group-companies')
      .then(r => r.json())
      .then(d => setGroups(Array.isArray(d) ? d : []))
      .catch(() => setGroups([]))
    fetch('/api/sub-companies')
      .then(r => r.json())
      .then(d => setList(Array.isArray(d) ? d : []))
      .catch(() => setList([]))
  }, [])

  const resetForm = () => {
    setScid('')
    setGcid('')
    setSname('')
    setEmpPrefix('')
    setEmpSuffix('')
    setComPrefix('')
    setComSuffix('')
    setEmpIdStart('')
    setEditing(null)
  }

  const startEdit = (s) => {
    setEditing(s)
    setScid(s.s_cmp_id)
    setGcid(s.g_cid)
    setSname(s.s_company_name)
    setEmpPrefix(s.emp_prefix || '')
    setEmpSuffix(s.emp_suffix || '')
    setComPrefix(s.com_prefix || '')
    setComSuffix(s.com_suffix || '')
    setEmpIdStart(s.emp_id_start != null ? String(s.emp_id_start) : '')
  }

  const submit = async (e) => {
    e.preventDefault()
    const payload = {
      g_cid: gcid,
      s_company_name: sname,
      emp_prefix: empPrefix || null,
      emp_suffix: empSuffix || null,
      com_prefix: comPrefix || null,
      com_suffix: comSuffix || null,
      emp_id_start: empIdStart ? parseInt(empIdStart) : null,
    }

    if (editing) {
      const res = await fetch(`/api/sub-companies/${editing.s_cmp_id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      if (res.ok) {
        const r = await res.json()
        setList(prev => prev.map(s => s.s_cmp_id === editing.s_cmp_id ? r : s))
        resetForm()
        toast.success('Sub company updated')
      } else {
        toast.error('Failed to update sub company')
      }
    } else {
      const res = await fetch('/api/sub-companies', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ s_cmp_id: scid, ...payload }),
      })
      if (res.ok) {
        const r = await res.json()
        setList(prev => [...prev, r])
        resetForm()
        toast.success('Sub company added')
      } else {
        toast.error('Failed to add sub company')
      }
    }
  }

  const handleDelete = async () => {
    const id = confirmDelete
    const res = await fetch(`/api/sub-companies/${id}`, { method: 'DELETE' })
    if (res.ok) {
      setList(prev => prev.filter(s => s.s_cmp_id !== id))
      toast.success('Sub company deleted')
    } else {
      toast.error('Failed to delete sub company')
    }
    setConfirmDelete(null)
  }

  return (
    <div className="page-container">
      <div className="page-header">
        <h1>Sub Companies</h1>
      </div>

      <section className="card" style={{ marginBottom: '1.5rem' }}>
        <h3 style={{ marginBottom: 0 }}>{editing ? 'Edit Sub Company' : 'Add Sub Company'}</h3>
        <form onSubmit={submit} style={{ marginTop: '1.25rem' }}>
          <div className="form-row">
            <div className="form-group">
              <label>Sub Company ID *</label>
              <input
                placeholder="e.g. SC001"
                value={scid}
                onChange={e => setScid(e.target.value)}
                required
                disabled={!!editing}
              />
            </div>
            <div className="form-group">
              <label>Sub Company Name *</label>
              <input
                placeholder="Full company name"
                value={sname}
                onChange={e => setSname(e.target.value)}
                required
              />
            </div>
            <div className="form-group">
              <label>Group Company *</label>
              <select value={gcid} onChange={e => setGcid(e.target.value)} required>
                <option value="">Select Group Company</option>
                {groups.filter(g => g.is_active !== false).map(g => (
                  <option key={g.g_cid} value={g.g_cid}>{g.g_cid} - {g.g_company_name}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label>
                Employee ID Prefix <span className="font-normal text-gray-500">(max 4 chars)</span>
              </label>
              <input
                placeholder="e.g. EMP"
                value={empPrefix}
                onChange={e => setEmpPrefix(e.target.value.toUpperCase().slice(0, 4))}
                maxLength={4}
                title="Prepended to every generated employee ID"
              />
            </div>
            <div className="form-group">
              <label>
                Employee ID Suffix <span className="font-normal text-gray-500">(max 4 chars)</span>
              </label>
              <input
                placeholder="e.g. A"
                value={empSuffix}
                onChange={e => setEmpSuffix(e.target.value.toUpperCase().slice(0, 4))}
                maxLength={4}
                title="Appended to every generated employee ID"
              />
            </div>
            <div className="form-group">
              <label>
                Company Prefix <span className="font-normal text-gray-500">(max 4 chars)</span>
              </label>
              <input
                placeholder="e.g. CO"
                value={comPrefix}
                onChange={e => setComPrefix(e.target.value.toUpperCase().slice(0, 4))}
                maxLength={4}
              />
            </div>
            <div className="form-group">
              <label>
                Company Suffix <span className="font-normal text-gray-500">(max 4 chars)</span>
              </label>
              <input
                placeholder="e.g. X"
                value={comSuffix}
                onChange={e => setComSuffix(e.target.value.toUpperCase().slice(0, 4))}
                maxLength={4}
              />
            </div>
            <div className="form-group">
              <label>Employee ID Start Number</label>
              <input
                type="number"
                placeholder="e.g. 1"
                value={empIdStart}
                onChange={e => setEmpIdStart(e.target.value)}
                min={1}
              />
            </div>
          </div>

          <div className="flex gap-2 mt-2">
            <button type="submit" className="btn btn-primary">
              {editing ? 'Update Sub Company' : 'Add Sub Company'}
            </button>
            {editing && (
              <button type="button" className="btn btn-secondary" onClick={resetForm}>Cancel</button>
            )}
          </div>
        </form>
      </section>

      <section className="card">
        <h3 style={{ marginBottom: 0 }}>Sub Companies List</h3>
        <div className="table-wrapper" style={{ marginTop: '1.25rem' }}>
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Name</th>
                <th>Group</th>
                <th>Emp Prefix</th>
                <th>Emp Suffix</th>
                <th>Com Prefix</th>
                <th>ID Start</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {list.length === 0 ? (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', color: 'var(--color-gray-400)', padding: '3rem' }}>No sub companies found</td>
                </tr>
              ) : list.map(s => {
                const group = groups.find(g => g.g_cid === s.g_cid)
                return (
                  <tr key={s.s_cmp_id}>
                    <td>{s.s_cmp_id}</td>
                    <td>{s.s_company_name}</td>
                    <td>{group?.g_company_name || s.g_cid}</td>
                    <td>{s.emp_prefix || '—'}</td>
                    <td>{s.emp_suffix || '—'}</td>
                    <td>{s.com_prefix || '—'}</td>
                    <td>{s.emp_id_start != null ? s.emp_id_start : '—'}</td>
                    <td>
                      <div className="table-actions">
                        <button className="btn-icon" onClick={() => startEdit(s)} title="Edit">
                          <Edit size={16} />
                        </button>
                        <button className="btn-icon btn-icon-danger" onClick={() => setConfirmDelete(s.s_cmp_id)} title="Delete">
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>

      <ConfirmDialog
        isOpen={!!confirmDelete}
        message="Delete this sub company? This cannot be undone."
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  )
}
