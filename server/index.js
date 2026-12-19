/**
 * Root entrypoint so the backend can be started via `node index.js`.
 * In development with a local MONGO_URI, ensures MongoDB is running before booting the server.
 */
const fs = require('fs');
const net = require('net');
const os = require('os');
const path = require('path');
const { spawn, spawnSync } = require('child_process');

require('dotenv').config({ path: path.join(__dirname, '.env') });

const DEFAULT_SCRATCH_DB =
  'C:\\Users\\HP\\.gemini\\antigravity\\brain\\7d643765-ba27-4259-8f7d-429a7f9aa5cb\\scratch\\mongo-data';

const isPortOpen = (host, port, timeoutMs = 500) =>
  new Promise((resolve) => {
    const socket = net.createConnection({ host, port });
    const done = (result) => {
      socket.removeAllListeners();
      socket.destroy();
      resolve(result);
    };
    socket.setTimeout(timeoutMs);
    socket.once('connect', () => done(true));
    socket.once('timeout', () => done(false));
    socket.once('error', () => done(false));
  });

const parseLocalMongoTarget = (uri = '') => {
  const match = uri.match(/^mongodb:\/\/(?:[^@]+@)?(127\.0\.0\.1|localhost)(?::(\d+))?(?:\/|$)/i);
  if (!match) return null;
  return {
    host: '127.0.0.1',
    port: Number(match[2]) || 27017,
  };
};

const findMongodBinary = () => {
  if (process.env.MONGOD_PATH && fs.existsSync(process.env.MONGOD_PATH)) {
    return process.env.MONGOD_PATH;
  }

  // Check cached mongodb-memory-server binary
  const cacheDir = path.join(os.homedir(), '.cache', 'mongodb-binaries');
  if (fs.existsSync(cacheDir)) {
    const binaries = fs
      .readdirSync(cacheDir)
      .filter((name) => /^mongod.*\.exe$/i.test(name) || name === 'mongod')
      .sort()
      .reverse();
    if (binaries.length > 0) {
      return path.join(cacheDir, binaries[0]);
    }
  }

  // Check standard Windows MongoDB Community Server install path
  const programFilesDir = 'C:\\Program Files\\MongoDB\\Server';
  if (fs.existsSync(programFilesDir)) {
    const versions = fs.readdirSync(programFilesDir).sort().reverse();
    for (const ver of versions) {
      const candidate = path.join(programFilesDir, ver, 'bin', 'mongod.exe');
      if (fs.existsSync(candidate)) return candidate;
    }
  }

  // Fallback to mongod on PATH
  const probe = spawnSync(process.platform === 'win32' ? 'where.exe' : 'which', ['mongod'], {
    stdio: 'ignore',
  });
  return probe.status === 0 ? 'mongod' : null;
};

const resolveDbPath = () => {
  const preferred = fs.existsSync(path.dirname(DEFAULT_SCRATCH_DB))
    ? DEFAULT_SCRATCH_DB
    : path.join(os.homedir(), '.finpulse-mongo-data');
  fs.mkdirSync(preferred, { recursive: true });
  return preferred;
};

const waitForMongoReady = async (host, port, child, timeoutMs = 15000) => {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) {
      throw new Error(`mongod exited early with code ${child.exitCode}`);
    }
    if (await isPortOpen(host, port)) {
      return;
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Timed out waiting for local MongoDB on ${host}:${port}`);
};

const ensureLocalMongo = async () => {
  if (process.env.NODE_ENV === 'production') return null;

  const target = parseLocalMongoTarget(process.env.MONGO_URI);
  if (!target) return null;

  if (await isPortOpen(target.host, target.port)) {
    return null;
  }

  const mongodBin = findMongodBinary();
  if (!mongodBin) {
    console.warn(
      '[MongoDB] Port 27017 is closed and no local mongod binary was found. Trying to connect anyway...'
    );
    return null;
  }

  const dbPath = resolveDbPath();
  console.log(`[MongoDB] Starting local database on ${target.host}:${target.port}...`);

  const mongoProc = spawn(
    mongodBin,
    ['--dbpath', dbPath, '--bind_ip', target.host, '--port', String(target.port)],
    { stdio: 'ignore', windowsHide: true }
  );

  await waitForMongoReady(target.host, target.port, mongoProc);
  console.log(`[MongoDB] Local database ready on ${target.host}:${target.port}`);

  const stopMongo = () => {
    if (mongoProc && !mongoProc.killed && mongoProc.exitCode === null) {
      mongoProc.kill();
    }
  };
  process.on('SIGINT', () => {
    stopMongo();
    process.exit(0);
  });
  process.on('SIGTERM', () => {
    stopMongo();
    process.exit(0);
  });
  process.on('exit', stopMongo);

  return mongoProc;
};

ensureLocalMongo()
  .then(() => {
    require('./src/server');
  })
  .catch((err) => {
    console.error('Failed to initialize local MongoDB:', err.message);
    process.exit(1);
  });
