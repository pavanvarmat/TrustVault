import dotenv from 'dotenv';
import { connectDatabase } from './config/db.js';
import { createApp } from './app.js';
import User from './models/User.js';

dotenv.config();

const PORT = Number(process.env.PORT) || 5000;
const MONGODB_URI =
  process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/trustvault';

async function startServer() {
  await connectDatabase(MONGODB_URI);
  console.log('[TrustVault] Connected to MongoDB');

  // Optional configured admin email promotion (never hardcoded credentials)
  if (process.env.ADMIN_EMAIL) {
    const normalizedAdminEmail = process.env.ADMIN_EMAIL.trim().toLowerCase();
    await User.updateOne(
      { email: normalizedAdminEmail },
      { $set: { role: 'ADMIN' } }
    );
  }

  const app = createApp();
  app.listen(PORT, () => {
    console.log(`[TrustVault] API server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('[TrustVault] Failed to start server:', err);
  process.exit(1);
});
