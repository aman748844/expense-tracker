let ioInstance = null;

const setIO = (io) => {
  ioInstance = io;
};

const getIO = () => ioInstance;

/**
 * Emit a real-time sync event strictly to the authenticated user's private room.
 */
const emitUserUpdate = (userId, domain, action = 'updated', payload = {}) => {
  if (!ioInstance || !userId) return;
  ioInstance.to(`user:${userId.toString()}`).emit('finance:sync', {
    domain,
    action,
    payload,
    timestamp: new Date().toISOString(),
  });
};

module.exports = {
  setIO,
  getIO,
  emitUserUpdate,
};

