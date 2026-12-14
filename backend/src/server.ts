import 'dotenv/config';
import { buildApp } from './app';

const PORT = parseInt(process.env.PORT || '4200', 10);
// Local-only tool with no login: never bind a public interface by default.
const HOST = process.env.HOST || '127.0.0.1';

async function start() {
  const app = await buildApp();
  await app.listen({ port: PORT, host: HOST });
}

start().catch((err) => {
  console.error(err);
  process.exit(1);
});
