// Seed a demo account for local development.
// Run: `npx prisma db seed`  (also runs on `prisma migrate reset`).
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const email = "demo@companystarter.test";
  const passwordHash = await bcrypt.hash("password123", 10);
  await prisma.user.upsert({
    where: { email },
    update: { name: "Demo User", passwordHash },
    create: { email, name: "Demo User", passwordHash },
  });
  console.log(`Seeded demo user: ${email} / password123`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
