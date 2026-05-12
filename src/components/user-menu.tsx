import { LogOut } from "lucide-react";
import { signOutAction } from "@/app/actions/session";
import { initialsOf } from "@/lib/utils";
import type { SessionUser } from "@/lib/auth";

export function UserMenu({ user }: { user: SessionUser }) {
  return (
    <div className="flex items-center gap-3 rounded-lg px-2 py-2">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-slate-900 text-xs font-semibold text-white">
        {initialsOf(user.name, user.email)}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-slate-900">{user.name || "Account"}</p>
        <p className="truncate text-xs text-slate-500">{user.email}</p>
      </div>
      <form action={signOutAction}>
        <button
          type="submit"
          title="Sign out"
          className="grid h-8 w-8 place-items-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700"
        >
          <LogOut className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}
