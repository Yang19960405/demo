import 'reflect-metadata';
import { Inject, Injectable } from '@nestjs/common';
import type { OnModuleDestroy } from '@nestjs/common';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import { PrismaClient } from './generated/prisma/client.js';
import { APP_CONFIG } from './config.js';
import type { AppConfig } from './config.js';
export function createPrisma(databaseUrl: string,connectionLimit=5,rsaPublicKeyFile=''): PrismaClient {
  const url = new URL(databaseUrl);
  return new PrismaClient({ adapter: new PrismaMariaDb({
    host: url.hostname, port: Number(url.port || '3306'), user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password), database: decodeURIComponent(url.pathname.slice(1)),
    timezone: '+00:00', initSql: "SET time_zone = '+00:00'",
    ...(rsaPublicKeyFile?{cachingRsaPublicKey:rsaPublicKeyFile}:{}),connectionLimit, connectTimeout: 3000, acquireTimeout: 5000, socketTimeout: 10000,
  }) });
}
@Injectable()
export class DatabaseService implements OnModuleDestroy {
  readonly client: PrismaClient;
  constructor(@Inject(APP_CONFIG) config: AppConfig) { this.client = createPrisma(config.databaseUrl,config.databasePoolSize,config.databaseRsaPublicKeyFile); }
  async onModuleDestroy() { await this.client.$disconnect(); }
}
