import { PageHeader } from "@/components/ui/page-header";
import { db } from "@/lib/db";
import { can, requireUser } from "@/server/auth/current-user";
import { avatarUrl, employeeFormOptions } from "@/server/team";
import { CURRENT_EMPLOYEES, fullName } from "@/lib/organization";
import { TeamDirectory } from "./team-directory";

export const metadata = { title: "Team" };

/** Smoelenboek: iedereen ziet actieve collega's; beheerders zien ook voorbereide, uitgenodigde en inactieve profielen. */
export default async function TeamPage({ searchParams }: { searchParams: Promise<{ toevoegen?: string }> }) {
  const me = await requireUser();
  const isManager = can(me, "gebruikers.bekijken");
  const canCreate = can(me, "gebruikers.aanmaken");
  const users = await db.user.findMany({
    where: isManager ? {} : { status: "ACTIVE" },
    orderBy: { name: "asc" },
    include: { department: true, disciplines: { include: { discipline: true } } },
  });
  const existing = new Set(users.map((u) => u.name.toLowerCase()));
  const missingCurrent = CURRENT_EMPLOYEES.filter((e) => !existing.has(fullName(e.firstName, e.lastName).toLowerCase())).length;
  const departments = await db.department.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }] });
  return (
    <>
      <PageHeader title="Team" description="Collega's, functies, afdelingen en vakgebieden." breadcrumbs={[{ label: "Team" }]} />
      <TeamDirectory
        meId={me.id}
        canCreate={canCreate}
        showStatus={isManager}
        missingCurrent={canCreate ? missingCurrent : 0}
        openAdd={(await searchParams).toevoegen === "1" && canCreate}
        options={canCreate ? await employeeFormOptions(me) : null}
        departments={departments.map((d) => ({ id: d.id, name: d.name }))}
        people={users.map((u) => ({
          id: u.id, name: u.name, jobTitle: u.jobTitle, email: u.email, phone: u.phone, status: u.status,
          avatar: avatarUrl(u), departmentId: u.departmentId, department: u.department?.name ?? null,
          disciplines: u.disciplines.map((d) => ({ id: d.disciplineId, name: d.discipline.name, domain: d.discipline.domain as "social" | "web" | "content" | null })),
        }))}
      />
    </>
  );
}
