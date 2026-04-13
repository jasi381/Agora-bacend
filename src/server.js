const express = require('express');
const config = require('./config');
const authRoutes = require('./routes/auth');
const chatRoutes = require('./routes/chat');

const app = express();
app.use(express.json());

app.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    appKey: config.agora.appKey,
    baseUrl: config.agora.baseUrl,
  });
});

app.use('/auth', authRoutes);
app.use('/chat', chatRoutes);

app.use((err, _req, res, _next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ success: false, error: err.message });
});

app.listen(config.port, () => {
  console.log(`Agora Chat backend listening on http://localhost:${config.port}`);
  console.log(`Agora REST base: ${config.agora.baseUrl}`);
});
