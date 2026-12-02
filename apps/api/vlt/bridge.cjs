// Keep native ESM loading for the original game engines under Nest's CommonJS build.
exports.loadVlt = () => import('./server/index.js');
