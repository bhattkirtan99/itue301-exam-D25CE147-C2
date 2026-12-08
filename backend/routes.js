const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const NodeCache = require('node-cache');
const { randomUUID } = require('node:crypto');
const { jwtSecret } = require('./config');
const { Customer, Hub, Parcel, flow } = require('./models');
const authGuard = require('./middleware/authGuard');
const authorize = require('./middleware/authorize');
const validateParcel = require('./middleware/validateParcel');
const parcelEvents = require('./events/parcelEvents');

const router = express.Router();
const cache = new NodeCache({ stdTTL: 60 });
const hubsKey = 'hubs:all';
let hubsRevision = 0;
const fail = (res, status, message) => res.status(status).json({ success: false, message });
const success = (res, status, data) => res.status(status).json({ success: true, data });

function publicCustomer({ _id, name, email, phone, role }) {
  return { id: _id, name, email, phone, role };
}

router.post('/auth/register', async (req, res) => {
  const { name, email, password, phone } = req.body || {};
  if (typeof name !== 'string' || !name.trim() || typeof email !== 'string' ||
      typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password) > 72 ||
      (phone !== undefined && typeof phone !== 'string')) {
    return fail(res, 400, 'Provide a name, email and password with at least 8 characters and at most 72 bytes');
  }
  const hash = await bcrypt.hash(password, 10);
  const customer = await Customer.create({ name, email, password: hash, phone });
  return success(res, 201, publicCustomer(customer));
});

router.post('/auth/login', async (req, res) => {
  const { email, password } = req.body || {};
  if (typeof email !== 'string' || typeof password !== 'string' || Buffer.byteLength(password) > 72) {
    return fail(res, 400, 'Provide an email and password');
  }
  const customer = await Customer.findOne({ email: email.trim().toLowerCase() }).select('+password');
  if (!customer || !await bcrypt.compare(password, customer.password)) {
    return fail(res, 401, 'Invalid email or password');
  }
  const token = jwt.sign({ id: String(customer._id), role: customer.role }, jwtSecret, { expiresIn: '1h' });
  return success(res, 200, { customer: publicCustomer(customer), token });
});

router.get('/hubs', async (req, res) => {
  const cached = cache.get(hubsKey);
  if (cached !== undefined) {
    res.set('X-Cache', 'HIT');
    return success(res, 200, cached);
  }
  const revision = hubsRevision;
  const hubs = await Hub.find().sort({ name: 1 }).lean();
  if (revision === hubsRevision) cache.set(hubsKey, hubs);
  res.set('X-Cache', 'MISS');
  return success(res, 200, hubs);
});

router.patch('/hubs/:id', authGuard, authorize('agent'), async (req, res) => {
  const { isOperational } = req.body || {};
  if (isOperational !== undefined && typeof isOperational !== 'boolean') {
    return fail(res, 400, 'isOperational must be a boolean');
  }
  const hub = isOperational === undefined
    ? await Hub.findByIdAndUpdate(req.params.id, [{ $set: { isOperational: { $not: ['$isOperational'] } } }], { returnDocument: 'after', updatePipeline: true })
    : await Hub.findByIdAndUpdate(req.params.id, { isOperational }, { returnDocument: 'after' });
  if (!hub) return fail(res, 404, 'Hub not found');
  hubsRevision += 1;
  cache.del(hubsKey);
  return success(res, 200, hub);
});

router.post('/parcels', authGuard, authorize('customer'), validateParcel, async (req, res) => {
  const { originHubId, destinationCity, weightKg, serviceType } = req.body;
  const hub = await Hub.findById(originHubId);
  if (!hub?.isOperational) return fail(res, 400, 'Origin hub is missing or closed');
  const customer = await Customer.findById(req.user.id).select('email');
  if (!customer) return fail(res, 401, 'Customer account no longer exists');
  const charge = Math.round((50 + 20 * weightKg) * (serviceType === 'express' ? 1.5 : 1));
  const parcel = await Parcel.create({
    trackingId: `SP-${randomUUID()}`,
    customerId: customer._id, originHubId, destinationCity, weightKg, serviceType, charge,
  });
  parcelEvents.emit('parcel-booked', {
    trackingId: parcel.trackingId, destinationCity: parcel.destinationCity, email: customer.email,
  });
  return success(res, 201, parcel);
});

router.get('/parcels/my', authGuard, authorize('customer'), async (req, res) => {
  const parcels = await Parcel.find({ customerId: req.user.id })
    .sort({ createdAt: -1 }).populate('originHubId', 'name city');
  return success(res, 200, parcels);
});

function parcelQuery(id) {
  return id.startsWith('SP-') ? { trackingId: id } : { _id: id };
}

router.patch('/parcels/:id/cancel', authGuard, authorize('customer'), async (req, res) => {
  const parcel = await Parcel.findOne(parcelQuery(req.params.id));
  if (!parcel) return fail(res, 404, 'Parcel not found');
  if (String(parcel.customerId) !== req.user.id) return fail(res, 403, 'You do not own this parcel');
  const updated = await Parcel.findOneAndUpdate(
    { _id: parcel._id, customerId: req.user.id, status: 'booked' },
    { status: 'cancelled' }, { returnDocument: 'after' },
  ).populate('originHubId', 'name city');
  if (!updated) return fail(res, 400, 'Only a booked parcel can be cancelled');
  return success(res, 200, updated);
});

router.patch('/parcels/:id/status', authGuard, authorize('agent'), async (req, res) => {
  const { status } = req.body || {};
  const parcel = await Parcel.findOne(parcelQuery(req.params.id));
  if (!parcel) return fail(res, 404, 'Parcel not found');
  const current = flow.indexOf(parcel.status);
  if (current < 0 || current >= flow.length - 1 || status !== flow[current + 1]) {
    return fail(res, 400, 'Select the next status in the delivery sequence');
  }
  const updated = await Parcel.findOneAndUpdate(
    { _id: parcel._id, status: parcel.status }, { status }, { returnDocument: 'after' },
  );
  if (!updated) return fail(res, 409, 'Parcel status changed. Check its current status and retry');
  return success(res, 200, updated);
});


router.get('/operations', authGuard, authorize('agent', 'admin'), async (req, res) => {
  const parcels = await Parcel.find().sort({ createdAt: -1 })
    .select('trackingId destinationCity weightKg serviceType charge status createdAt')
    .lean();
  const hubs = await Hub.find().sort({ name: 1 }).lean();
  return success(res, 200, { parcels, hubs });
});

module.exports = router;
