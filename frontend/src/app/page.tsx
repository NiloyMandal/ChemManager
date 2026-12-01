import Link from "next/link";
import {
  Microscope,
  GraduationCap,
  Users,
  ArrowRight,
  Atom,
  Beaker,
  Droplet,
  FlaskConical,
  Hexagon,
  Cuboid,
  Sparkles,
} from "lucide-react";
import { auth } from "@/auth";
import HeroMoleculePreview from "@/components/landing/HeroMoleculePreview";

export default async function Home() {
  const session = await auth();
  const isLoggedIn = !!session?.user;
  const userRole = session?.user?.role || "STUDENT";
  const roleRedirects: Record<string, string> = {
    STUDENT: "/student",
    ADMIN: "/admin",
    PARENT: "/parent",
  };
  const dashboardUrl = isLoggedIn
    ? roleRedirects[userRole] || "/student"
    : "/login";

  return (
    <div className="min-h-screen bg-gradient-to-br from-cyan-900 via-blue-900 to-teal-900 text-white selection:bg-teal-400 selection:text-indigo-900 relative overflow-hidden">
      {/* Chemistry Background Elements */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        {/* Floating Molecules */}
        <div className="absolute top-20 left-10 animate-float opacity-20">
          <Atom className="w-24 h-24 text-teal-300" />
        </div>
        <div
          className="absolute top-40 right-20 animate-float-delayed opacity-15"
          style={{ animationDelay: "2s" }}>
          <Atom className="w-32 h-32 text-cyan-400" />
        </div>
        <div
          className="absolute bottom-40 left-1/4 animate-float opacity-10"
          style={{ animationDelay: "4s" }}>
          <Atom className="w-28 h-28 text-blue-300" />
        </div>
        <div
          className="absolute top-1/3 right-1/4 animate-float-delayed opacity-20"
          style={{ animationDelay: "1s" }}>
          <Beaker className="w-20 h-20 text-teal-400" />
        </div>
        <div
          className="absolute bottom-20 right-10 animate-float opacity-15"
          style={{ animationDelay: "3s" }}>
          <Droplet className="w-16 h-16 text-cyan-300" />
        </div>

        {/* Molecular Grid Pattern */}
        <div className="absolute inset-0 opacity-5">
          <svg width="100%" height="100%">
            <pattern
              id="molecule-pattern"
              x="0"
              y="0"
              width="100"
              height="100"
              patternUnits="userSpaceOnUse">
              <circle
                cx="50"
                cy="50"
                r="2"
                fill="currentColor"
                className="text-teal-300"
              />
              <circle
                cx="30"
                cy="30"
                r="1.5"
                fill="currentColor"
                className="text-cyan-300"
              />
              <circle
                cx="70"
                cy="70"
                r="1.5"
                fill="currentColor"
                className="text-blue-300"
              />
              <line
                x1="50"
                y1="50"
                x2="30"
                y2="30"
                stroke="currentColor"
                strokeWidth="0.5"
                className="text-teal-400"
              />
              <line
                x1="50"
                y1="50"
                x2="70"
                y2="70"
                stroke="currentColor"
                strokeWidth="0.5"
                className="text-cyan-400"
              />
            </pattern>
            <rect width="100%" height="100%" fill="url(#molecule-pattern)" />
          </svg>
        </div>
      </div>

      {/* Hero Section */}
      <header className="container mx-auto px-6 pt-16 pb-12">
        <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 text-center lg:text-left">
            <div className="inline-flex items-center gap-2 bg-white/10 px-4 py-2 rounded-full mb-5 backdrop-blur-sm border border-white/10 hover:bg-white/20 transition-colors">
              <Atom className="w-4 h-4 text-teal-300 animate-spin-slow" />
              <span className="text-sm font-medium text-teal-100">
                Interactive Chemistry Studio &amp; LMS
              </span>
            </div>
            <h1 className="text-5xl md:text-6xl font-extrabold mb-5 tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-teal-200 via-white to-purple-200 drop-shadow-lg">
              ChemManager
            </h1>
            <p className="text-lg md:text-xl text-indigo-100 max-w-xl mx-auto lg:mx-0 mb-8 leading-relaxed opacity-90">
              Master molecular sciences in a unified studio: virtual titration
              labs, 118-element orbital visualizer, live skeletal structure
              editor, 3D VSEPR models, and AI tutoring.
            </p>
            <div className="flex flex-wrap justify-center lg:justify-start gap-4 mb-6">
              {!isLoggedIn ? (
                <>
                  <Link
                    href="/register"
                    className="px-8 py-3 bg-teal-500 text-indigo-950 font-bold rounded-full hover:bg-teal-400 transition-colors shadow-lg hover:shadow-teal-500/30">
                    Get Started
                  </Link>
                  <Link
                    href="/login"
                    className="px-8 py-3 bg-white/10 backdrop-blur-sm border border-white/20 text-white font-bold rounded-full hover:bg-white/20 transition-colors">
                    Login
                  </Link>
                </>
              ) : (
                <Link
                  href={dashboardUrl}
                  className="px-8 py-3 bg-teal-500 text-indigo-950 font-bold rounded-full hover:bg-teal-400 transition-colors shadow-lg hover:shadow-teal-500/30">
                  Enter Dashboard
                </Link>
              )}
            </div>
            <div className="flex flex-wrap justify-center lg:justify-start gap-2 text-xs font-mono text-teal-200/80">
              <span className="px-2.5 py-1 rounded-full bg-white/5 border border-white/10">
                H₂O · 104.5°
              </span>
              <span className="px-2.5 py-1 rounded-full bg-white/5 border border-white/10">
                HCl + NaOH → NaCl + H₂O
              </span>
              <span className="px-2.5 py-1 rounded-full bg-white/5 border border-white/10">
                C₆H₆ · 78.11 g/mol
              </span>
            </div>
          </div>

          <div className="lg:col-span-5">
            <HeroMoleculePreview />
          </div>
        </div>
      </header>

      {/* Chemistry Studio Showcase Bento Grid */}
      <section className="container mx-auto px-6 pb-10">
        <div className="max-w-6xl mx-auto grid grid-cols-2 md:grid-cols-5 gap-3">
          {[
            {
              icon: <Beaker className="w-5 h-5 text-cyan-300" />,
              title: "Virtual Lab",
              desc: "Titration curve, burner & flame tests",
            },
            {
              icon: <FlaskConical className="w-5 h-5 text-emerald-300" />,
              title: "Periodic Table",
              desc: "Bohr orbits, trends & bonding",
            },
            {
              icon: <Hexagon className="w-5 h-5 text-indigo-300" />,
              title: "Organic Canvas",
              desc: "Valence check, SMILES & arrows",
            },
            {
              icon: <Cuboid className="w-5 h-5 text-amber-300" />,
              title: "3D Studio",
              desc: "Dipoles, ESP, lone pairs & XYZ",
            },
            {
              icon: <Sparkles className="w-5 h-5 text-pink-300" />,
              title: "AI Chemistry",
              desc: "Syllabus tutor & quiz coach",
            },
          ].map((item) => (
            <div
              key={item.title}
              className="bg-white/5 backdrop-blur-md border border-white/10 rounded-2xl p-4 hover:bg-white/10 transition-colors">
              <div className="mb-2">{item.icon}</div>
              <h3 className="text-sm font-bold text-white">{item.title}</h3>
              <p className="text-xs text-slate-300 mt-0.5">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Navigation Grid */}
      <main className="container mx-auto px-6 pb-20">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 max-w-6xl mx-auto">
          {/* Student Portal Card */}
          <Link href="/student" className="group">
            <div className="h-full bg-white/5 backdrop-blur-lg border border-white/10 rounded-2xl p-6 hover:bg-white/10 transition-all duration-300 hover:scale-[1.02] hover:shadow-xl hover:shadow-teal-500/20 active:scale-95">
              <div className="w-12 h-12 bg-gradient-to-br from-teal-400 to-emerald-500 rounded-xl flex items-center justify-center mb-4 group-hover:rotate-6 transition-transform shadow-lg">
                <Microscope className="w-6 h-6 text-white" />
              </div>
              <h2 className="text-2xl font-bold mb-2 text-white group-hover:text-teal-300 transition-colors">
                Student Portal
              </h2>
              <p className="text-slate-300 text-sm mb-4">
                Access your personalized dashboard, join daily challenges, and
                track your leaderboard status.
              </p>
              <div className="flex items-center text-teal-300 text-sm font-semibold group-hover:translate-x-1 transition-transform">
                Enter Dashboard <ArrowRight className="w-4 h-4 ml-1" />
              </div>
            </div>
          </Link>

          {/* Teacher/Admin Card */}
          <Link href="/admin" className="group">
            <div className="h-full bg-white/5 backdrop-blur-lg border border-white/10 rounded-2xl p-6 hover:bg-white/10 transition-all duration-300 hover:scale-[1.02] hover:shadow-xl hover:shadow-purple-500/20 active:scale-95">
              <div className="w-12 h-12 bg-gradient-to-br from-purple-400 to-indigo-500 rounded-xl flex items-center justify-center mb-4 group-hover:rotate-6 transition-transform shadow-lg">
                <Users className="w-6 h-6 text-white" />
              </div>
              <h2 className="text-2xl font-bold mb-2 text-white group-hover:text-purple-300 transition-colors">
                Admin Suite
              </h2>
              <p className="text-slate-300 text-sm mb-4">
                Manage batches, track student attendance, and monitor fee
                payments seamlessly.
              </p>
              <div className="flex items-center text-purple-300 text-sm font-semibold group-hover:translate-x-1 transition-transform">
                Manage Class <ArrowRight className="w-4 h-4 ml-1" />
              </div>
            </div>
          </Link>

          {/* Parent Portal Card */}
          <Link href="/parent" className="group">
            <div className="h-full bg-white/5 backdrop-blur-lg border border-white/10 rounded-2xl p-6 hover:bg-white/10 transition-all duration-300 hover:scale-[1.02] hover:shadow-xl hover:shadow-pink-500/20 active:scale-95">
              <div className="w-12 h-12 bg-gradient-to-br from-pink-400 to-rose-500 rounded-xl flex items-center justify-center mb-4 group-hover:rotate-6 transition-transform shadow-lg">
                <GraduationCap className="w-6 h-6 text-white" />
              </div>
              <h2 className="text-2xl font-bold mb-2 text-white group-hover:text-pink-300 transition-colors">
                Parents
              </h2>
              <p className="text-slate-300 text-sm mb-4">
                View your child&apos;s academic progress, attendance records,
                and upcoming PTM schedules.
              </p>
              <div className="flex items-center text-pink-300 text-sm font-semibold group-hover:translate-x-1 transition-transform">
                View Progress <ArrowRight className="w-4 h-4 ml-1" />
              </div>
            </div>
          </Link>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-white/5 py-8 text-center text-slate-400 text-sm">
        <p>Made by Niloy with love ❤️</p>
      </footer>
    </div>
  );
}
