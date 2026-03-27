"use client";

import { useState, useEffect, useRef } from "react";
import { useSession } from "next-auth/react";
import Link from "next/link";
import {
  ArrowLeft,
  User,
  Mail,
  Save,
  X,
  Camera,
  AlertCircle,
  Phone,
  Trash2,
  Shield,
  RotateCcw,
  Eye,
  EyeOff,
  Loader2,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import {
  updateUserProfile,
  fetchUserProfile,
  uploadProfilePicture,
  deleteProfilePicture,
} from "./actions";

export default function ProfilePage() {
  const { data: session, status } = useSession();
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Initialize from session data
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [bio, setBio] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState("");
  const [rollNumber, setRollNumber] = useState("");
  const [className, setClassName] = useState("");
  const [createdAt, setCreatedAt] = useState("");
  const [profilePictureUrl, setProfilePictureUrl] = useState<string | null>(
    null,
  );

  // UI state
  const [isEditing, setIsEditing] = useState(false);
  const [tempName, setTempName] = useState(name);
  const [tempBio, setTempBio] = useState(bio);
  const [tempPhone, setTempPhone] = useState(phone);
  const [isLoading, setIsLoading] = useState(false);
  const [uploadingPicture, setUploadingPicture] = useState(false);
  const [deletingPicture, setDeletingPicture] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  // Password change state
  const [pwModal, setPwModal] = useState(false);
  const [pwForm, setPwForm] = useState({ current: "", newPw: "", confirm: "" });
  const [pwError, setPwError] = useState<string | null>(null);
  const [pwSaving, setPwSaving] = useState(false);
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);

  // Load profile data on mount or when session changes
  useEffect(() => {
    if (status === "authenticated" && session?.user) {
      setName(session.user.name || "");
      setEmail(session.user.email || "");

      // Fetch full profile from backend if available
      const loadProfile = async () => {
        try {
          const profile = await fetchUserProfile();
          setName(profile.name);
          setEmail(profile.email);
          setBio(profile.bio || "");
          setPhone(profile.phone || "");
          setRole(profile.role || "");
          setRollNumber(profile.roll_number || "");
          setClassName(profile.class_name || "");
          setCreatedAt(profile.created_at || "");
          setProfilePictureUrl(profile.profile_picture_url || null);
        } catch (err) {
          // Fall back to session data
          setName(session.user.name || "");
          setEmail(session.user.email || "");
        }
      };

      loadProfile();
    }
  }, [session?.user?.token, status]);

  // Sync temp fields when entering edit mode
  useEffect(() => {
    if (isEditing) {
      setTempName(name);
      setTempBio(bio);
      setTempPhone(phone);
      setError(null);
      setSuccess(false);
    }
  }, [isEditing, name, bio, phone]);

  const handleSave = async () => {
    if (!tempName.trim()) {
      setError("Name cannot be empty");
      return;
    }

    if (isLoading) return;

    setIsLoading(true);
    setError(null);
    setSuccess(false);

    try {
      await updateUserProfile(tempName, tempBio, tempPhone);
      setName(tempName);
      setBio(tempBio);
      setPhone(tempPhone);
      setIsEditing(false);
      setSuccess(true);

      // Clear success message after 3 seconds
      setTimeout(() => setSuccess(false), 3000);
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to save profile";
      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCancel = () => {
    setTempName(name);
    setTempBio(bio);
    setTempPhone(phone);
    setIsEditing(false);
    setError(null);
  };

  const handleCameraClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file is an image
    if (!file.type.startsWith("image/")) {
      setError("Please select a valid image file");
      return;
    }

    // Validate file size (max 2MB — matches backend limit)
    if (file.size > 2 * 1024 * 1024) {
      setError("Image size must be less than 2MB");
      return;
    }

    setUploadingPicture(true);
    setError(null);

    try {
      // Convert file to base64 data URL
      const reader = new FileReader();
      reader.onload = async (event) => {
        const dataUrl = event.target?.result as string;

        try {
          await uploadProfilePicture(dataUrl);
          setProfilePictureUrl(dataUrl);
          setSuccess(true);
          setTimeout(() => setSuccess(false), 3000);
        } catch (err) {
          const errorMessage =
            err instanceof Error ? err.message : "Failed to upload picture";
          setError(errorMessage);
        } finally {
          setUploadingPicture(false);
        }
      };
      reader.onerror = () => {
        setError("Failed to read image file");
        setUploadingPicture(false);
      };
      reader.readAsDataURL(file);
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to process image";
      setError(errorMessage);
      setUploadingPicture(false);
    }
  };

  // Show loading state while session is being resolved.
  // Middleware already protects /student/* routes, so an unauthenticated
  // user can never reach this page. Treat both "loading" and the brief
  // "unauthenticated" phase (that occurs during client-side navigation
  // before the session refetch completes) as loading.

  const submitPasswordChange = async () => {
    setPwError(null);
    if (!pwForm.current) { setPwError("Current password is required."); return; }
    if (pwForm.newPw.length < 6) { setPwError("New password must be at least 6 characters."); return; }
    if (pwForm.newPw !== pwForm.confirm) { setPwError("New passwords do not match."); return; }
    setPwSaving(true);
    try {
      const token = session?.user?.token;
      const res = await fetch("/backend/api/profile/password", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ current_password: pwForm.current, new_password: pwForm.newPw }),
      });
      if (res.ok) {
        setSuccess(true);
        setTimeout(() => setSuccess(false), 3000);
        setPwModal(false);
        setPwForm({ current: "", newPw: "", confirm: "" });
      } else {
        const err = await res.json().catch(() => null);
        setPwError(err?.message || "Failed to change password.");
      }
    } catch {
      setPwError("Failed to change password.");
    } finally {
      setPwSaving(false);
    }
  };

  const handleDeletePicture = async () => {
    setDeletingPicture(true);
    setError(null);
    try {
      await deleteProfilePicture();
      setProfilePictureUrl(null);
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to delete picture";
      setError(errorMessage);
    } finally {
      setDeletingPicture(false);
    }
  };

  if (status !== "authenticated") {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 p-6 font-sans text-slate-900 flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-slate-200 border-t-indigo-500 rounded-full animate-spin mx-auto mb-4" />
          <p className="text-slate-600">Loading your profile...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 p-6 font-sans text-slate-900">
      {/* Animated Background Orbs */}
      <div
        className="fixed inset-0 overflow-hidden pointer-events-none -z-10"
        aria-hidden="true">
        <div className="absolute -top-40 -right-40 w-80 h-80 bg-gradient-to-br from-blue-400/20 to-purple-400/20 rounded-full blur-3xl animate-float" />
        <div className="absolute top-1/2 -left-40 w-80 h-80 bg-gradient-to-br from-teal-400/20 to-emerald-400/20 rounded-full blur-3xl animate-float delay-200" />
      </div>

      <div className="max-w-4xl mx-auto">
        {/* Back Button */}
        <Link
          href="/student"
          className="inline-flex items-center text-slate-600 hover:text-indigo-600 mb-6 transition-colors group">
          <ArrowLeft className="w-4 h-4 mr-2 group-hover:-translate-x-1 transition-transform" />
          Back to Dashboard
        </Link>

        {/* Error Message */}
        <AnimatePresence>
        {error && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg flex items-center gap-3">
            <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0" />
            <p className="text-red-700">{error}</p>
          </motion.div>
        )}
        </AnimatePresence>

        {/* Success Message */}
        <AnimatePresence>
        {success && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="mb-4 p-4 bg-emerald-50 border border-emerald-200 rounded-lg flex items-center gap-3">
            <div className="w-5 h-5 bg-emerald-600 rounded-full flex items-center justify-center text-white text-sm">
              ✓
            </div>
            <p className="text-emerald-700">Profile updated successfully!</p>
          </motion.div>
        )}
        </AnimatePresence>

        {/* Profile Card */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white rounded-3xl shadow-xl border border-slate-100 overflow-hidden">
          {/* Header Section with Gradient */}
          <div className="relative h-32 bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500">
            <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PGRlZnM+PHBhdHRlcm4gaWQ9ImdyaWQiIHdpZHRoPSI2MCIgaGVpZ2h0PSI2MCIgcGF0dGVyblVuaXRzPSJ1c2VyU3BhY2VPblVzZSI+PHBhdGggZD0iTSAxMCAwIEwgMCAwIDAgMTAiIGZpbGw9Im5vbmUiIHN0cm9rZT0icmdiYSgyNTUsMjU1LDI1NSwwLjEpIiBzdHJva2Utd2lkdGg9IjEiLz48L3BhdHRlcm4+PC9kZWZzPjxyZWN0IHdpZHRoPSIxMDAlIiBoZWlnaHQ9IjEwMCUiIGZpbGw9InVybCgjZ3JpZCkiLz48L3N2Zz4=')] opacity-50" />
          </div>

          {/* Profile Picture */}
          <div className="relative px-8 -mt-16 mb-6">
            <div className="relative inline-block">
              {profilePictureUrl ? (
                // eslint-disable-next-line @next/next/no-img-element -- base64 data: URIs not supported by next/image
                <img
                  src={profilePictureUrl}
                  alt={name}
                  className="w-32 h-32 rounded-full object-cover shadow-2xl border-4 border-white"
                />
              ) : (
                <div className="w-32 h-32 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white text-4xl font-bold shadow-2xl border-4 border-white">
                  {name.charAt(0).toUpperCase()}
                </div>
              )}
              <motion.button
                whileHover={{ scale: uploadingPicture ? 1 : 1.1 }}
                whileTap={{ scale: uploadingPicture ? 1 : 0.95 }}
                onClick={handleCameraClick}
                disabled={uploadingPicture}
                className="absolute bottom-0 right-0 w-10 h-10 bg-white rounded-full shadow-lg border-2 border-slate-100 flex items-center justify-center hover:bg-slate-50 transition-colors group disabled:opacity-75 disabled:cursor-not-allowed">
                {uploadingPicture ? (
                  <div className="w-5 h-5 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
                ) : (
                  <Camera className="w-5 h-5 text-slate-600 group-hover:text-indigo-600" />
                )}
              </motion.button>
            </div>
            {/* Hidden file input */}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
              disabled={uploadingPicture}
            />
            {profilePictureUrl && (
              <motion.button
                whileHover={{ scale: deletingPicture ? 1 : 1.05 }}
                whileTap={{ scale: deletingPicture ? 1 : 0.95 }}
                onClick={handleDeletePicture}
                disabled={deletingPicture || uploadingPicture}
                className="ml-4 mt-auto mb-2 px-3 py-1.5 text-sm bg-red-50 text-red-600 border border-red-200 rounded-lg hover:bg-red-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5">
                {deletingPicture ? (
                  <div className="w-4 h-4 border-2 border-red-400 border-t-transparent rounded-full animate-spin" />
                ) : (
                  <Trash2 className="w-4 h-4" />
                )}
                Remove Photo
              </motion.button>
            )}
          </div>

          {/* Profile Information */}
          <div className="px-8 pb-8">
            <div className="flex justify-between items-start mb-6">
              <div>
                <h1 className="text-3xl font-bold text-slate-900 mb-1">
                  {name}
                </h1>
                <p className="text-slate-500 flex items-center gap-2">
                  <Mail className="w-4 h-4" />
                  {email}
                </p>
              </div>
              {!isEditing && (
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => setIsEditing(true)}
                  className="px-6 py-2.5 bg-gradient-to-r from-indigo-500 to-purple-500 text-white rounded-xl font-bold shadow-lg shadow-indigo-500/25 hover:from-indigo-600 hover:to-purple-600 transition-all">
                  Edit Profile
                </motion.button>
              )}
            </div>

            {/* Editable Fields */}
            <div className="space-y-6">
              {/* Name Field */}
              <div>
                <label className="text-sm font-semibold text-slate-700 mb-2 flex items-center gap-2">
                  <User className="w-4 h-4" />
                  Full Name
                </label>
                {isEditing ? (
                  <input
                    type="text"
                    value={tempName}
                    onChange={(e) => setTempName(e.target.value)}
                    disabled={isLoading}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all disabled:bg-slate-100 disabled:cursor-not-allowed"
                    placeholder="Enter your name"
                  />
                ) : (
                  <p className="text-lg text-slate-900 px-4 py-3 bg-slate-50 rounded-xl">
                    {name}
                  </p>
                )}
              </div>

              {/* Email Field (Read-only) */}
              <div>
                <label className="text-sm font-semibold text-slate-700 mb-2 flex items-center gap-2">
                  <Mail className="w-4 h-4" />
                  Email Address
                </label>
                <p className="text-lg text-slate-500 px-4 py-3 bg-slate-100 rounded-xl cursor-not-allowed">
                  {email}
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  Email cannot be changed for security reasons
                </p>
              </div>

              {/* Bio Field */}
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">
                  About / Bio
                </label>
                {isEditing ? (
                  <textarea
                    value={tempBio}
                    onChange={(e) => setTempBio(e.target.value)}
                    disabled={isLoading}
                    rows={4}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all resize-none disabled:bg-slate-100 disabled:cursor-not-allowed"
                    placeholder="Tell us about yourself..."
                  />
                ) : (
                  <p className="text-slate-700 px-4 py-3 bg-slate-50 rounded-xl whitespace-pre-wrap">
                    {bio}
                  </p>
                )}
              </div>

              {/* Phone Field */}
              <div>
                <label className="text-sm font-semibold text-slate-700 mb-2 flex items-center gap-2">
                  <Phone className="w-4 h-4" />
                  Phone Number
                </label>
                {isEditing ? (
                  <input
                    type="tel"
                    value={tempPhone}
                    onChange={(e) => setTempPhone(e.target.value)}
                    disabled={isLoading}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all disabled:bg-slate-100 disabled:cursor-not-allowed"
                    placeholder="Enter your phone number"
                  />
                ) : (
                  <p className="text-lg text-slate-900 px-4 py-3 bg-slate-50 rounded-xl">
                    {phone || "Not provided"}
                  </p>
                )}
              </div>

              {/* Action Buttons (shown when editing) */}
              {isEditing && (
                <div className="flex gap-3 pt-4">
                  <motion.button
                    whileHover={{ scale: isLoading ? 1 : 1.05 }}
                    whileTap={{ scale: isLoading ? 1 : 0.95 }}
                    onClick={handleSave}
                    disabled={isLoading}
                    className="flex-1 px-6 py-3 bg-gradient-to-r from-emerald-500 to-teal-500 text-white rounded-xl font-bold shadow-lg shadow-emerald-500/25 hover:from-emerald-600 hover:to-teal-600 transition-all flex items-center justify-center gap-2 disabled:opacity-75 disabled:cursor-not-allowed">
                    <Save className="w-5 h-5" />
                    {isLoading ? "Saving..." : "Save Changes"}
                  </motion.button>
                  <motion.button
                    whileHover={{ scale: isLoading ? 1 : 1.05 }}
                    whileTap={{ scale: isLoading ? 1 : 0.95 }}
                    onClick={handleCancel}
                    disabled={isLoading}
                    className="flex-1 px-6 py-3 bg-slate-200 text-slate-700 rounded-xl font-bold hover:bg-slate-300 transition-all flex items-center justify-center gap-2 disabled:opacity-75 disabled:cursor-not-allowed">
                    <X className="w-5 h-5" />
                    Cancel
                  </motion.button>
                </div>
              )}
            </div>

            {/* Security Section */}
            <div className="mt-8 pt-8 border-t border-slate-100">
              <h3 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
                <Shield className="w-5 h-5 text-slate-400" /> Security
              </h3>
              <button
                onClick={() => { setPwModal(true); setPwError(null); setPwForm({ current: "", newPw: "", confirm: "" }); }}
                className="w-full flex items-center justify-between p-4 border rounded-xl hover:bg-slate-50 transition-colors">
                <div className="flex items-center gap-3">
                  <RotateCcw className="w-5 h-5 text-slate-400" />
                  <span className="font-medium">Change Password</span>
                </div>
                <span className="text-slate-400">→</span>
              </button>
            </div>

            {/* Additional Info Section */}
            <div className="mt-8 pt-8 border-t border-slate-100">
              <h3 className="text-lg font-bold text-slate-800 mb-4">
                Account Information
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 bg-gradient-to-br from-purple-50 to-pink-50 rounded-xl border border-purple-100">
                  <p className="text-sm text-slate-600 mb-1">Member Since</p>
                  <p className="text-lg font-bold text-purple-600">
                    {createdAt
                      ? new Date(createdAt).toLocaleDateString("en-US", {
                          month: "long",
                          year: "numeric",
                        })
                      : "—"}
                  </p>
                </div>
                {rollNumber && (
                  <div className="p-4 bg-gradient-to-br from-amber-50 to-orange-50 rounded-xl border border-amber-100">
                    <p className="text-sm text-slate-600 mb-1">Roll Number</p>
                    <p className="text-lg font-bold text-amber-600">{rollNumber}</p>
                  </div>
                )}
                {className && (
                  <div className="p-4 bg-gradient-to-br from-teal-50 to-emerald-50 rounded-xl border border-teal-100">
                    <p className="text-sm text-slate-600 mb-1">Class</p>
                    <p className="text-lg font-bold text-teal-600">{className}</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Change Password Modal */}
      <AnimatePresence>
        {pwModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 p-6 space-y-5">
              <div className="flex justify-between items-center">
                <h2 className="text-xl font-bold text-slate-900">Change Password</h2>
                <button onClick={() => setPwModal(false)} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">Current Password</label>
                  <div className="relative">
                    <input type={showCurrent ? "text" : "password"} value={pwForm.current} onChange={(e) => setPwForm({ ...pwForm, current: e.target.value })} className="w-full px-4 py-2.5 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 pr-10" />
                    <button type="button" onClick={() => setShowCurrent(!showCurrent)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                      {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">New Password</label>
                  <div className="relative">
                    <input type={showNew ? "text" : "password"} value={pwForm.newPw} onChange={(e) => setPwForm({ ...pwForm, newPw: e.target.value })} placeholder="Min. 6 characters" className="w-full px-4 py-2.5 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 pr-10" />
                    <button type="button" onClick={() => setShowNew(!showNew)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                      {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">Confirm New Password</label>
                  <input type="password" value={pwForm.confirm} onChange={(e) => setPwForm({ ...pwForm, confirm: e.target.value })} className="w-full px-4 py-2.5 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500" />
                </div>
              </div>
              {pwError && (
                <div className="flex items-center gap-2 text-red-600 text-sm bg-red-50 p-3 rounded-xl">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{pwError}</span>
                </div>
              )}
              <button onClick={submitPasswordChange} disabled={pwSaving} className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white font-bold rounded-xl transition-colors flex items-center justify-center gap-2">
                {pwSaving ? (<><Loader2 className="w-4 h-4 animate-spin" /> Changing…</>) : (<><Shield className="w-4 h-4" /> Change Password</>)}
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
