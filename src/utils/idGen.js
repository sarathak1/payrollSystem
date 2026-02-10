function generateEmpId(sub, count) {
  const prefix = `${sub.emp_prefix ?? ''}${sub.com_prefix ?? ''}`;
  const number = String(count + 1).padStart(5, '0');
  const suffix = sub.emp_suffix ?? '';
  let id = `${prefix}${number}${suffix}`;
  if (id.length > 9) id = id.substring(0, 9);
  return id;
}

module.exports = { generateEmpId };
