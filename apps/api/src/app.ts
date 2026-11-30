import 'reflect-metadata';
import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { HealthController } from './health.js';
import { APP_CONFIG } from './config.js';
import type { AppConfig } from './config.js';
import { DATABASE_CHECK, checkDatabase } from './database.js';
import type { DatabaseCheck } from './database.js';
import { configureHttp } from './http.js';
import { DatabaseService } from './prisma.js';
import { AuthService } from './modules/auth/service.js';
import { PasswordService } from './modules/auth/password-service.js';
import { PasswordController } from './modules/auth/password-controller.js';
import { AuthController } from './modules/auth/controller.js';
import { OfficialWechatGateway, WECHAT_GATEWAY } from './modules/auth/wechat.js';
import type { WechatGateway } from './modules/auth/wechat.js';
import { AccessService } from './modules/access/service.js';
import { AccessContextController, AccessController } from './modules/access/controller.js';
import { CatalogService } from './modules/catalog/service.js';
import { CatalogController } from './modules/catalog/controller.js';
import { DocumentService } from './modules/documents/service.js';
import { DocumentFiles } from './modules/documents/files.js';
import { DocumentController } from './modules/documents/controller.js';
import { DOCUMENT_CONTENT, isExpense, isSales, DOCUMENT_POSTER } from './modules/documents/posting.js';
import { SettlementsService } from './modules/settlements/service.js';
import { InventoryService } from './modules/inventory/service.js';
import { InventoryController } from './modules/inventory/controller.js';
import { SalesService } from './modules/sales/service.js';
import { SalesController } from './modules/sales/controller.js';
import { ExpensesService } from './modules/expenses/service.js';
import { ClosingService } from './modules/closing/service.js';
import { CorrectionsService } from './modules/closing/corrections.js';
import { ClosingController } from './modules/closing/controller.js';
import { FinanceService } from './modules/finance/service.js';
import { FinanceController } from './modules/finance/controller.js';
import { TraceService } from './modules/trace/service.js';
import { TraceController } from './modules/trace/controller.js';
import { ExportsService } from './modules/exports/service.js';
import { ExportsController } from './modules/exports/controller.js';
import { ReportsService } from './modules/reports/service.js';
import { ReportsController } from './modules/reports/controller.js';
import { ExpensesController } from './modules/expenses/controller.js';

export async function createApp(config: AppConfig, overrides?: { databaseCheck?: DatabaseCheck; wechatGateway?: WechatGateway }) {
  @Module({
    controllers: [HealthController, AuthController, PasswordController, AccessContextController, AccessController, CatalogController, DocumentController, InventoryController, SalesController, ExpensesController, FinanceController, ClosingController, ReportsController, ExportsController, TraceController],
    providers: [
      { provide: APP_CONFIG, useValue: config },
      { provide: DATABASE_CHECK, useValue: overrides?.databaseCheck ?? (() => checkDatabase(config.databaseUrl,config.databaseRsaPublicKeyFile)) },
      DatabaseService, AuthService, PasswordService, AccessService, CatalogService, DocumentService, DocumentFiles, InventoryService, SettlementsService, SalesService, ExpensesService, FinanceService, ClosingService, CorrectionsService, ReportsService, ExportsService, TraceService,
      {provide:DOCUMENT_CONTENT,useFactory:(sales:SalesService,expenses:ExpensesService)=>({create:(tx:Parameters<typeof sales.create>[0],s:Parameters<typeof sales.create>[1],i:Parameters<typeof sales.create>[2])=>isExpense(i.type)?expenses.create(tx,s,i):sales.create(tx,s,i),prepare:(tx:Parameters<typeof sales.prepare>[0],s:Parameters<typeof sales.prepare>[1],r:Parameters<typeof sales.prepare>[2],i:Parameters<typeof sales.prepare>[3])=>isExpense(r.type)?expenses.prepare(tx,s,r,i):sales.prepare(tx,s,r,i),validate:(r:Parameters<typeof sales.validate>[0])=>isExpense(r.type)?expenses.validate(r):sales.validate(r),preview:(tx:Parameters<typeof sales.preview>[0],s:Parameters<typeof sales.preview>[1],r:Parameters<typeof sales.preview>[2])=>isExpense(r.type)?expenses.preview(tx,s,r):sales.preview(tx,s,r),visible:expenses.visible.bind(expenses)}),inject:[SalesService,ExpensesService]},
      { provide: DOCUMENT_POSTER, useFactory: (inventory: InventoryService,sales:SalesService,expenses:ExpensesService) => (tx:Parameters<typeof inventory.post>[0],scope:Parameters<typeof inventory.post>[1],row:Parameters<typeof inventory.post>[2]) => isExpense(row.type)?expenses.post(tx,scope,row):isSales(row.type)?sales.post(tx,scope,row):inventory.post(tx,scope,row), inject: [InventoryService,SalesService,ExpensesService] },
      { provide: WECHAT_GATEWAY, useValue: overrides?.wechatGateway ?? new OfficialWechatGateway(config) },
    ],
  })
  class AppModule {}
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { logger: config.environment === 'test' ? false : ['error', 'warn', 'log'], bodyParser: false });
  // Parser after request-ID middleware keeps malformed JSON errors in the same envelope.
  app.set('trust proxy',config.trustedProxies.length?config.trustedProxies:false);
  configureHttp(app,config);
  app.useBodyParser('json', { limit: '256kb' });
  app.enableShutdownHooks();
  return app;
}
