import { PrismaClient, RoleName, StaffDepartment } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  for (const department of [
    [StaffDepartment.DESIGN, "Design"],
    [StaffDepartment.PRINTING, "Printing"],
    [StaffDepartment.PRESSING, "Pressing"],
    [StaffDepartment.CUTTING, "Cutting"],
    [StaffDepartment.SEWING, "Sewing"],
    [StaffDepartment.QUALITY_CONTROL, "Quality Control"],
    [StaffDepartment.PACKAGING_DELIVERY, "Packaging / Delivery"],
  ] as const) {
    await prisma.department.upsert({
      where: { name: department[0] },
      update: { label: department[1] },
      create: { name: department[0], label: department[1] },
    });
  }

  await prisma.businessSettings.upsert({
    where: { id: "business" },
    update: {},
    create: { id: "business", name: "Jersey Ops" },
  });

  const email = process.env.ADMIN_BOOTSTRAP_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_BOOTSTRAP_PASSWORD;
  const name = process.env.ADMIN_BOOTSTRAP_NAME?.trim() || "Jersey Ops Administrator";

  const unsafePlaceholder = email === "admin@example.com" || password === "generate-a-strong-one-time-password";
  if (email && password && !unsafePlaceholder) {
    if (password.length < 12) {
      throw new Error("ADMIN_BOOTSTRAP_PASSWORD must contain at least 12 characters.");
    }
    const passwordHash = await bcrypt.hash(password, 12);
    await prisma.user.upsert({
      where: { email },
      update: { name, role: RoleName.SUPER_ADMIN, active: true },
      create: { name, email, passwordHash, role: RoleName.SUPER_ADMIN },
    });
  }

  const sampleEmail = "sample.customer@jerseyops.local";
  const samplePassword = "SampleCustomer2026!";
  const samplePasswordHash = await bcrypt.hash(samplePassword, 12);
  await prisma.user.upsert({
    where: { email: sampleEmail },
    update: {
      name: "Sample Customer",
      role: RoleName.CUSTOMER,
      active: true,
    },
    create: {
      name: "Sample Customer",
      email: sampleEmail,
      passwordHash: samplePasswordHash,
      role: RoleName.CUSTOMER,
      customer: {
        create: { phone: "555-0100" },
      },
    },
  });
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
