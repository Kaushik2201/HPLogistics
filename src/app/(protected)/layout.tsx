import { redirect } from "next/navigation";
import { getSessionUsername } from "@/lib/session";

export default async function ProtectedLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const username = await getSessionUsername();

  if (!username) {
    redirect("/login");
  }

  return children;
}