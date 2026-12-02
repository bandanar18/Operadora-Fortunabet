import { Body, Controller, DefaultValuePipe, Get, Param, ParseIntPipe, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Transform } from 'class-transformer';
import { IsBoolean, IsEmail, IsIn, IsOptional, IsString, IsUUID, Length, Matches, MaxLength } from 'class-validator';
import { DbService } from '../common/db.service';
import { BusinessError } from '../common/errors';
import { AuthUser, CurrentUser, Public, Roles } from '../identity/auth.guard';

const TOPICS = ['demo', 'vlt', 'deportes', 'virtuales', 'animalitos', 'hipica', 'soporte', 'documentacion'];

const Trim = () => Transform(({ value }) => typeof value === 'string' ? value.trim() : value);

class RequestDto {
  @IsUUID('4') id: string;
  @Trim() @IsString() @Length(2, 100) name: string;
  @Trim() @IsOptional() @IsString() @MaxLength(120) company?: string;
  @Trim() @IsEmail() @MaxLength(254) email: string;
  @Trim() @IsOptional() @Matches(/^[+0-9() .-]{6,35}$/) phone?: string;
  @IsIn(TOPICS) topic: string;
  @Trim() @IsString() @Length(10, 2000) message: string;
}

class RequestStatusDto {
  @IsBoolean() resolved: boolean;
}

@Controller()
export class PortalController {
  constructor(private readonly db: DbService) {}

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('portal/solicitudes')
  async submit(@Body() dto: RequestDto) {
    await this.db.query(
      `INSERT INTO portal.request (id, name, company, email, phone, topic, message)
       VALUES ($1, $2, $3, $4, $5, $6, $7) ON CONFLICT (id) DO NOTHING`,
      [dto.id, dto.name, dto.company || null, dto.email, dto.phone || null, dto.topic, dto.message],
    );
    return { id: dto.id };
  }

  @Roles('ADMIN')
  @Get('admin/solicitudes')
  async list(@Query('pendientes') pending?: string, @Query('pagina', new DefaultValuePipe(1), ParseIntPipe) requestedPage = 1) {
    const page = Math.min(Math.max(requestedPage, 1), 10_000);
    const pageSize = 25;
    const rows = await this.db.query(
      `SELECT id, name, company, email, phone, topic, message, created_at, resolved_at
         FROM portal.request WHERE (NOT $1::boolean OR resolved_at IS NULL)
         ORDER BY created_at DESC, id DESC LIMIT $2 OFFSET $3`,
      [pending === 'true', pageSize + 1, (page - 1) * pageSize],
    );
    return { items: rows.slice(0, pageSize), hasMore: rows.length > pageSize };
  }

  @Roles('ADMIN')
  @Post('admin/solicitudes/:id/estado')
  async setStatus(@Param('id', ParseUUIDPipe) id: string, @Body() dto: RequestStatusDto, @CurrentUser() user: AuthUser) {
    const row = await this.db.one(
      `UPDATE portal.request
          SET resolved_at = CASE WHEN $2 THEN COALESCE(resolved_at, now()) END,
              resolved_by = CASE WHEN $2 THEN COALESCE(resolved_by, $3) END
        WHERE id = $1 RETURNING id`,
      [id, dto.resolved, user.id],
    );
    if (!row) throw new BusinessError('NOT_FOUND', 'Solicitud no encontrada');
    return row;
  }
}
