import { Controller, Get } from '@nestjs/common';
import { Public } from './auth/public.decorator';

// Root route used by the solar-panel-company frontend as a connection check.
// Public so the "API online" pill works before logging in.
@Controller()
export class AppController {
  @Public()
  @Get()
  getHello(): string {
    return 'Hello World!';
  }
}
