const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const { mongoUri, jwtSecret, port } = require('./config');
const { Customer, Hub, Parcel } = require('./models');
const requestLogger = require('./middleware/requestLogger');
const notFound = require('./middleware/notFound');
const errorHandler = require('./middleware/errorHandler');
const routes = require('./routes');
require('./listeners/notificationListener');

const app = express();
app.use(requestLogger);
app.use(cors({ exposedHeaders: ['X-Cache'] }));
app.use(express.json());
app.use('/api/v1', routes);
const path = require('node:path');
const dist = path.resolve(__dirname, '../frontend/dist');
if (require('node:fs').existsSync(path.join(dist, 'index.html'))) {
  app.use(express.static(dist));
  app.get(['/', '/book', '/my-parcels', '/agent', '/admin'], (req, res) => res.sendFile(path.join(dist, 'index.html')));
}
app.use(notFound);
app.use(errorHandler);

async function start() {
  if (!mongoUri || !jwtSecret) throw new Error('Set MONGO_URI and JWT_SECRET in the root .env file');
  await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 5000 });
  await Promise.all([Customer.init(), Hub.init(), Parcel.init()]);
  return new Promise((resolve, reject) => {
    const server = app.listen(port, process.env.HOST || '0.0.0.0', error => {
      if (error) return reject(error);
      resolve(server);
    });
  });
}

module.exports = { start };

if (require.main === module) start().then(server => {
  console.log(`SwiftParcel listening on port ${server.address().port}`);
}).catch(async error => {
  console.error('Could not start API:', error.message);
  await mongoose.disconnect();
  process.exitCode = 1;
});
