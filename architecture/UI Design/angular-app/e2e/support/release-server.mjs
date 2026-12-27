import express from 'express';
import { resolve } from 'node:path';

const browser = resolve('dist/angular-app/browser');
const app = express();
app.get('/runtime-config.js', (_, res) => res.type('js').send(
  'window.TRANSPORTSEVA_CONFIG={apiBaseUrl:"http://127.0.0.1:8098/api",useBackend:true,paymentProvider:"mock"};'
));
app.use(express.static(browser, { index: false }));
app.use((_, res) => res.sendFile(resolve(browser, 'index.csr.html')));
app.listen(4311, 'localhost');
