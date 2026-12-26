import 'dotenv/config';
import createApp from './app.js';
import { query } from './db/client.js';
import { getLiveFxRates } from './services/marketDataService.js';

const port = Number(process.env.PORT || 4000);

createApp().listen(port, '0.0.0.0', () => {
  console.log(`Backend running on port ${port}`);
  // Open the DB connection and load FX now, so the first visitor after a restart doesn't wait for them.
  query('SELECT 1').catch((err) => console.log(`db_warm_failed: ${err.message}`));
  void getLiveFxRates();
});
