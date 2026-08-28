import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { GrantForm } from "@/components/GrantForm";

export default async function NewGrantPage() {
  const user = await requireSession();
  if (user.role !== "FUNDER" && user.role !== "ADMIN") {
    redirect("/grants");
  }
  const researchers = await prisma.user.findMany({
    where: { role: "RESEARCHER" },
    orderBy: { name: "asc" },
    select: { id: true, name: true, email: true, kycStatus: true },
  });
  return (
    <div className="max-w-3xl">
      <p className="text-xs uppercase tracking-[0.2em] text-rail-700">New award</p>
      <h1 className="mt-1 font-display text-4xl">Create a grant</h1>
      <p className="mt-2 text-sm text-ink-600">
        Funds are allocated to the grant pool on activation, then held per milestone.
        Nothing pays out until a milestone is approved.
      </p>
      <div className="mt-8">
        <GrantForm researchers={researchers} />
      </div>
    </div>
  );
}
