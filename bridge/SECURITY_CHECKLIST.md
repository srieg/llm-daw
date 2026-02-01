# Bridge Server Security Implementation Checklist

**Version:** 1.0
**Last Updated:** November 22, 2025
**Status:** Action Required

---

## CRITICAL - Implement Immediately (Within 24 Hours)

### 1. WebSocket Authentication
- [ ] Generate secure authentication token using `crypto.randomBytes(32)`
- [ ] Validate token on every WebSocket connection
- [ ] Extract token from query parameter or Authorization header
- [ ] Reject connections with invalid/missing tokens
- [ ] Log all authentication failures

**Priority:** CRITICAL
**File:** `websocketServer.js`
**Lines:** 22-35
**Estimated Time:** 2 hours

**Implementation:**
```javascript
// Add to constructor
this.authToken = crypto.randomBytes(32).toString('hex');

// Add to connection handler
const token = urlParams.searchParams.get('token') ||
              req.headers['authorization']?.replace('Bearer ', '');

if (!token || token !== this.authToken) {
  ws.close(1008, 'Authentication required');
  return;
}
```

---

### 2. Input Validation for Tool Execution
- [ ] Create InputValidator class
- [ ] Validate tool names (alphanumeric + underscore only)
- [ ] Validate tool arguments against schemas
- [ ] Sanitize string inputs (remove shell metacharacters)
- [ ] Enforce length limits on all inputs
- [ ] Whitelist allowed tool names

**Priority:** CRITICAL
**File:** `server.js`, `mcpClient.js`
**Lines:** 131-138, 99-117
**Estimated Time:** 3 hours

**Implementation:**
```javascript
static validateToolName(toolName) {
  if (!/^[a-z0-9_]+$/i.test(toolName)) {
    throw new Error('Invalid tool name');
  }
  return toolName;
}

static validateToolArgs(args) {
  // Sanitize each argument
  for (const [key, value] of Object.entries(args)) {
    if (typeof value === 'string') {
      args[key] = value.replace(/[;&|`$()<>]/g, '');
    }
  }
  return args;
}
```

---

### 3. Secure API Key Management
- [ ] Encrypt API key in memory
- [ ] Never log API key
- [ ] Clear API key from error messages
- [ ] Use environment variables only
- [ ] Implement key rotation mechanism

**Priority:** CRITICAL
**File:** `server.js`, `claudeController.js`
**Lines:** 19, 26-28
**Estimated Time:** 2 hours

**Implementation:**
```javascript
class SecureConfig {
  setApiKey(apiKey) {
    const key = crypto.randomBytes(32);
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv('aes-256-cbc', key, iv);

    this.encryptedApiKey = {
      encrypted: cipher.update(apiKey, 'utf8', 'hex') + cipher.final('hex'),
      iv: iv.toString('hex')
    };
    this.keyBuffer = key;
  }
}
```

---

### 4. MCP Path Validation
- [ ] Validate REAPER_MCP_PATH is absolute
- [ ] Check for path traversal patterns (.., ~)
- [ ] Verify directory exists and required files present
- [ ] Whitelist allowed base directories
- [ ] Use absolute path for Python executable

**Priority:** CRITICAL
**File:** `mcpClient.js`
**Lines:** 26-36
**Estimated Time:** 2 hours

**Implementation:**
```javascript
validateMcpPath(mcpPath) {
  const absolutePath = path.resolve(mcpPath);

  if (mcpPath.includes('..') || mcpPath.includes('~')) {
    throw new Error('Path traversal detected');
  }

  const allowedPaths = ['/Users/samriegel/PAI', '/opt/reaper-mcp'];
  const isAllowed = allowedPaths.some(base =>
    absolutePath.startsWith(path.resolve(base))
  );

  if (!isAllowed) {
    throw new Error('Path outside allowed directories');
  }

  return absolutePath;
}
```

---

### 5. Rate Limiting
- [ ] Install `limiter` or `express-rate-limit` package
- [ ] Implement per-client message rate limiting (30/min)
- [ ] Implement per-IP connection limiting (5 max)
- [ ] Implement global connection rate limiting (10/min)
- [ ] Enforce message size limits (100KB)
- [ ] Add rate limit logging

**Priority:** CRITICAL
**File:** `websocketServer.js`, `server.js`
**Lines:** All
**Estimated Time:** 3 hours

**Implementation:**
```bash
npm install limiter express-rate-limit
```

```javascript
import { RateLimiter } from 'limiter';

const clientLimiter = new RateLimiter({
  tokensPerInterval: 30,
  interval: 'minute'
});

const allowed = await clientLimiter.removeTokens(1);
if (!allowed) {
  this.sendError(ws, 'Rate limit exceeded');
  return;
}
```

---

## HIGH PRIORITY - Implement Within 1 Week

### 6. CORS Restrictions
- [ ] Define array of allowed origins
- [ ] Validate Origin header on each request
- [ ] Only set Access-Control-Allow-Origin for valid origins
- [ ] Remove wildcard (`*`) CORS
- [ ] Add credentials support if needed

**Priority:** HIGH
**File:** `server.js`
**Lines:** 172-181
**Estimated Time:** 30 minutes

**Implementation:**
```javascript
const ALLOWED_ORIGINS = [
  'http://localhost:3000',
  'http://localhost:5173'
];

this.app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (ALLOWED_ORIGINS.includes(origin)) {
    res.header('Access-Control-Allow-Origin', origin);
  }
  next();
});
```

---

### 7. WebSocket Origin Validation
- [ ] Add `verifyClient` callback to WebSocketServer
- [ ] Extract origin from request headers
- [ ] Compare against whitelist
- [ ] Reject connections from invalid origins
- [ ] Log rejected connections

**Priority:** HIGH
**File:** `websocketServer.js`
**Lines:** 19-20
**Estimated Time:** 30 minutes

**Implementation:**
```javascript
this.wss = new WebSocketServer({
  port: this.port,
  verifyClient: (info, callback) => {
    const origin = info.origin || info.req.headers.origin;
    const allowedOrigins = ['http://localhost:3000'];

    if (!allowedOrigins.includes(origin)) {
      callback(false, 403, 'Forbidden');
      return;
    }
    callback(true);
  }
});
```

---

### 8. Error Message Sanitization
- [ ] Create error sanitization function
- [ ] Return generic messages in production
- [ ] Show detailed errors only in development
- [ ] Never expose stack traces to clients
- [ ] Log full errors internally

**Priority:** HIGH
**File:** All files
**Estimated Time:** 1 hour

**Implementation:**
```javascript
sanitizeError(error) {
  if (process.env.NODE_ENV === 'production') {
    return 'An error occurred';
  }
  return error.message;
}
```

---

### 9. Session Management
- [ ] Create SessionManager class
- [ ] Track active sessions with timeouts
- [ ] Implement session expiration (30 min)
- [ ] Clean up expired sessions automatically
- [ ] Associate sessions with WebSocket clients

**Priority:** HIGH
**File:** `websocketServer.js`
**Estimated Time:** 2 hours

---

### 10. Conversation History Limits
- [ ] Set maximum history size (50 messages)
- [ ] Implement automatic pruning
- [ ] Keep system messages + recent context
- [ ] Add auto-clear on timeout (1 hour)
- [ ] Log when history is pruned

**Priority:** HIGH
**File:** `claudeController.js`
**Lines:** 12, 82-87
**Estimated Time:** 1 hour

**Implementation:**
```javascript
async sendMessage(userMessage) {
  if (this.conversationHistory.length >= 50) {
    const systemMessages = this.conversationHistory.slice(0, 2);
    const recentMessages = this.conversationHistory.slice(-20);
    this.conversationHistory = [...systemMessages, ...recentMessages];
    console.log('History pruned');
  }
  // ...
}
```

---

### 11. Tool Execution Confirmation
- [ ] Identify destructive tools
- [ ] Require user confirmation before execution
- [ ] Store pending tool executions
- [ ] Implement confirmation endpoint
- [ ] Add timeout for confirmations

**Priority:** HIGH
**File:** `claudeController.js`
**Lines:** 109-154
**Estimated Time:** 3 hours

**Implementation:**
```javascript
this.destructiveTools = new Set([
  'reaper_delete_track',
  'reaper_remove_all_tracks',
  'reaper_clear_project'
]);

if (destructiveToolUses.length > 0) {
  return {
    requiresConfirmation: true,
    confirmationId: crypto.randomBytes(16).toString('hex'),
    destructiveTools: destructiveToolUses
  };
}
```

---

### 12. Input Length Limits
- [ ] Limit WebSocket message size (100KB)
- [ ] Limit chat message text (10,000 chars)
- [ ] Limit HTTP request body (100KB)
- [ ] Limit message type length (50 chars)
- [ ] Limit tool argument lengths (1,000 chars per field)

**Priority:** HIGH
**File:** All files
**Estimated Time:** 1 hour

**Implementation:**
```javascript
if (data.length > 100000) {
  this.sendError(ws, 'Message too large');
  ws.close(1009, 'Message too large');
  return;
}
```

---

### 13. TLS/SSL for Production
- [ ] Generate/obtain SSL certificates
- [ ] Create HTTPS server for WebSocket
- [ ] Use WSS instead of WS in production
- [ ] Configure TLS options (key, cert)
- [ ] Enforce TLS in production mode

**Priority:** HIGH (Production only)
**File:** `websocketServer.js`, `server.js`
**Estimated Time:** 2 hours

**Implementation:**
```javascript
import https from 'https';
import fs from 'fs';

const tlsOptions = {
  key: fs.readFileSync('/path/to/key.pem'),
  cert: fs.readFileSync('/path/to/cert.pem')
};

const httpsServer = https.createServer(tlsOptions);
this.wss = new WebSocketServer({ server: httpsServer });
```

---

## MEDIUM PRIORITY - Implement Within 1 Month

### 14. Security Logging
- [ ] Install `winston` for structured logging
- [ ] Create security event log
- [ ] Create audit log for tool executions
- [ ] Log authentication failures
- [ ] Log rate limit violations
- [ ] Log suspicious activity
- [ ] Implement log rotation

**Priority:** MEDIUM
**Estimated Time:** 2 hours

**Dependencies:**
```bash
npm install winston
```

---

### 15. Security Headers
- [ ] Install `helmet` package
- [ ] Add Content Security Policy
- [ ] Add HSTS headers
- [ ] Add X-Content-Type-Options
- [ ] Add X-Frame-Options
- [ ] Add X-XSS-Protection

**Priority:** MEDIUM
**File:** `server.js`
**Estimated Time:** 30 minutes

**Dependencies:**
```bash
npm install helmet
```

**Implementation:**
```javascript
import helmet from 'helmet';

this.app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      connectSrc: ["'self'", 'wss://localhost:3002']
    }
  }
}));
```

---

### 16. Request ID Validation
- [ ] Validate request ID format
- [ ] Track processed request IDs
- [ ] Prevent request ID replay
- [ ] Clean old IDs after timeout
- [ ] Log duplicate requests

**Priority:** MEDIUM
**File:** `websocketServer.js`
**Estimated Time:** 1 hour

---

### 17. Cryptographically Secure Client IDs
- [ ] Replace Math.random() with crypto.randomBytes()
- [ ] Use 16+ byte random IDs
- [ ] Convert to hex string

**Priority:** MEDIUM
**File:** `websocketServer.js`
**Lines:** 151-153
**Estimated Time:** 5 minutes

**Implementation:**
```javascript
generateClientId() {
  return `client_${Date.now()}_${crypto.randomBytes(16).toString('hex')}`;
}
```

---

### 18. Process Environment Sanitization
- [ ] Don't spread entire process.env to subprocesses
- [ ] Only pass required environment variables
- [ ] Create whitelist of allowed env vars
- [ ] Document required environment variables

**Priority:** MEDIUM
**File:** `mcpClient.js`
**Lines:** 30-36
**Estimated Time:** 15 minutes

**Implementation:**
```javascript
env: {
  PATH: process.env.PATH,
  HOME: process.env.HOME,
  PYTHONPATH: process.env.PYTHONPATH,
  MCP_TOOL_PROFILE: 'dsl-production'
  // Don't use ...process.env
}
```

---

### 19. API Call Timeouts
- [ ] Set timeout for Claude API calls (30 seconds)
- [ ] Use AbortController
- [ ] Handle timeout errors
- [ ] Log timeout events

**Priority:** MEDIUM
**File:** `claudeController.js`
**Lines:** 96-102
**Estimated Time:** 30 minutes

**Implementation:**
```javascript
const controller = new AbortController();
const timeout = setTimeout(() => controller.abort(), 30000);

try {
  const response = await this.anthropic.messages.create({
    // ... options
  }, { signal: controller.signal });
} finally {
  clearTimeout(timeout);
}
```

---

## LOW PRIORITY - Ongoing Maintenance

### 20. Dependency Security
- [ ] Create package-lock.json
- [ ] Run npm audit regularly
- [ ] Update dependencies monthly
- [ ] Monitor security advisories
- [ ] Use Dependabot or similar

**Priority:** LOW
**Estimated Time:** 30 minutes monthly

**Commands:**
```bash
npm install --package-lock-only
npm audit
npm audit fix
```

---

### 21. Sensitive Data Logging
- [ ] Create log sanitization function
- [ ] Identify sensitive fields (password, token, key, secret)
- [ ] Redact sensitive data in logs
- [ ] Review all console.log statements
- [ ] Use structured logging

**Priority:** LOW
**Estimated Time:** 1 hour

---

### 22. Health Check Security
- [ ] Add authentication to /health endpoint
- [ ] Limit information exposure in production
- [ ] Remove version details
- [ ] Add rate limiting

**Priority:** LOW
**File:** `server.js`
**Lines:** 184-199
**Estimated Time:** 15 minutes

---

### 23. Additional Security Headers
- [ ] X-Content-Type-Options: nosniff
- [ ] X-Frame-Options: DENY
- [ ] X-XSS-Protection: 1; mode=block
- [ ] Referrer-Policy: strict-origin-when-cross-origin

**Priority:** LOW
**File:** `server.js`
**Estimated Time:** 10 minutes

---

## TESTING CHECKLIST

### Authentication Testing
- [ ] Test connection without token
- [ ] Test with invalid token
- [ ] Test with expired token
- [ ] Test token in query parameter
- [ ] Test token in Authorization header

### Input Validation Testing
- [ ] Test with shell metacharacters (;, |, &, `, $)
- [ ] Test with path traversal (../, ~/)
- [ ] Test with oversized inputs
- [ ] Test with invalid tool names
- [ ] Test with malformed JSON

### Rate Limiting Testing
- [ ] Test connection flooding (>10/min)
- [ ] Test message flooding (>30/min per client)
- [ ] Test multiple clients from same IP (>5)
- [ ] Verify rate limit recovery after interval
- [ ] Test rate limit error messages

### Error Handling Testing
- [ ] Test error message sanitization
- [ ] Verify no stack traces in production
- [ ] Verify no API key in errors
- [ ] Test error logging

### Tool Execution Testing
- [ ] Test with invalid tool names
- [ ] Test with malicious tool arguments
- [ ] Test destructive tool confirmation
- [ ] Test confirmation timeout
- [ ] Test unauthorized tool access

---

## DEPLOYMENT CHECKLIST

### Pre-Production
- [ ] All CRITICAL items completed
- [ ] All HIGH priority items completed
- [ ] Security testing completed
- [ ] Code review completed
- [ ] Documentation updated

### Production Configuration
- [ ] NODE_ENV=production
- [ ] TLS/SSL enabled (WSS)
- [ ] Secure API key storage
- [ ] Production CORS origins configured
- [ ] Rate limits configured appropriately
- [ ] Logging configured and tested
- [ ] Error handling verified

### Post-Deployment
- [ ] Monitor logs for security events
- [ ] Monitor rate limit violations
- [ ] Monitor authentication failures
- [ ] Set up alerts for anomalies
- [ ] Document incident response procedures

---

## PROGRESS TRACKING

**Total Items:** 23
**Critical:** 5 (0 completed)
**High:** 8 (0 completed)
**Medium:** 6 (0 completed)
**Low:** 4 (0 completed)

**Overall Completion:** 0%

---

## QUICK WIN ITEMS (< 30 minutes)

1. ✅ CORS restrictions (30 min)
2. ✅ WebSocket origin validation (30 min)
3. ✅ Cryptographic client IDs (5 min)
4. ✅ Process env sanitization (15 min)
5. ✅ Security headers (10 min)
6. ✅ Additional security headers (10 min)

**Total Quick Wins Time:** ~2 hours

---

## ESTIMATED TOTAL TIME

- **Critical (5 items):** ~12 hours
- **High (8 items):** ~13 hours
- **Medium (6 items):** ~6 hours
- **Low (4 items):** ~3 hours

**Total:** ~34 hours (4-5 working days)

---

## RESOURCES NEEDED

### NPM Packages
```bash
npm install helmet express-rate-limit limiter winston
```

### Skills Required
- Node.js security best practices
- WebSocket security
- Input validation techniques
- Cryptography basics
- Rate limiting strategies
- Logging and monitoring

### Documentation
- OWASP Top 10
- WebSocket Security Guide
- Node.js Security Checklist
- Express Security Best Practices

---

## NEXT STEPS

1. **TODAY:** Implement all 5 CRITICAL items (12 hours)
2. **This Week:** Implement all 8 HIGH priority items (13 hours)
3. **This Month:** Implement MEDIUM priority items (6 hours)
4. **Ongoing:** Maintain LOW priority items (monthly)

---

**Document Version:** 1.0
**Last Updated:** November 22, 2025
**Maintained By:** Development Team
**Review Schedule:** Weekly until all CRITICAL/HIGH items complete
