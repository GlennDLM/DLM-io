import { test } from "node:test";
import assert from "node:assert/strict";
import { ALL_PERMISSIONS, DEFAULT_ROLES, exceedingPermissions, hasPermission, isKnownPermission, mergePermissions } from "../src/lib/permissions";

const role = (key: string) => DEFAULT_ROLES.find((r) => r.key === key)!;
const has = (key: string, p: string) => role(key).permissions.some((x) => x.permission === p);

test("alle rechten in standaardrollen bestaan in de catalogus", () => {
  for (const r of DEFAULT_ROLES) for (const p of r.permissions) assert.ok(isKnownPermission(p.permission), `${r.key}: ${p.permission}`);
  assert.ok(ALL_PERMISSIONS.length > 100);
});

test("ruimste bereik wint bij meerdere rollen", () => {
  const eff = mergePermissions([{ permission: "klanten.bekijken", scope: "toegewezen" }, { permission: "klanten.bekijken", scope: "team" }], false);
  assert.equal(eff.map.get("klanten.bekijken"), "team");
  assert.ok(hasPermission(eff, "klanten.bekijken", "team"));
  assert.ok(!hasPermission(eff, "klanten.bekijken", "alles"));
  assert.ok(!hasPermission(eff, "klanten.bewerken"));
});

test("super admin heeft alles", () => {
  const eff = mergePermissions([], true);
  assert.ok(hasPermission(eff, "salarissen.bekijken", "alles"));
});

test("niemand kent rechten toe die hoger zijn dan de eigen rechten", () => {
  const admin = mergePermissions(role("admin").permissions, false);
  assert.deepEqual(exceedingPermissions(admin, role("medewerker").permissions), []);
  assert.deepEqual(exceedingPermissions(admin, [{ permission: "salarissen.bekijken", scope: "alles" }]), ["salarissen.bekijken"]);
  const lead = mergePermissions(role("teamlead").permissions, false);
  assert.deepEqual(exceedingPermissions(lead, [{ permission: "projecten.bekijken", scope: "alles" }]), ["projecten.bekijken"], "breder bereik dan eigen bereik");
  assert.deepEqual(exceedingPermissions(mergePermissions([], true), [{ permission: "salarissen.bekijken", scope: "alles" }]), []);
});

test("admin mist wat volgens het masterplan voorbehouden is aan super admin", () => {
  for (const p of ["salarissen.bekijken", "koppelingen.bewerken", "beveiliging.bewerken", "definitief_verwijderen.verwijderen", "beveiligingslog.bekijken", "rollen.verwijderen"]) {
    assert.ok(!has("admin", p), `admin mag geen ${p}`);
  }
  assert.ok(has("admin", "gebruikers.aanmaken") && has("admin", "omzet.bekijken"));
});

test("medewerker en stagiair zien geen omzet, salarissen of financiën", () => {
  for (const k of ["medewerker", "stagiair", "freelancer"]) {
    for (const p of ["omzet.bekijken", "salarissen.bekijken", "financien.bekijken", "gebruikers.bekijken", "instellingen.bekijken"]) assert.ok(!has(k, p), `${k}: ${p}`);
  }
  assert.ok(!has("stagiair", "klanten.bekijken"), "stagiair: geen klantdossiers buiten toegewezen taken");
});

test("teamlead ziet geen bedrijfsomzet; 2FA verplicht voor super admin en admin", () => {
  assert.ok(!has("teamlead", "omzet.bekijken"));
  assert.ok(role("super_admin").requiresTwoFactor && role("admin").requiresTwoFactor);
});
