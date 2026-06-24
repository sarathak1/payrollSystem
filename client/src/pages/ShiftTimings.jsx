import React, { useState, useEffect } from 'react'

export default function ShiftTimings() {
  const [shiftName, setShiftName] = useState('')
  const [shiftIdInput, setShiftIdInput] = useState('')
  const [shiftIdDirty, setShiftIdDirty] = useState(false)
  const [startTime, setStartTime] = useState('')
  const [endTime, setEndTime] = useState('')
  const [minHrsHalfDay, setMinHrsHalfDay] = useState('')
  const [minHrsFullDay, setMinHrsFullDay] = useState('')
  const [lateAllowedMinutes, setLateAllowedMinutes] = useState('')
  const [list, setList] = useState([])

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
    fetch('/api/shift-timings')
      .then(r => r.json())
      .then(d => Array.isArray(d) ? setList(d) : setList([]))
      .catch(() => setList([]))
  }, [])

  useEffect(() => {
    if (!shiftIdDirty) setShiftIdInput(getNextId(list, 'shift_id', 'SHFT-', 4))
  }, [list, shiftIdDirty])

  const submit = async (e) => {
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
      setList(prev => [...prev, r])
      setShiftName('')
      setShiftIdInput('')
      setShiftIdDirty(false)
      setStartTime('')
      setEndTime('')
      setMinHrsHalfDay('')
      setMinHrsFullDay('')
      setLateAllowedMinutes('')
    }
  }

  return (
    <section className="card">
      <h3 style={{ marginBottom: 0 }}>Shift Timings</h3>
      <form onSubmit={submit}>
        <div className="form-group">
          <input placeholder="Shift ID" value={shiftIdInput}
            onChange={e => { setShiftIdInput(e.target.value); setShiftIdDirty(true) }} required />
        </div>
        <div className="form-group">
          <input placeholder="Shift Name" value={shiftName} onChange={e => setShiftName(e.target.value)} required />
        </div>
        <div className="form-group">
          <input type="time" placeholder="Start Time" value={startTime} onChange={e => setStartTime(e.target.value)} required />
        </div>
        <div className="form-group">
          <input type="time" placeholder="End Time" value={endTime} onChange={e => setEndTime(e.target.value)} required />
        </div>
        <div className="form-group">
          <input type="number" step="0.5" placeholder="Min Hrs Half Day" value={minHrsHalfDay} onChange={e => setMinHrsHalfDay(e.target.value)} required />
        </div>
        <div className="form-group">
          <input type="number" step="0.5" placeholder="Min Hrs Full Day" value={minHrsFullDay} onChange={e => setMinHrsFullDay(e.target.value)} required />
        </div>
        <div className="form-group">
          <input type="number" step="1" min="0" placeholder="Late Allowed Minutes" value={lateAllowedMinutes} onChange={e => setLateAllowedMinutes(e.target.value)} />
        </div>
        <button type="submit" className="btn btn-primary">Add</button>
      </form>
      <ul style={{ marginTop: '1rem' }}>
        {list.map((s) => (
          <li key={s.shift_id} style={{ padding: '0.75rem', borderBottom: '1px solid var(--color-gray-100)' }}>
            {s.shift_id} - {s.shift_name} ({s.start_time} - {s.end_time}) Late: {s.late_allowed_minutes || 0}min
          </li>
        ))}
      </ul>
    </section>
  )
}
