import 'dotenv/config';
import { PrismaClient, Role } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

// FICTIONAL, test-only accounts. Change SEED_PASSWORD in .env. Never use real data.
async function main() {
  const pw = process.env.SEED_PASSWORD || 'Demo-Pass-2026!';
  const hash = await bcrypt.hash(pw, 10);

  const staff: { username: string; role: Role; canViewEvidence?: boolean }[] = [
    { username: 'screener_demo', role: Role.SCREENER },
    { username: 'caseworker_demo', role: Role.CASE_WORKER, canViewEvidence: true },
    { username: 'caseworker_other_demo', role: Role.CASE_WORKER, canViewEvidence: true },
    { username: 'orgadmin_demo', role: Role.ORG_ADMIN },
    { username: 'audit_demo', role: Role.AUDIT_ADMIN },
  ];
  for (const s of staff) {
    await prisma.staff.upsert({
      where: { username: s.username },
      update: { passwordHash: hash, role: s.role, canViewEvidence: !!s.canViewEvidence, active: true },
      create: { username: s.username, passwordHash: hash, role: s.role, canViewEvidence: !!s.canViewEvidence },
    });
  }

  // Clearly-labelled DEMO directory entries. No real phone numbers, no invented hours.
  await prisma.serviceEntry.deleteMany({ where: { isDemo: true } });
  const now = new Date();
  const recent = new Date(now.getTime() - 20 * 86400000);
  const demo = [
    { name: 'DEMO - Example Counselling Service', categories: ['PSYCHOSOCIAL'], region: 'Addis Ababa', hours: 'Mon-Fri 9:00-17:00 (demo value)', languages: ['Amharic', 'English'], cost: 'Free (demo value)', acceptsReferrals: true, verifiedDate: recent },
    { name: 'DEMO - Example Medical Clinic', categories: ['MEDICAL'], region: 'Addis Ababa', hours: null, languages: ['Amharic'], cost: null, acceptsReferrals: false, verifiedDate: recent },
    { name: 'DEMO - Example Legal Aid Desk', categories: ['LEGAL'], region: 'Addis Ababa', hours: 'Tue and Thu mornings (demo value)', languages: ['Amharic', 'English'], cost: 'Free (demo value)', acceptsReferrals: true, verifiedDate: recent },
    { name: 'DEMO - Example Digital Safety Helpdesk', categories: ['DIGITAL_SAFETY'], region: 'Online', hours: 'Not confirmed', languages: ['English'], cost: 'Free (demo value)', acceptsReferrals: false, verifiedDate: recent },
    { name: 'DEMO - Example Safe Space (STALE ENTRY)', categories: ['SHELTER'], region: 'Addis Ababa', hours: null, languages: [], cost: null, acceptsReferrals: false, verifiedDate: new Date('2025-01-01') },
  ];
  for (const d of demo) {
    await prisma.serviceEntry.create({
      data: { ...d, accessibility: null, contactInfo: null, source: 'Demo data created by the team', stewardName: 'Demo steward', isDemo: true },
    });
  }
  console.log('Seeded fictional staff and DEMO directory. Password:', pw);
}

main().finally(() => prisma.$disconnect());
