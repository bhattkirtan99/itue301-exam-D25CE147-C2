const mongoose = require('mongoose');
const { mongoUri } = require('./config');
const { Hub } = require('./models');

const hubs = [
  { name: 'Charusat Dispatch', city: 'Changa', pincode: '388421', isOperational: true },
  { name: 'Sabarmati Hub', city: 'Ahmedabad', pincode: '380005', isOperational: true },
  { name: 'Vishwamitri Depot', city: 'Vadodara', pincode: '390011', isOperational: false },
];

async function seedHubs() {
  for (const hub of hubs) {
    await Hub.updateOne({ name: hub.name, pincode: hub.pincode }, { $setOnInsert: hub }, { upsert: true, runValidators: true });
  }
  console.log('Seeded three hubs');
}

module.exports = { seedHubs };

if (require.main === module) mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 5000 }).then(seedHubs).catch(error => {
  console.error('Seed failed:', error.message);
  process.exitCode = 1;
}).finally(() => mongoose.disconnect());
