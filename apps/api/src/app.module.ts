import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { validateEnv } from './common/env.validation';
import { AuthModule } from './auth/auth.module';
import { CompanyModule } from './company/company.module';
import { MailModule } from './mail/mail.module';
import { ProcessModule } from './process/process.module';
import { ReportsModule } from './reports/reports.module';
import { WorkModule } from './work/work.module';
import { PrismaModule } from './prisma/prisma.module';
import { PartnersModule } from './partners/partners.module';
import { SuppliersModule } from './suppliers/suppliers.module';
import { ContactsModule } from './contacts/contacts.module';
import { LeadsModule } from './leads/leads.module';
import { UsersModule } from './users/users.module';
import { ProductsModule } from './products/products.module';
import { ProjectsModule } from './projects/projects.module';
import { FinanceModule } from './finance/finance.module';
import { NotificationsModule } from './notifications/notifications.module';
import { StockModule } from './stock/stock.module';
import { EngineerModule } from './engineer/engineer.module';
import { FieldModule } from './field/field.module';
import { CalendarModule } from './calendar/calendar.module';
import { TrashModule } from './trash/trash.module';
import { UndoModule } from './undo/undo.module';
import { SearchModule } from './search/search.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }), // loads + checks .env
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
    EngineerModule,
    FieldModule,
    CalendarModule,
    UndoModule,
    TrashModule,
    SearchModule,
    AuthModule,
  ],
  controllers: [AppController],
})
export class AppModule {}
