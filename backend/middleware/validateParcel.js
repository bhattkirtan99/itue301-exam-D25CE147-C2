const { services } = require('../models');

module.exports = (req, res, next) => {
  const { destinationCity, weightKg, serviceType, originHubId } = req.body || {};
  if (typeof destinationCity !== 'string' || !destinationCity.trim() ||
      !Number.isFinite(weightKg) || weightKg < 0.1 || weightKg > 30 ||
      !services.includes(serviceType) || typeof originHubId !== 'string' || !originHubId) {
    return res.status(400).json({
      success: false,
      message: 'Provide an origin hub, destination city, numeric weight from 0.1 to 30 kg, and a valid service type',
    });
  }
  next();
};
