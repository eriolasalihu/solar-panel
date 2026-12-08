import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { LoggerModule } from 'nestjs-pino';
import { AppController } from './app.controller';
import { validateEnv } from './config/env.validation';
import { loggerConfig } from './config/logger.config';
import { AuthModule } from './modules/auth/auth.module';
import { CompanyModule } from './modules/company/company.module';
import { MailModule } from './integrations/mail/mail.module';
import { ProcessModule } from './modules/process/process.module';
import { ReportsModule } from './modules/reports/reports.module';
import { WorkModule } from './modules/work/work.module';
import { PrismaModule } from './database/prisma.module';
import { PartnersModule } from './modules/partners/partners.module';
import { SuppliersModule } from './modules/suppliers/suppliers.module';
import { ContactsModule } from './modules/contacts/contacts.module';
import { LeadsModule } from './modules/leads/leads.module';
import { UsersModule } from './modules/users/users.module';
import { ProductsModule } from './modules/products/products.module';
import { ProjectsModule } from './modules/projects/projects.module';
import { FinanceModule } from './modules/finance/finance.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { StockModule } from './modules/stock/stock.module';
import { CustomsModule } from './modules/customs/customs.module';
import { EngineerModule } from './modules/engineer/engineer.module';
import { CalendarModule } from './modules/calendar/calendar.module';
import { TrashModule } from './modules/trash/trash.module';
import { UndoModule } from './modules/undo/undo.module';
import { SearchModule } from './modules/search/search.module';
import { TerreniModule } from './modules/terreni/terreni.module';
import { OfertatModule } from './modules/ofertat/ofertat.module';
import { TransportiModule } from './modules/transporti/transporti.module';
import { EmployeeProfileModule } from './modules/employee-profile/employee-profile.module';

@Module({
  imports: [
    // Loads + checks .env. Tests never read it: they must not reach the
    // real database by accident (test/integration/setup.ts).
    ConfigModule.forRoot({
      isGlobal: true,
      validate: validateEnv,
      ignoreEnvFile: process.env.NODE_ENV === 'test',
    }),
    LoggerModule.forRoot(loggerConfig()),
    PrismaModule,
    PartnersModule,
    SuppliersModule,
    ContactsModule,
    ProjectsModule,
    LeadsModule,
    UsersModule,
    ProductsModule,
    MailModule,
    CompanyModule,
    ProcessModule,
    WorkModule,
    ReportsModule,
    FinanceModule,
    NotificationsModule,
    StockModule,
    CustomsModule,
    EngineerModule,
    // Terreni (ground parks): the engineer's blueprint, the field reports
    // from the phone and the review. It replaced the old FieldModule.
    TerreniModule,
    // Ofertat: the offer and its guard, behind OFERTAT_V1 (replaces Kalkulo).
    OfertatModule,
    // Transporti: material moving inside Kosovo, behind TRANSPORTI_V1.
    TransportiModule,
    EmployeeProfileModule,
    CalendarModule,
    UndoModule,
    TrashModule,
    SearchModule,
    AuthModule,
  ],
  controllers: [AppController],
})
export class AppModule {}
