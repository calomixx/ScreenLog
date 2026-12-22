import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';

// Este módulo debe importarse antes que cualquier otro módulo del servidor:
// varios módulos leen process.env al cargarse (logger, Sentry, seguridad, etc.).
try {
  const envFile = path.resolve(process.cwd(), '.env');
  if (fs.existsSync(envFile)) {
    dotenv.config({ path: envFile });
  } else {
    dotenv.config();
  }
} catch {
  // Ignore errors reading .env
}
