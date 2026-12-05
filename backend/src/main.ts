import 'dotenv/config';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { json } from 'express';
import helmet from 'helmet';
import { AppModule } from './app.module';

export async function configure(app: any) {
  app.getHttpAdapter().getInstance().set('trust proxy', 1); // <-- add this line
  app.use(helmet());
  app.use(json({ limit: '15mb' })); // SEMA share packages may carry base64 files
  app.use((_req: any, res: any, next: any) => {
    res.setHeader('Cache-Control', 'no-store'); // FR-GEN-008
    next();
  });
  app.enableCors({
    origin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',') : false,
  });
  app.setGlobalPrefix('api');
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
}

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bodyParser: false });
  await configure(app);

  if (process.env.NODE_ENV !== 'production') {
    const doc = SwaggerModule.createDocument(
      app,
      new DocumentBuilder().setTitle('Biruh-Enat API (P1 prototype)').setVersion('0.1').addBearerAuth().build(),
    );
    SwaggerModule.setup('api/docs', app, doc);
  }

  const port = Number(process.env.PORT || 3000);
  await app.listen(port);
  // eslint-disable-next-line no-console
  console.log(`Biruh-Enat API on http://localhost:${port}/api  (docs: /api/docs)`);
}

if (require.main === module) bootstrap();
