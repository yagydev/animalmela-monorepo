import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { loadEnvForPrisma } from './load-env-for-prisma';

loadEnvForPrisma();

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix('api');
  // Never reflect arbitrary origins with credentials. Configure CORS_ORIGIN (comma-separated)
  // in production; development falls back to local frontends only.
  const allowedOrigins =
    process.env.CORS_ORIGIN?.split(',')
      .map((o) => o.trim())
      .filter(Boolean) ??
    (process.env.NODE_ENV === 'production'
      ? []
      : ['http://localhost:3000', 'http://127.0.0.1:3000']);
  app.enableCors({
    origin: allowedOrigins,
    credentials: true,
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }),
  );

  const config = new DocumentBuilder()
    .setTitle('KisaanMela Marketplace API')
    .setDescription(
      'KisaanMela multi-vendor agriculture marketplace — NestJS, PostgreSQL/Prisma, JWT + mobile OTP, AWS S3 presigned uploads, Razorpay. Public API docs below; Next.js consumer UIs are separate (e.g. /marketplace, /farmers-market).',
    )
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('docs', app, document);

  const port = parseInt(process.env.PORT || '4000', 10);
  await app.listen(port);
  console.log(
    `API http://localhost:${port}/api  Swagger http://localhost:${port}/docs`,
  );
}
bootstrap();
