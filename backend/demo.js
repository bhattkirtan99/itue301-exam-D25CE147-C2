const fs = require('node:fs');
const path = require('node:path');
const { randomBytes } = require('node:crypto');
const { MongoClient } = require('mongoose').mongo;
const mongoose = require('mongoose');
const bcrypt = require('bcrypt');

module.exports = async function demo() {
  const directory = path.resolve(__dirname, '../.swiftparcel');
  fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
  const settingsPath = path.join(directory, 'demo.json');
  const localUri = 'mongodb://127.0.0.1:27017/swiftparcel_demo';
  let settings;
  if (fs.existsSync(settingsPath)) {
    settings = JSON.parse(fs.readFileSync(settingsPath, 'utf8'));
  } else {
    const client = new MongoClient(localUri, { serverSelectionTimeoutMS: 1500 });
    let useLocal = false;
    try {
      await client.db().command({ listCollections: 1, nameOnly: true });
      useLocal = true;
    } catch {
      console.log('Starting a private MongoDB for this demo. The first run requires Internet.');
    } finally {
      await client.close();
    }
    settings = {
      useLocal, secret: randomBytes(32).toString('hex'),
      accounts: ['customer', 'agent', 'admin'].map(role => ({
        role, email: role + '-' + randomBytes(3).toString('hex') + '@example.test',
        password: randomBytes(12).toString('base64url'),
      })),
    };
    fs.writeFileSync(settingsPath, JSON.stringify(settings, null, 2), { flag: 'wx', mode: 0o600 });
  }

  let database;
  let server;
  async function close() {
    if (server) await new Promise(resolve => server.close(resolve));
    await mongoose.disconnect();
    if (database) await database.stop({ doCleanup: false });
  }
  try {
    process.env.MONGO_URI = localUri;
    if (!settings.useLocal) {
      const { MongoMemoryServer } = require('mongodb-memory-server-core');
      const dbPath = path.join(directory, 'mongodb');
      fs.mkdirSync(dbPath, { recursive: true });
      database = await MongoMemoryServer.create({
        binary: { version: '8.0.12', downloadDir: path.join(directory, 'bin') },
        instance: { dbPath, storageEngine: 'wiredTiger', ip: '127.0.0.1' },
      });
      process.env.MONGO_URI = database.getUri('swiftparcel_demo');
    }
    process.env.JWT_SECRET = settings.secret;
    process.env.PORT = process.env.SWIFTPARCEL_PORT || '3100';
    process.env.HOST = '127.0.0.1';
    const { Customer } = require('./models');
    const { seedHubs } = require('./seed');
    await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 5000 });
    await Customer.init();
    await seedHubs();
    for (const account of settings.accounts) {
      const password = await bcrypt.hash(account.password, 10);
      await Customer.updateOne(
        { email: account.email },
        { $setOnInsert: { name: 'Demo ' + account.role, role: account.role, password } },
        { upsert: true, runValidators: true },
      );
    }
    server = await require('./server').start();
    const url = 'http://127.0.0.1:' + server.address().port;
    const response = await fetch(url + '/api/v1/hubs', { signal: AbortSignal.timeout(10000) });
    if (!response.ok || !Array.isArray((await response.json()).data)) {
      throw new Error('The local hub API failed its startup check.');
    }
    console.log('Open ' + url + ' to use SwiftParcel');
    console.log('Demo database:', process.env.MONGO_URI);
    console.table(settings.accounts);
    for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => close().catch(console.error));
  } catch (error) {
    await close();
    if (error.code === 'EADDRINUSE') throw new Error('Port already in use. Stop the earlier demo with Ctrl+C or set SWIFTPARCEL_PORT.');
    throw error;
  }
};
