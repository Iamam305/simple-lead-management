import { redirect } from "next/navigation";
import Workspace from "@/components/crm/workspace";
import { isAuthenticated } from "@/lib/auth";
import { demo, getLead, getSuggestions, listLeads } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function Page() {
  if (!(await isAuthenticated())) redirect("/sign-in");
  const [list, suggestions] = await Promise.all([listLeads(), getSuggestions()]);
  const lead = demo && list.items[0] ? await getLead(list.items[0].id) : null;
  return <Workspace initialList={list} initialLead={lead} initialSuggestions={suggestions} demo={demo} buildTime={process.env.FIELDWORK_BUILD_TIME} />;
}
