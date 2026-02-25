import React, { useState } from "react";
import {
  Users,
  Settings,
  BellRing,
  Moon,
  RotateCcw,
  Shield,
  Save,
} from "lucide-react";

export function SettingsModule({
  showToast,
}: {
  showToast: (m: string) => void;
}) {
  const [notifications, setNotifications] = useState(true);
  const [darkMode, setDarkMode] = useState(false);
  const [profile, setProfile] = useState({
    name: "Admin User",
    email: "admin@chemmastery.com",
    phone: "+91 98765 43210",
  });

  const saveSettings = () => showToast("Settings saved successfully!");

  return (
    <div className="space-y-8 max-w-4xl mx-auto">
      <h2 className="text-2xl font-bold text-slate-800">Settings</h2>

      <div className="bg-white rounded-2xl border shadow-sm p-6">
        <h3 className="font-bold text-slate-800 mb-6 flex items-center gap-2">
          <Users className="w-5 h-5 text-slate-400" /> Profile
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium mb-2">Full Name</label>
            <input
              value={profile.name}
              onChange={(e) => setProfile({ ...profile, name: e.target.value })}
              className="w-full px-4 py-2 border rounded-lg"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-2">Email</label>
            <input
              value={profile.email}
              onChange={(e) =>
                setProfile({ ...profile, email: e.target.value })
              }
              className="w-full px-4 py-2 border rounded-lg"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-2">Phone</label>
            <input
              value={profile.phone}
              onChange={(e) =>
                setProfile({ ...profile, phone: e.target.value })
              }
              className="w-full px-4 py-2 border rounded-lg"
            />
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border shadow-sm p-6">
        <h3 className="font-bold text-slate-800 mb-6 flex items-center gap-2">
          <Settings className="w-5 h-5 text-slate-400" /> Preferences
        </h3>
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-indigo-50 rounded-lg">
                <BellRing className="w-5 h-5 text-indigo-600" />
              </div>
              <div>
                <p className="font-medium">Push Notifications</p>
                <p className="text-xs text-slate-500">Receive alerts</p>
              </div>
            </div>
            <button
              onClick={() => setNotifications(!notifications)}
              className={`w-12 h-6 rounded-full transition-colors ${notifications ? "bg-indigo-600" : "bg-slate-200"}`}>
              <div
                className={`w-5 h-5 bg-white rounded-full shadow transition-transform ${notifications ? "translate-x-6" : "translate-x-0.5"}`}
              />
            </button>
          </div>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-slate-100 rounded-lg">
                <Moon className="w-5 h-5 text-slate-600" />
              </div>
              <div>
                <p className="font-medium">Dark Mode</p>
                <p className="text-xs text-slate-500">Switch theme</p>
              </div>
            </div>
            <button
              onClick={() => setDarkMode(!darkMode)}
              className={`w-12 h-6 rounded-full transition-colors ${darkMode ? "bg-indigo-600" : "bg-slate-200"}`}>
              <div
                className={`w-5 h-5 bg-white rounded-full shadow transition-transform ${darkMode ? "translate-x-6" : "translate-x-0.5"}`}
              />
            </button>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border shadow-sm p-6">
        <h3 className="font-bold text-slate-800 mb-6 flex items-center gap-2">
          <Shield className="w-5 h-5 text-slate-400" /> Security
        </h3>
        <div className="space-y-4">
          <button className="w-full flex items-center justify-between p-4 border rounded-lg hover:bg-slate-50">
            <div className="flex items-center gap-3">
              <RotateCcw className="w-5 h-5 text-slate-400" />
              <span className="font-medium">Change Password</span>
            </div>
            <span className="text-slate-400">→</span>
          </button>
          <button className="w-full flex items-center justify-between p-4 border rounded-lg hover:bg-slate-50">
            <div className="flex items-center gap-3">
              <Shield className="w-5 h-5 text-slate-400" />
              <span className="font-medium">Two-Factor Auth</span>
            </div>
            <span className="text-xs bg-amber-100 text-amber-700 px-2 py-1 rounded-full font-bold">
              Not Enabled
            </span>
          </button>
        </div>
      </div>

      <div className="flex justify-end">
        <button
          onClick={saveSettings}
          className="flex items-center gap-2 px-6 py-3 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 shadow-lg shadow-indigo-500/30">
          <Save className="w-4 h-4" /> Save Changes
        </button>
      </div>
    </div>
  );
}
