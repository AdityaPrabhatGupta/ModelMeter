import { app } from './app.js';
import { connectDatabase } from './config/database.js';
import { env } from './config/env.js';
async function start(): Promise<void> { await connectDatabase(); app.listen(env.PORT, () => console.info(`ModelMeter API listening on port ${env.PORT}`)); }
start().catch(error => { console.error('Unable to start API:', error); process.exit(1); });
