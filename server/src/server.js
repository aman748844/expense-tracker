const http = require('http');
const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const app = require('./app');
const env = require('./config/env');
const connectDB = require('./config/db');
const User = require('./models/User');
const { setIO } = require('./services/realtimeService');
const { processAllDueRecurring } = require('./services/recurringService');

const startServer = async () => {
  await connectDB();

  const server = http.createServer(app);

  const io = new Server(server, {
    cors: {
      origin: env.allowedOrigins,
      credentials: true,
      methods: ['GET', 'POST'],
    },
  });

  // Authenticate every WebSocket connection with JWT and isolate user room
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) {
        return next(new Error('Authentication required'));
      }
      const decoded = jwt.verify(token, env.jwtSecret);
      const user = await User.findById(decoded.id).select('_id');
      if (!user) {
        return next(new Error('Invalid user'));
      }
      socket.userId = user._id.toString();
      return next();
    } catch (_err) {
      return next(new Error('Invalid or expired token'));
    }
  });

  io.on('connection', (socket) => {
    socket.join(`user:${socket.userId}`);
  });

  setIO(io);

  // Run recurring transaction check on startup and every hour
  await processAllDueRecurring().catch((err) =>
    console.error('[Recurring Startup Error]', err.message)
  );
  const recurringTimer = setInterval(() => {
    processAllDueRecurring().catch((err) =>
      console.error('[Recurring Scheduler Error]', err.message)
    );
  }, 60 * 60 * 1000);
  recurringTimer.unref();

  server.listen(env.port, () => {
    console.log(`Server running in ${env.nodeEnv} mode on port ${env.port}`);
  });
};

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

