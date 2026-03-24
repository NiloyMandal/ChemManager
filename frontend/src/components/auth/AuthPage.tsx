"use client";

import { useState } from "react";
import Link from "next/link";
import { login, register } from "@/actions/auth";
import {
  Atom,
  Loader2,
  Sparkles,
  Grid3X3,
  FlaskConical,
  PenTool,
  Plus,
  Minus,
  Users,
  Eye,
  EyeOff,
} from "lucide-react";
import { motion } from "framer-motion";

export default function AuthPage({
  initialView = "login",
}: {
  initialView?: "login" | "register";
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [contactNumber, setContactNumber] = useState("");
  const [isLogin, setIsLogin] = useState(initialView === "login");
  const [role, setRole] = useState<"STUDENT" | "TEACHER" | "PARENT">("STUDENT");
  const [studentIds, setStudentIds] = useState<string[]>([""]); // for PARENT role
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const LINKED_STUDENTS_KEY = (email: string) =>
    `chemmastery_parent_students_${email.toLowerCase()}`;

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const formData = new FormData();
    formData.append("email", email);
    formData.append("password", password);
    if (!isLogin) {
      formData.append("fullName", fullName);
      formData.append("role", role);
      formData.append("contactNumber", contactNumber);
    }

    try {
      if (isLogin) {
        const result = await login(undefined, formData);
        if (result) {
          setError(result);
        } else {
          // Login successful, redirect handled by server action or we force it here?
          // NextAuth signIn redirects by default. If we are here, maybe it didn't redirect or we caught error?
          // Actually, if signIn succeeds, it redirects and throws NEXT_REDIRECT error which we rethrew in action.
          // So we shouldn't reach here if success.
          // But if we do, it might be due to credentials mismatch returned as string.
          // Wait, my action returns string error.
          // If success, it throws Redirect.
        }
      } else {
        const result = await register(undefined, formData);
        if (result === "Success") {
          // Persist linked student emails for parent role
          if (role === "PARENT") {
            const validEmails = studentIds.map((s) => s.trim()).filter(Boolean);
            if (validEmails.length > 0) {
              localStorage.setItem(
                LINKED_STUDENTS_KEY(email),
                JSON.stringify(validEmails),
              );
            }
          }
          alert("Signup successful! Please log in.");
          setIsLogin(true);
        } else {
          setError(result || "Registration failed");
        }
      }
    } catch (err: unknown) {
      // NextAuth redirect errors are handled automatically.
      // Only genuine failures reach here.
      if (err instanceof Error && !err.message.includes("NEXT_REDIRECT")) {
        setError(err.message || "An unexpected error occurred");
      }
    } finally {
      setLoading(false);
    }
  };

  const features = [
    {
      icon: <FlaskConical className="w-5 h-5" />,
      text: "Virtual Lab Simulations",
    },
    { icon: <Atom className="w-5 h-5" />, text: "3D Molecular Viewer" },
    { icon: <Grid3X3 className="w-5 h-5" />, text: "Periodic Table" },
    { icon: <PenTool className="w-5 h-5" />, text: "Organic Canvas" },
  ];

  return (
    <div className="min-h-screen flex">
      {/* Left Side - Illustration/Branding */}
      <div className="hidden lg:flex lg:w-1/2 bg-gradient-to-br from-indigo-600 via-purple-600 to-violet-700 relative overflow-hidden">
        {/* Animated Background Elements */}
        <div className="absolute inset-0">
          <div className="absolute top-20 left-20 w-72 h-72 bg-white/10 rounded-full blur-3xl animate-float" />
          <div className="absolute bottom-20 right-20 w-96 h-96 bg-indigo-400/20 rounded-full blur-3xl animate-float delay-200" />
          <div className="absolute top-1/2 left-1/3 w-48 h-48 bg-purple-300/20 rounded-full blur-2xl animate-bounce-subtle" />
        </div>

        {/* Grid Pattern Overlay */}
        <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PGRlZnM+PHBhdHRlcm4gaWQ9ImdyaWQiIHdpZHRoPSI2MCIgaGVpZ2h0PSI2MCIgcGF0dGVyblVuaXRzPSJ1c2VyU3BhY2VPblVzZSI+PHBhdGggZD0iTSAxMCAwIEwgMCAwIDAgMTAiIGZpbGw9Im5vbmUiIHN0cm9rZT0icmdiYSgyNTUsMjU1LDI1NSwwLjA1KSIgc3Ryb2tlLXdpZHRoPSIxIi8+PC9wYXR0ZXJuPjwvZGVmcz48cmVjdCB3aWR0aD0iMTAwJSIgaGVpZ2h0PSIxMDAlIiBmaWxsPSJ1cmwoI2dyaWQpIi8+PC9zdmc+')] opacity-60" />

        <div className="relative z-10 flex flex-col justify-center px-16 text-white">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}>
            <Link
              href="/"
              className="flex items-center gap-3 mb-6 hover:opacity-80 transition-opacity">
              <div className="p-3 bg-white/10 backdrop-blur-sm rounded-2xl border border-white/20">
                <Atom className="w-8 h-8 animate-spin-slow" />
              </div>
              <span className="text-2xl font-bold">ChemManager</span>
            </Link>

            <h1 className="text-5xl font-extrabold mb-4 leading-tight">
              Master Chemistry
              <br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-teal-300 to-cyan-300">
                Like Never Before
              </span>
            </h1>

            <p className="text-lg text-indigo-100 mb-10 max-w-md">
              Join thousands of students mastering molecular sciences through
              interactive labs and gamified learning.
            </p>

            {/* Feature Pills */}
            <div className="space-y-3">
              {features.map((feature, idx) => (
                <motion.div
                  key={idx}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.2 + idx * 0.1 }}
                  className="flex items-center gap-3 text-indigo-100">
                  <div className="p-2 bg-white/10 rounded-lg backdrop-blur-sm">
                    {feature.icon}
                  </div>
                  <span className="font-medium">{feature.text}</span>
                </motion.div>
              ))}
            </div>
          </motion.div>
        </div>
      </div>

      {/* Right Side - Auth Form */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-8 bg-slate-50">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden border border-slate-100">
          {/* Mobile Header */}
          <Link
            href="/"
            className="lg:hidden block p-6 bg-gradient-to-br from-indigo-600 to-purple-600 text-center text-white hover:opacity-90 transition-opacity">
            <div className="mx-auto bg-white/20 w-14 h-14 rounded-2xl flex items-center justify-center mb-3 backdrop-blur-sm">
              <Atom className="w-7 h-7 animate-spin-slow" />
            </div>
            <h2 className="text-2xl font-bold">ChemManager</h2>
          </Link>

          <div className="p-8">
            <div className="text-center mb-8">
              <div className="inline-flex items-center gap-2 px-3 py-1 bg-indigo-50 rounded-full text-indigo-600 text-xs font-medium mb-3">
                <Sparkles className="w-3 h-3" />
                {isLogin ? "Welcome back!" : "Join us today"}
              </div>
              <h3 className="text-2xl font-bold text-slate-800">
                {isLogin ? "Sign In" : "Create Account"}
              </h3>
              <p className="text-slate-500 text-sm mt-1">
                {isLogin
                  ? "Enter your credentials to continue"
                  : "Fill in the details to get started"}
              </p>
            </div>

            {error && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-red-50 text-red-600 p-4 rounded-xl text-sm mb-6 border border-red-100">
                {error}
              </motion.div>
            )}

            <form onSubmit={handleAuth} className="space-y-5">
              {!isLogin && (
                <>
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-2">
                      Full Name
                    </label>
                    <input
                      type="text"
                      id="fullName"
                      name="fullName"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all outline-none"
                      placeholder="John Doe"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-2">
                      I am a...
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {(["STUDENT", "PARENT"] as const).map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => setRole(r)}
                          className={`py-2.5 px-1 rounded-xl text-sm font-semibold capitalize border-2 transition-all ${
                            role === r
                              ? "bg-indigo-600 text-white border-indigo-600 shadow-lg shadow-indigo-500/25"
                              : "bg-white text-slate-600 border-slate-200 hover:border-indigo-300 hover:bg-indigo-50"
                          }`}>
                          {r.toLowerCase()}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-2">
                      Contact Number
                    </label>
                    <input
                      type="tel"
                      id="contactNumber"
                      name="contactNumber"
                      required
                      value={contactNumber}
                      onChange={(e) => setContactNumber(e.target.value)}
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all outline-none"
                      placeholder="+91 9876543210"
                    />
                  </div>

                  {/* Student IDs — only shown for PARENT role */}
                  {role === "PARENT" && (
                    <div>
                      <label className="flex items-center gap-2 text-sm font-semibold text-slate-700 mb-2">
                        <Users className="w-4 h-4 text-indigo-500" />
                        Linked Student Email
                        <span className="text-xs font-normal text-slate-400">
                          (optional)
                        </span>
                      </label>
                      <div className="space-y-2">
                        {studentIds.map((sid, idx) => (
                          <div key={idx} className="flex gap-2">
                            <input
                              type="email"
                              value={sid}
                              onChange={(e) => {
                                const updated = [...studentIds];
                                updated[idx] = e.target.value;
                                setStudentIds(updated);
                              }}
                              placeholder={`Student email #${idx + 1} (e.g. student@study.com)`}
                              className="flex-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all outline-none"
                            />
                            {studentIds.length > 1 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setStudentIds((prev) =>
                                    prev.filter((_, i) => i !== idx),
                                  )
                                }
                                className="p-2 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition"
                                aria-label="Remove student ID">
                                <Minus className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => setStudentIds((prev) => [...prev, ""])}
                        className="mt-2 flex items-center gap-1.5 text-xs text-indigo-600 hover:underline font-medium">
                        <Plus className="w-3.5 h-3.5" /> Add another student
                      </button>
                    </div>
                  )}
                </>
              )}

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">
                  Email
                </label>
                <input
                  type="email"
                  id="email"
                  name="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all outline-none"
                  placeholder="you@example.com"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">
                  Password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    id="password"
                    name="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full px-4 py-3 pr-12 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all outline-none"
                    placeholder="••••••••"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 transition-all"
                    aria-label={showPassword ? "Hide password" : "Show password"}>
                    {showPassword ? (
                      <EyeOff className="w-4.5 h-4.5" />
                    ) : (
                      <Eye className="w-4.5 h-4.5" />
                    )}
                  </button>
                </div>
                {!isLogin && (
                  <p className="text-xs text-slate-400 mt-1">
                    Must be at least 6 characters.
                  </p>
                )}
              </div>

              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                type="submit"
                disabled={loading}
                className="w-full bg-gradient-to-r from-indigo-600 to-purple-600 text-white py-3.5 rounded-xl font-bold hover:from-indigo-500 hover:to-purple-500 transition-all flex items-center justify-center disabled:opacity-70 disabled:cursor-not-allowed shadow-lg shadow-indigo-500/25">
                {loading ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin mr-2" />
                    Please wait...
                  </>
                ) : isLogin ? (
                  "Sign In →"
                ) : (
                  "Create Account →"
                )}
              </motion.button>
            </form>

            <div className="mt-8 text-center">
              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-slate-200" />
                </div>
                <div className="relative bg-white px-4 text-sm text-slate-500">
                  {isLogin ? "New to ChemManager?" : "Already have an account?"}
                </div>
              </div>
              <button
                onClick={() => setIsLogin(!isLogin)}
                className="mt-4 text-indigo-600 font-bold hover:underline">
                {isLogin ? "Create an account" : "Sign in instead"}
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
