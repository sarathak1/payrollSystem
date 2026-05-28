require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const p = new PrismaClient();
p.$connect()
  .then(() => p.$queryRaw`SELECT DATABASE() as db`)
  .then(r => { console.log('Connected to DB:', JSON.stringify(r)); p.$disconnect(); })
  .catch(e => { console.error(e); p.$disconnect(); });
