import { AuthHeading } from "@/components/auth/auth-card";
import { ForgotForm } from "@/components/auth/auth-forms";

export const metadata = { title: "Wachtwoord vergeten" };

export default function ForgotPage() {
  return (
    <>
      <AuthHeading title="Wachtwoord vergeten" description="Vul je e-mailadres in. Je ontvangt een link om een nieuw wachtwoord in te stellen." />
      <ForgotForm />
    </>
  );
}
