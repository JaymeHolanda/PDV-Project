import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import { join } from 'path';
import { AppModule } from './app.module';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  // Helmet sem restrições de CSP para servir o frontend local
  app.use(helmet({ contentSecurityPolicy: false }));

  // Servir o frontend estático em /
  // Acesse: http://localhost:3000
  const frontendPath = join(__dirname, '..', 'Cafearoma-main', 'café');
  app.useStaticAssets(frontendPath, { prefix: '/' });

  const allowedOrigin = process.env.ALLOWED_ORIGIN ?? 'http://localhost:3000';
  app.enableCors({
    origin: allowedOrigin === '*'
      ? true  // permite qualquer origem (incluindo file://)
      : (origin: string | undefined, cb: (err: Error | null, allow?: boolean) => void) => {
          const allowed = [allowedOrigin, 'null'];
          const isLocalhost = origin?.startsWith('http://localhost') || origin?.startsWith('http://127.0.0.1');
          if (!origin || allowed.includes(origin) || isLocalhost) {
            cb(null, true);
          } else {
            cb(new Error('Not allowed by CORS'));
          }
        },
    credentials: true,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  app.useGlobalFilters(new HttpExceptionFilter());
  app.setGlobalPrefix('api/v1');

  const port = process.env.PORT ?? 3000;
  await app.listen(port);
  console.log(`\n🚀 Café Aroma PDV rodando em: http://localhost:${port}`);
  console.log(`📡 API disponível em:          http://localhost:${port}/api/v1\n`);
}
bootstrap();