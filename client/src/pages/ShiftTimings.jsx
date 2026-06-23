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

  const inputClass = 'w-full px-4 py-3 border border-gray-300 rounded-lg text-[0.9375rem] text-gray-900 bg-white transition-colors duration-150 focus:outline-none focus:border-blue-500 focus:shadow-[0_0_0_3px_var(--color-primary-50)]'
  const btnPrimary = 'inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg text-[0.9375rem] font-medium border border-blue-600 bg-blue-600 text-white cursor-pointer transition-colors duration-150 hover:bg-blue-700 hover:border-blue-700'

  return (
    <section className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
      <h3 className="text-gray-900 mb-0">Shift Timings</h3>
      <form onSubmit={submit} className="flex flex-col gap-3">
        <input
          placeholder="Shift ID"
          value={shiftIdInput}
          onChange={e => { setShiftIdInput(e.target.value); setShiftIdDirty(true) }}
          required
          className={inputClass}
        />
        <input
          placeholder="Shift Name"
          value={shiftName}
          onChange={e => setShiftName(e.target.value)}
          required
          className={inputClass}
        />
        <input
          type="time"
          placeholder="Start Time"
          value={startTime}
          onChange={e => setStartTime(e.target.value)}
          required
          className={inputClass}
        />
        <input
          type="time"
          placeholder="End Time"
          value={endTime}
          onChange={e => setEndTime(e.target.value)}
          required
          className={inputClass}
        />
        <input
          type="number"
          step="0.5"
          placeholder="Min Hrs Half Day"
          value={minHrsHalfDay}
          onChange={e => setMinHrsHalfDay(e.target.value)}
          required
          className={inputClass}
        />
        <input
          type="number"
          step="0.5"
          placeholder="Min Hrs Full Day"
          value={minHrsFullDay}
          onChange={e => setMinHrsFullDay(e.target.value)}
          required
          className={inputClass}
        />
        <input
          type="number"
          step="1"
          min="0"
          placeholder="Late Allowed Minutes"
          value={lateAllowedMinutes}
          onChange={e => setLateAllowedMinutes(e.target.value)}
          className={inputClass}
        />
        <button type="submit" className={btnPrimary}>Add</button>
      </form>
      <ul className="mt-4">
        {list.map((s) => (
          <li key={s.shift_id} className="py-3 px-3 border-b border-gray-100 last:border-b-0">
            {s.shift_id} - {s.shift_name} ({s.start_time} - {s.end_time}) Late: {s.late_allowed_minutes || 0}min
          </li>
        ))}
      </ul>
    </section>
  )
}
