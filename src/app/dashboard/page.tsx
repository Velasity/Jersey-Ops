import { auth } from "@/auth";
import { redirect } from "next/navigation";

export default async function DashboardPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  switch (session.user.role) {
    case "SUPER_ADMIN":
    case "ADMIN":
      redirect("/admin");
    case "STAFF":
      redirect("/staff");
    default:
      redirect("/customer");
  }
}
