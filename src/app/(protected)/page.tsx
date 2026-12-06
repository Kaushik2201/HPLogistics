import { redirect } from "next/navigation";
import { getSessionUsername } from "@/lib/session";
import HomeDashboard from "./HomeDashboard";

export default async function Home() {
  const username = await getSessionUsername();

  if (!username) {
    redirect("/login");
  }

  return <HomeDashboard username={username} />;
}