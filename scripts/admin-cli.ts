#!/usr/bin/env tsx
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { SignJWT } from "jose";

const prisma = new PrismaClient();

const JWT_SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET || "seatly-super-secure-jwt-secret-key-2026-production"
);

// ANSI formatting helpers
const BOLD = "\x1b[1m";
const CYAN = "\x1b[36m";
const GREEN = "\x1b[32m";
const YELLOW = "\x1b[33m";
const RED = "\x1b[31m";
const GRAY = "\x1b[90m";
const RESET = "\x1b[0m";

async function signCliToken(payload: {
  id: string;
  email: string;
  name: string;
  role: "GUEST" | "HOST" | "ADMIN";
  status: string;
}): Promise<string> {
  return await new SignJWT({ ...payload, purpose: "cli_admin_login" })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("15m")
    .sign(JWT_SECRET);
}

function printHeader() {
  console.log(`\n${CYAN}${BOLD}╔═════════════════════════════════════════════════════════════╗${RESET}`);
  console.log(`${CYAN}${BOLD}║           SEATLY DEVELOPER ADMIN CLI CONTROLLER             ║${RESET}`);
  console.log(`${CYAN}${BOLD}╚═════════════════════════════════════════════════════════════╝${RESET}\n`);
}

function printUsage() {
  printHeader();
  console.log(`${BOLD}Usage:${RESET} npm run admin -- <command> [arguments]\n`);
  console.log(`${BOLD}Available Commands:${RESET}`);
  console.log(`  ${GREEN}login${RESET} [email]                  Generate single-use Magic Login URL for Admin`);
  console.log(`  ${GREEN}create${RESET} <email> <password> [name] Create a new Super Admin account`);
  console.log(`  ${GREEN}promote${RESET} <email>               Elevate an existing user account to ADMIN role`);
  console.log(`  ${GREEN}demote${RESET} <email>                Demote an admin back to GUEST role`);
  console.log(`  ${GREEN}list${RESET}                          List all platform administrators`);
  console.log(`  ${GREEN}help${RESET}                          Show this help menu\n`);
  console.log(`${BOLD}Examples:${RESET}`);
  console.log(`  ${GRAY}npm run admin:login${RESET}`);
  console.log(`  ${GRAY}npm run admin -- login admin@seatly.com${RESET}`);
  console.log(`  ${GRAY}npm run admin -- create dev@seatly.com AdminSecret#99 "Lead Developer"${RESET}`);
  console.log(`  ${GRAY}npm run admin -- promote user@example.com${RESET}`);
  console.log(`  ${GRAY}npm run admin -- list${RESET}\n`);
}

async function handleLogin(emailArg?: string) {
  printHeader();
  const targetEmail = (emailArg || "admin@seatly.com").trim().toLowerCase();
  console.log(`${GRAY}Authenticating admin: ${BOLD}${targetEmail}${RESET}...`);

  const user = await prisma.user.findUnique({
    where: { email: targetEmail },
  });

  if (!user) {
    console.log(`${RED}✖ Error: No user found with email "${targetEmail}".${RESET}`);
    console.log(`  ${YELLOW}Tip: Run "npm run admin -- create ${targetEmail} <password>" first.${RESET}\n`);
    return;
  }

  if (user.role !== "ADMIN") {
    console.log(`${RED}✖ Error: User "${targetEmail}" has role "${user.role}", not "ADMIN".${RESET}`);
    console.log(`  ${YELLOW}Tip: Run "npm run admin -- promote ${targetEmail}" to elevate privileges.${RESET}\n`);
    return;
  }

  if (user.status === "SUSPENDED") {
    console.log(`${RED}✖ Error: Admin account "${targetEmail}" is currently SUSPENDED.${RESET}\n`);
    return;
  }

  const token = await signCliToken({
    id: user.id,
    email: user.email,
    name: user.name,
    role: "ADMIN",
    status: user.status,
  });

  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const magicLink = `${baseUrl}/api/auth/cli-login?token=${token}`;

  console.log(`\n${GREEN}${BOLD}✔ Super Admin Developer Token Generated Successfully!${RESET}`);
  console.log(`${GRAY}This link is valid for 15 minutes and will securely authenticate your browser session.${RESET}\n`);
  console.log(`${BOLD}Click or copy this Magic Login URL to access Admin Panel:${RESET}`);
  console.log(`\n${CYAN}${BOLD}${magicLink}${RESET}\n`);
}

async function handleCreate(emailArg?: string, passwordArg?: string, nameArg?: string) {
  printHeader();
  if (!emailArg || !passwordArg) {
    console.log(`${RED}✖ Error: Missing required arguments.${RESET}`);
    console.log(`  Usage: npm run admin -- create <email> <password> [name]\n`);
    return;
  }

  const email = emailArg.trim().toLowerCase();
  const password = passwordArg.trim();
  const name = nameArg ? nameArg.trim() : "Platform Administrator";

  if (password.length < 6) {
    console.log(`${RED}✖ Error: Password must be at least 6 characters long.${RESET}\n`);
    return;
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    if (existing.role === "ADMIN") {
      console.log(`${YELLOW}⚠ User "${email}" already exists and is already an ADMIN.${RESET}\n`);
    } else {
      console.log(`${YELLOW}⚠ User "${email}" exists with role "${existing.role}".${RESET}`);
      console.log(`  ${GRAY}Upgrading role to ADMIN and updating password...${RESET}`);
      const passwordHash = await bcrypt.hash(password, 10);
      await prisma.user.update({
        where: { email },
        data: { role: "ADMIN", passwordHash, status: "ACTIVE" },
      });
      console.log(`${GREEN}✔ User upgraded to Super Admin successfully!${RESET}\n`);
    }
    return;
  }

  console.log(`${GRAY}Creating new Super Admin record for ${BOLD}${email}${RESET}...`);
  const passwordHash = await bcrypt.hash(password, 10);

  const admin = await prisma.user.create({
    data: {
      email,
      name,
      passwordHash,
      role: "ADMIN",
      status: "ACTIVE",
    },
  });

  console.log(`\n${GREEN}${BOLD}✔ Super Admin Created Successfully!${RESET}`);
  console.log(`  ${BOLD}ID:${RESET}     ${admin.id}`);
  console.log(`  ${BOLD}Name:${RESET}   ${admin.name}`);
  console.log(`  ${BOLD}Email:${RESET}  ${admin.email}`);
  console.log(`  ${BOLD}Role:${RESET}   ${GREEN}${admin.role}${RESET}\n`);
}

async function handlePromote(emailArg?: string) {
  printHeader();
  if (!emailArg) {
    console.log(`${RED}✖ Error: Missing email argument.${RESET}`);
    console.log(`  Usage: npm run admin -- promote <email>\n`);
    return;
  }

  const email = emailArg.trim().toLowerCase();
  const user = await prisma.user.findUnique({ where: { email } });

  if (!user) {
    console.log(`${RED}✖ Error: User "${email}" not found.${RESET}\n`);
    return;
  }

  if (user.role === "ADMIN") {
    console.log(`${YELLOW}ℹ User "${email}" is already an ADMIN.${RESET}\n`);
    return;
  }

  await prisma.user.update({
    where: { email },
    data: { role: "ADMIN" },
  });

  console.log(`\n${GREEN}${BOLD}✔ User "${email}" successfully elevated to ADMIN role!${RESET}\n`);
}

async function handleDemote(emailArg?: string) {
  printHeader();
  if (!emailArg) {
    console.log(`${RED}✖ Error: Missing email argument.${RESET}`);
    console.log(`  Usage: npm run admin -- demote <email>\n`);
    return;
  }

  const email = emailArg.trim().toLowerCase();
  const user = await prisma.user.findUnique({ where: { email } });

  if (!user) {
    console.log(`${RED}✖ Error: User "${email}" not found.${RESET}\n`);
    return;
  }

  await prisma.user.update({
    where: { email },
    data: { role: "GUEST" },
  });

  console.log(`\n${YELLOW}${BOLD}✔ User "${email}" demoted to GUEST role.${RESET}\n`);
}

async function handleList() {
  printHeader();
  const admins = await prisma.user.findMany({
    where: { role: "ADMIN" },
    orderBy: { createdAt: "desc" },
  });

  console.log(`${BOLD}Registered Administrators (${admins.length}):${RESET}\n`);

  if (admins.length === 0) {
    console.log(`${YELLOW}No admin accounts found. Create one with "npm run admin -- create".${RESET}\n`);
    return;
  }

  console.log(
    `${GRAY}${"NAME".padEnd(25)} ${"EMAIL".padEnd(30)} ${"STATUS".padEnd(12)} ${"CREATED"}${RESET}`
  );
  console.log(`${GRAY}${"─".repeat(80)}${RESET}`);

  for (const admin of admins) {
    const statusColor = admin.status === "ACTIVE" ? GREEN : RED;
    const dateStr = new Date(admin.createdAt).toISOString().split("T")[0];
    console.log(
      `${BOLD}${admin.name.padEnd(25)}${RESET} ${CYAN}${admin.email.padEnd(30)}${RESET} ${statusColor}${admin.status.padEnd(12)}${RESET} ${GRAY}${dateStr}${RESET}`
    );
  }
  console.log();
}

async function main() {
  const args = process.argv.slice(2);
  const command = args[0] ? args[0].toLowerCase() : "help";

  try {
    switch (command) {
      case "login":
        await handleLogin(args[1]);
        break;
      case "create":
        await handleCreate(args[1], args[2], args[3]);
        break;
      case "promote":
        await handlePromote(args[1]);
        break;
      case "demote":
        await handleDemote(args[1]);
        break;
      case "list":
        await handleList();
        break;
      case "help":
      default:
        printUsage();
        break;
    }
  } catch (error: unknown) {
    console.error(`\n${RED}Execution error:${RESET}`, error);
  } finally {
    await prisma.$disconnect();
  }
}

main();
