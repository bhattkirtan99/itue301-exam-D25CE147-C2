const { setTimeout: delay } = require('node:timers/promises');
const parcelEvents = require('../events/parcelEvents');

parcelEvents.on('parcel-booked', async ({ trackingId, destinationCity, email }) => {
  try {
    console.log(`[NOTIFY] start ${new Date().toISOString()} ${trackingId}`);
    await delay(2000);
    if (!email) throw new Error('Missing notification recipient');
    console.log(`[NOTIFY] done ${new Date().toISOString()} ${trackingId} → ${destinationCity}`);
  } catch (error) {
    console.error('[NOTIFY] failed', trackingId, error.message);
  }
});
