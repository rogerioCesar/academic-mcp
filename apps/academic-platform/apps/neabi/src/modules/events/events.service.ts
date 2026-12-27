import { validateSchedule } from '../validate-schedule.js';
import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service.js';
import { CreateEventDto } from './dto/create-event.dto.js';
import { ProjectsService } from '../projects/projects.service.js';
import { FindEventsDto } from './dto/find-events.dto.js';
import { UpdateEventDto } from './dto/update-event.dto.js';

@Injectable()
export class EventsService {
  constructor(
    private readonly prismaService: PrismaService,
    private readonly projectsService: ProjectsService,
  ) {}

  async create(dto: CreateEventDto) {
    if (dto.projectId) await this.projectsService.findById(dto.projectId);

    validateSchedule(dto);
    return this.prismaService.event.create({
      data: {
        ...dto,
        startDate: new Date(dto.startDate),
        endDate: new Date(dto.endDate),
      },
    });
  }

  async findById(id: string) {
    const event = await this.prismaService.event.findUnique({ where: { id } });

    if (!event) throw new NotFoundException('Event not found');

    return event;
  }

  async findAll(dto: FindEventsDto) {
    return this.prismaService.event.findMany({
      orderBy: [{ startDate: 'asc' }, { id: 'asc' }],
      where: {
        projectId: dto?.projectId,
        status: dto?.status,
        title: dto?.title
          ? {
              contains: dto?.title,
              mode: 'insensitive',
            }
          : undefined,
        location: dto?.location
          ? {
              contains: dto?.location,
              mode: 'insensitive',
            }
          : undefined,
      },
    });
  }

  async update(id: string, dto: UpdateEventDto) {
    const current = await this.findById(id);
    validateSchedule(dto, current);
    if (dto.projectId) await this.projectsService.findById(dto.projectId);

    return this.prismaService.event.update({
      where: { id },
      data: {
        ...dto,
        ...(dto.startDate && { startDate: new Date(dto.startDate) }),
        ...(dto.endDate && { endDate: new Date(dto.endDate) }),
      },
    });
  }

  async remove(id: string) {
    await this.findById(id);

    await this.prismaService.event.delete({ where: { id } });
  }
}
