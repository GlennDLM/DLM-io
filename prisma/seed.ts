/**
 * Basisgegevens (geen testdata). Veilig om meerdere keren uit te voeren.
 */
import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();

async function main() {
  await db.companySettings.upsert({ where: { id: "default" }, update: {}, create: { id: "default", companyName: "De Leo Media" } });

  const qr = await db.externalTool.findFirst({ where: { url: "https://qr.deleomedia.nl" } });
  if (!qr) {
    await db.externalTool.create({
      data: { name: "QR-generator", url: "https://qr.deleomedia.nl", description: "QR-codes maken en beheren", icon: "qr", sortOrder: 10 },
    });
  }
  console.log("Seed voltooid.");
}

main().finally(() => db.$disconnect());
