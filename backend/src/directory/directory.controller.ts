import { Controller, Get, NotFoundException, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { PrismaService } from '../prisma/prisma.service';

const NC = 'Not confirmed';

@ApiTags('support (public)')
@Controller()
export class DirectoryController {
  constructor(private prisma: PrismaService) {}

  private staleDays = Number(process.env.DIRECTORY_STALE_DAYS ?? 180);

  private shape(e: any) {
    const ageDays = (Date.now() - new Date(e.verifiedDate).getTime()) / 86400000;
    return {
      id: e.id,
      name: e.name,
      isDemo: e.isDemo,
      categories: e.categories,
      region: e.region ?? NC,
      hours: e.hours ?? NC, // never guess
      languages: e.languages.length ? e.languages : [NC],
      cost: e.cost ?? NC,
      accessibility: e.accessibility ?? NC,
      contact: e.contactInfo ?? NC, // no invented numbers
      acceptsReferrals: e.acceptsReferrals,
      source: e.source,
      verifiedDate: new Date(e.verifiedDate).toISOString().slice(0, 10),
      mayBeOutOfDate: ageDays > this.staleDays,
    };
  }

  // Search terms are never stored or logged.
  @Get('directory')
  async list(
    @Query('category') category?: string,
    @Query('region') region?: string,
    @Query('language') language?: string,
    @Query('q') q?: string,
  ) {
    const where: any = {};
    if (category) where.categories = { has: category.toUpperCase() };
    if (region) where.region = { equals: region, mode: 'insensitive' };
    if (language) where.languages = { has: language };
    if (q) where.name = { contains: q.slice(0, 60), mode: 'insensitive' };
    const rows = await this.prisma.serviceEntry.findMany({ where, orderBy: { name: 'asc' } });
    return rows.map((r) => this.shape(r));
  }

  @Get('directory/:id')
  async one(@Param('id', ParseUUIDPipe) id: string) {
    const e = await this.prisma.serviceEntry.findUnique({ where: { id } });
    if (!e) throw new NotFoundException();
    return this.shape(e);
  }

  /** Empty until stakeholders supply verified contacts (constraint C-05). */
  @Get('safety/emergency-contacts')
  async emergency() {
    const rows = await this.prisma.emergencyContact.findMany();
    return {
      contacts: rows.map((r) => ({
        label: r.label,
        contact: r.contact,
        source: r.source,
        verifiedDate: r.verifiedDate.toISOString().slice(0, 10),
      })),
      message: rows.length
        ? null
        : 'Local emergency information has not been loaded. If you are in danger, contact your local emergency services.',
      notice: 'This platform is not an emergency service and cannot promise a response time.',
    };
  }
}
