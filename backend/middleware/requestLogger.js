const { performance } = require('node:perf_hooks');

module.exports = (req, res, next) => {
  const start = performance.now();
  res.on('finish', () => {
    const elapsed = (performance.now() - start).toFixed(2);
    console.log(`[${req.method}] [${req.originalUrl.split('?')[0]}] [${res.statusCode}] [${elapsed} ms]`);
  });
  next();
};
