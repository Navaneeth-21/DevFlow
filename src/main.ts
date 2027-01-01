import { ValidationPipe, VersioningType } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.use(cookieParser());

  app.use(helmet());

  app.enableCors({
    origin: process.env.FRONTEND_URL,
    credentials: true,
  });

  app.setGlobalPrefix(process.env.API_PREFIX!);

  app.enableVersioning({
    type: VersioningType.URI,
    defaultVersion: process.env.API_VERSION!,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, // Removes properties that are not defined in your DTO.

      transform: true, // Automatically converts values into the types declared in your DTO.

      forbidNonWhitelisted: true, // Instead of silently removing unknown fields, this option throws a 400 Bad Request

      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );

  const swaggerConfig = new DocumentBuilder()
    .setTitle('DevFlow API')
    .setDescription('Project collaboration and delivery API')
    .setVersion(process.env.API_VERSION!)
    .addBearerAuth()
    .addCookieAuth(process.env.JWT_REFRESH_COOKIE_NAME)
    .build();

  const swaggerDocument = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('docs', app, swaggerDocument);

  await app.listen(process.env.PORT ?? 3000);
}

void bootstrap();
