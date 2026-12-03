require('dotenv').config();
const fs = require('fs');
const path = require('path');
const express = require('express');
const cors = require('cors');

const authRoutes = require('./routes/auth');
const employeeRoutes = require('./routes/employees');
const payrollRoutes = require('./routes/payroll');
const microloanRoutes = require('./routes/microloans');
const securityRoutes = require('./routes/security');
const notificationRoutes = require('./routes/notifications');
const {
  validateProductionSecurityConfig,
  securityHeaders,
  buildCorsOriginValidator,
  createRateLimiter
} = require('./middleware/security');

validateProductionSecurityConfig();

const app = express();
const PORT = process.env.PORT || 5000;

app.disable('x-powered-by');
app.set('trust proxy', 1);

// Security Headers & CORS Allowlist
app.use(securityHeaders);

const allowedHeaders = ['Content-Type', 'Authorization'];
if (process.env.NODE_ENV !== 'production' && process.env.ALLOW_DEV_HEADER_AUTH === 'true') {
  allowedHeaders.push('x-user-role', 'X-User-Role');
}

const corsValidator = buildCorsOriginValidator();
app.use(cors((req, callback) => {
  const origin = req.header('Origin');
  const selfOrigin = `${req.protocol}://${req.get('host')}`;
  if (!origin || origin === selfOrigin) {
    return callback(null, {
      origin: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders,
      credentials: true
    });
  }
  corsValidator(origin, (err, allowed) => {
    if (err) return callback(err);
    callback(null, {
      origin: allowed,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders,
      credentials: true
    });
  });
}));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: false, limit: '1mb' }));

// Rate Limiting (Brute-force protection on auth + general API quota)
const authLoginLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 20,
  keyPrefix: 'auth-login',
  message: 'Too many login attempts from this IP. Please try again in 15 minutes.'
});
const apiGeneralLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 300,
  keyPrefix: 'api-general',
  message: 'API rate limit exceeded. Please slow down requests.'
});

app.use('/api/auth/login', authLoginLimiter);
app.use('/api', apiGeneralLimiter);

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/employees', employeeRoutes);
app.use('/api/payroll', payrollRoutes);
app.use('/api/microloans', microloanRoutes);
app.use('/api/security', securityRoutes);
app.use('/api/notifications', notificationRoutes);

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'online',
    service: 'Microfinancial Management System (MMS) HR & Payroll API',
    version: '2.4.0',
    timestamp: new Date().toISOString()
  });
});

// Serve frontend build if available (supports single-domain cloud deployment on HostForge)
const clientDistPath = path.join(__dirname, '../client/dist');
if (fs.existsSync(clientDistPath)) {
  app.use(express.static(clientDistPath));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    res.sendFile(path.join(clientDistPath, 'index.html'));
  });
} else {
  app.get('/', (req, res) => {
    res.json({
      status: 'online',
      service: 'Microfinancial Management System (MMS) HR & Payroll API',
      version: '2.4.0',
      health: '/api/health'
    });
  });
}

// Global process resilience guards
const exitLog = path.join(__dirname, 'exit.log');

process.on('uncaughtException', (err) => {
  console.error('⚠️ Uncaught Exception:', err.stack || err.message);
  try { fs.appendFileSync(exitLog, `[${new Date().toISOString()}] Uncaught Exception: ${err.stack || err.message}\n`); } catch {}
});

process.on('unhandledRejection', (reason) => {
  console.error('⚠️ Unhandled Rejection:', reason);
  try { fs.appendFileSync(exitLog, `[${new Date().toISOString()}] Unhandled Rejection: ${reason}\n`); } catch {}
});

process.on('exit', (code) => {
  console.log(`🔴 Process exited with code ${code}`);
  try { fs.appendFileSync(exitLog, `[${new Date().toISOString()}] Process exit with code: ${code}\n`); } catch {}
});

process.on('SIGINT', () => {
  try { fs.appendFileSync(exitLog, `[${new Date().toISOString()}] Received SIGINT\n`); } catch {}
  process.exit(0);
});

process.on('SIGTERM', () => {
  try { fs.appendFileSync(exitLog, `[${new Date().toISOString()}] Received SIGTERM\n`); } catch {}
  process.exit(0);
});

// Global Express Error Handler (never leak stack traces in production)
app.use((err, req, res, next) => {
  if (err && err.message && err.message.startsWith('CORS origin')) {
    return res.status(403).json({ error: err.message });
  }
  const status = err?.status || 500;
  const isProd = process.env.NODE_ENV === 'production';
  res.status(status).json({
    error: isProd && status >= 500 ? 'Internal server error.' : (err?.message || 'Internal server error.')
  });
});

// Start Server
app.listen(PORT, () => {
  console.log(`🚀 MMS API Server running on http://localhost:${PORT}`);
  console.log(`🔐 Cryptography Engine: AES-256-GCM & OAuth 2.0 / JWT Enabled`);
  console.log(`📊 Target Database: PostgreSQL "micropayroll"`);
});
