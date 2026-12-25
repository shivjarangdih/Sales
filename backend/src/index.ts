import express, { type Request, type Response, type NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './env.js';
import { prisma } from './db.js';
import { authRouter } from './routes/auth.js';
import { storeRouter } from './routes/store.js';
import { productsRouter } from './routes/products.js';
import { couponsRouter } from './routes/coupons.js';
import { ordersRouter } from './routes/orders.js';
import { vendorsRouter } from './routes/vendors.js';
import { usersRouter } from './routes/users.js';
import { quotesRouter } from './routes/quotes.js';
import { reviewsRouter } from './routes/reviews.js';
import { analyticsRouter } from './routes/analytics.js';
import { promotionsRouter } from './routes/promotions.js';
import { contactsRouter } from './routes/contacts.js';
import { vendorQuotesRouter } from './routes/vendorQuotes.js';
import { emailRouter } from './routes/email.js';

const app = express();

app.use(helmet());
app.use(
  cors({
    origin: (origin, cb) => {
      if (!origin || env.corsOrigins.includes('*') || env.corsOrigins.includes(origin)) {
        cb(null, true);
      } else {
        cb(new Error('Origin not allowed by CORS'));
      }
    },
    credentials: true
  })
);
app.use(express.json({ limit: '5mb' }));
app.use(morgan(env.nodeEnv === 'production' ? 'combined' : 'dev'));

app.get('/api/health', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: 'ok', database: 'mysql', timestamp: new Date().toISOString() });
  } catch (err: any) {
    res.status(503).json({ status: 'error', database: 'unreachable', message: err.message });
  }
});

app.use('/api/auth', authRouter);
app.use('/api/store', storeRouter);
app.use('/api/products', productsRouter);
app.use('/api/coupons', couponsRouter);
app.use('/api/orders', ordersRouter);
app.use('/api/vendors', vendorsRouter);
app.use('/api/users', usersRouter);
app.use('/api/quotes', quotesRouter);
app.use('/api/reviews', reviewsRouter);
app.use('/api/analytics', analyticsRouter);
app.use('/api/promotions', promotionsRouter);
app.use('/api/contacts', contactsRouter);
app.use('/api/vendor-quotes', vendorQuotesRouter);
app.use('/api/email', emailRouter);

app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error('[API Error]', err);
  res.status(400).json({ error: err.message || 'Unexpected server error.' });
});

app.listen(env.port, () => {
  console.log(`Aditya Decor API server listening on http://localhost:${env.port} (${env.nodeEnv})`);
});
