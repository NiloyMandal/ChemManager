import StudentNavbar from "@/components/student/StudentNavbar";
import { auth } from "@/auth";

export default async function StudentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();

  return (
    <div className="flex flex-col min-h-screen bg-[#F4F7F9]">
      <StudentNavbar userName={session?.user?.name || "Student"} />
      <main className="flex-1">{children}</main>
    </div>
  );
}
