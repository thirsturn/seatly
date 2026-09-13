"use client";

import { useState, useTransition } from "react";
import { updateUserRole, updateUserStatus } from "@/app/actions/admin-operations";
import { 
  Lock, 
  Unlock,
  Search 
} from "lucide-react";

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: string;
  status: string;
  createdAt: string | Date;
  _count: {
    reservations: number;
    restaurants: number;
  };
}

interface UserDirectoryListProps {
  initialUsers: AdminUser[];
}

export default function UserDirectoryList({ initialUsers }: UserDirectoryListProps) {
  const [users, setUsers] = useState<AdminUser[]>(initialUsers);
  const [searchQuery, setSearchQuery] = useState("");
  const [isPending, startTransition] = useTransition();

  const filteredUsers = users.filter(
    (u) =>
      u.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.email.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleRoleChange = (userId: string, newRole: string) => {
    startTransition(async () => {
      const res = await updateUserRole(userId, newRole);
      if (res.success) {
        setUsers((prev) =>
          prev.map((u) => (u.id === userId ? { ...u, role: newRole } : u))
        );
      }
    });
  };

  const handleStatusToggle = (userId: string, currentStatus: string) => {
    const nextStatus = currentStatus === "ACTIVE" ? "SUSPENDED" : "ACTIVE";
    startTransition(async () => {
      const res = await updateUserStatus(userId, nextStatus);
      if (res.success) {
        setUsers((prev) =>
          prev.map((u) => (u.id === userId ? { ...u, status: nextStatus } : u))
        );
      }
    });
  };

  return (
    <div className="space-y-6">
      {/* Search Input */}
      <div className="relative max-w-sm">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-500" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search by name or email..."
          className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-neutral-900 border border-neutral-800 text-white text-xs focus:outline-none focus:border-blue-500 placeholder-neutral-500"
        />
      </div>

      {/* Users Table */}
      <div className="rounded-3xl bg-neutral-950/80 border border-neutral-800/90 overflow-hidden shadow-xl">
        <div className="overflow-x-auto no-scrollbar">
          <table className="w-full text-left text-xs min-w-[540px]">
            <thead className="bg-neutral-900/60 border-b border-neutral-800 text-neutral-400 uppercase tracking-wider text-[10px] font-bold">
              <tr>
                <th className="px-5 py-3.5">User</th>
                <th className="px-5 py-3.5">Role</th>
                <th className="px-5 py-3.5">Activity</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-800/60">
              {filteredUsers.map((user) => {
                const isActive = user.status === "ACTIVE";

                return (
                  <tr key={user.id} className="hover:bg-neutral-900/30 transition-colors">
                    {/* Name & Email */}
                    <td className="px-5 py-4">
                      <div>
                        <span className="font-bold text-white block">{user.name}</span>
                        <span className="text-neutral-500 text-[11px]">{user.email}</span>
                      </div>
                    </td>

                    {/* Role Dropdown */}
                    <td className="px-5 py-4">
                      <select
                        value={user.role}
                        disabled={isPending}
                        onChange={(e) => handleRoleChange(user.id, e.target.value)}
                        className="px-2.5 py-1 rounded-lg bg-neutral-900 border border-neutral-700 text-white text-xs font-semibold focus:outline-none focus:border-blue-500"
                      >
                        <option value="GUEST">GUEST (Diner)</option>
                        <option value="HOST">HOST (Owner)</option>
                        <option value="ADMIN">ADMIN (Super)</option>
                      </select>
                    </td>

                    {/* Activity Counters */}
                    <td className="px-5 py-4 text-neutral-400">
                      <span>{user._count.reservations} bookings</span>
                      {user._count.restaurants > 0 && (
                        <span className="block text-[11px] text-neutral-500">
                          {user._count.restaurants} venues managed
                        </span>
                      )}
                    </td>

                    {/* Status Badge */}
                    <td className="px-5 py-4">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                          isActive
                            ? "bg-emerald-500/10 border border-emerald-500/30 text-emerald-400"
                            : "bg-rose-500/10 border border-rose-500/30 text-rose-400"
                        }`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${isActive ? "bg-emerald-400" : "bg-rose-400"}`} />
                        {user.status}
                      </span>
                    </td>

                    {/* Action Toggle */}
                    <td className="px-5 py-4 text-right">
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => handleStatusToggle(user.id, user.status)}
                        className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border text-[11px] font-bold transition-all ${
                          isActive
                            ? "bg-neutral-900 border-neutral-800 text-neutral-400 hover:text-rose-400"
                            : "bg-emerald-500/10 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/20"
                        }`}
                      >
                        {isActive ? (
                          <>
                            <Lock className="w-3 h-3" />
                            <span>Suspend</span>
                          </>
                        ) : (
                          <>
                            <Unlock className="w-3 h-3" />
                            <span>Activate</span>
                          </>
                        )}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}