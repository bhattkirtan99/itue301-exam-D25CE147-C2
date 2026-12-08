const mongoose = require('mongoose');
const { Schema } = mongoose;

const roles = ['customer', 'agent', 'admin'];
const services = ['standard', 'express'];
const flow = ['booked', 'in-transit', 'out-for-delivery', 'delivered'];
const customerSchema = new Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/ },
  password: { type: String, required: true, select: false },
  phone: String,
  role: { type: String, enum: roles, default: 'customer' },
}, { timestamps: true });
const hubSchema = new Schema({
  name: { type: String, required: true, trim: true },
  city: { type: String, required: true, trim: true },
  pincode: { type: String, required: true, match: /^\d{6}$/ },
  isOperational: { type: Boolean, default: true },
}, { timestamps: true });
const parcelSchema = new Schema({
  trackingId: { type: String, required: true, unique: true },
  customerId: { type: Schema.Types.ObjectId, ref: 'Customer', required: true },
  originHubId: { type: Schema.Types.ObjectId, ref: 'Hub', required: true },
  destinationCity: { type: String, required: true, trim: true },
  weightKg: { type: Number, required: true, min: 0.1, max: 30 },
  serviceType: { type: String, enum: services, default: 'standard' },
  charge: { type: Number, required: true, min: 0 },
  status: { type: String, enum: [...flow, 'cancelled'], default: 'booked' },
}, { timestamps: true });
parcelSchema.index({ customerId: 1, createdAt: -1 });

module.exports = {
  Customer: mongoose.model('Customer', customerSchema, 'Customer'),
  Hub: mongoose.model('Hub', hubSchema, 'Hub'),
  Parcel: mongoose.model('Parcel', parcelSchema, 'Parcel'),
  services,
  flow,
};
