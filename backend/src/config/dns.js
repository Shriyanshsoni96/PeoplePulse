const dns = require('node:dns');
const logger = require('../utils/logger');

const PUBLIC_RESOLVERS = ['8.8.8.8', '1.1.1.1'];
const isLoopback = (server) => /^(127\.|\[?::1(\]|$))/.test(server);

// Some Windows setups leave Node with only a dead loopback resolver, which breaks the
// mongodb+srv lookup (querySrv ECONNREFUSED) although the OS itself resolves fine.
// The fallback applies to this process only; system DNS settings are never touched.
function applyDnsFallback(mongoUri, resolver = dns) {
  if (!mongoUri.startsWith('mongodb+srv://')) return false;
  if (!resolver.getServers().every(isLoopback)) return false;
  resolver.setServers(PUBLIC_RESOLVERS);
  logger.warn('dns_fallback_applied', { reason: 'only loopback resolvers configured', scope: 'process' });
  return true;
}

module.exports = { applyDnsFallback };
