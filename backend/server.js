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
app.use(notFound);
app.use(errorHandler);

async function start() {
  if (!mongoUri || !jwtSecret) throw new Error('Set MONGO_URI and JWT_SECRET in the root .env file');
  await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 5000 });
  await Promise.all([Customer.init(), Hub.init(), Parcel.init()]);
  app.listen(port, '0.0.0.0', () => console.log(`SwiftParcel API listening on port ${port}`));
}

start().catch(async error => {
  console.error('Could not start API:', error.message);
  await mongoose.disconnect();
  process.exitCode = 1;
});
