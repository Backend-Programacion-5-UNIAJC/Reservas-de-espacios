import 'dotenv/config';
import { app } from './app';

for (const name of ['DATABASE_URL', 'JWT_SECRET']) {
  if (!process.env[name]) {
    console.error(`Falta la variable de entorno ${name}. Revise .env.`);
    process.exit(1);
  }
}

const port = process.env.PORT || 3000;

app.listen(port, () => console.log(`Servidor corriendo en http://localhost:${port}`));