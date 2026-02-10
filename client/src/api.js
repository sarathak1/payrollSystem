export async function createGroup(group) {
  const res = await fetch('/api/group-companies', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(group)
  })
  return res.json()
}

export async function fetchGroups() {
  const res = await fetch('/api/group-companies')
  return res.json()
}

export async function fetchSubGroups() {
  const res = await fetch('/api/sub-companies')
  return res.json()
}
