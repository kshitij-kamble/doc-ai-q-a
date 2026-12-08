import { Public } from '@nestjs/authentication';
import { Controller, Get } from '@nestjs/common';

@Controller('health')
export class HealthController {
  @Public()
  @Get()
  health(): { ok: true } {
    return { ok: true };
  }
}
