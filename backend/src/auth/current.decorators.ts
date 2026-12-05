import { createParamDecorator, ExecutionContext } from '@nestjs/common';

export const CurrentStaff = createParamDecorator((_d: unknown, ctx: ExecutionContext) => {
  return ctx.switchToHttp().getRequest().staff;
});

export const CurrentReport = createParamDecorator((_d: unknown, ctx: ExecutionContext) => {
  return ctx.switchToHttp().getRequest().report;
});
