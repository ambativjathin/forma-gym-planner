import { Suspense } from "react";
import { TodayDashboard } from "@/components/TodayDashboard";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string }>;
}) {
  const params = await searchParams;
  const forceEdit = params?.edit === "1";

  return (
    <Suspense
      fallback={
        <div className="space-y-6 animate-pulse">
          <div className="h-12 w-72 rounded-lg bg-[#15171B]" />
          <div className="h-64 w-full rounded-lg bg-[#15171B]" />
        </div>
      }
    >
      <TodayDashboard forceEdit={forceEdit} />
    </Suspense>
  );
}
