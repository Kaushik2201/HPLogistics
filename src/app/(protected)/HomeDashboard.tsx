"use client";

import { useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { LogOut, UserRound } from "lucide-react";

const transportOptions = [
  { label: "Vessels", href: "/vessels" },
  { label: "Tank Trucks", href: "/tank-trucks" },
  { label: "Railways", href: "/railways" },
];

export default function HomeDashboard({ username }: { username: string }) {
  const router = useRouter();
  const [profileOpen, setProfileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");

  async function handleLogout() {
    setLoggingOut(true);
    setLogoutError("");

    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });

      if (!response.ok) {
        throw new Error("Sign out failed.");
      }

      router.replace("/login");
      router.refresh();
    } catch {
      setLogoutError("Could not sign out. Please try again.");
      setLoggingOut(false);
    }
  }

  return (
    <main
      style={{
        position: "relative",
        isolation: "isolate",
        width: "100%",
        height: "100svh",
        minHeight: "480px",
        overflow: "hidden",
        background: "#183653",
      }}
    >
      <Image
        src="/Images/Banner.png"
        alt=""
        aria-hidden="true"
        fill
        priority
        sizes="100vw"
        style={{
          zIndex: 0,
          objectFit: "cover",
          filter: "blur(18px) brightness(.72)",
          transform: "scale(1.05)",
        }}
      />

      <Image
        src="/Images/Banner.png"
        alt="HPCL Logistics banner showing vessels, tank trucks, and railways"
        fill
        priority
        sizes="100vw"
        style={{ zIndex: 1, objectFit: "contain", objectPosition: "center" }}
      />

      <div className="absolute right-5 top-5 z-20">
        <button
          type="button"
          aria-label="User menu"
          aria-expanded={profileOpen}
          onClick={() => setProfileOpen((open) => !open)}
          className="grid size-11 place-items-center border border-white/50 bg-slate-950/75 text-white hover:bg-slate-800"
        >
          <UserRound size={21} aria-hidden="true" />
        </button>

        {profileOpen && (
          <div className="absolute right-0 mt-2 w-60 border border-slate-300 bg-white p-3 text-slate-900 shadow-xl">
            <p className="mb-3 break-all text-sm">
              <span className="font-semibold">User ID:</span> {username}
            </p>

            {logoutError && (
              <p role="alert" className="mb-2 text-sm text-red-700">
                {logoutError}
              </p>
            )}

            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="flex min-h-10 w-full items-center gap-2 px-2 text-left text-sm hover:bg-slate-100 disabled:opacity-60"
            >
              <LogOut size={17} aria-hidden="true" />
              {loggingOut ? "Signing out..." : "Sign out"}
            </button>
          </div>
        )}
      </div>

      <nav className="transport-nav" aria-label="Transport modes">
        {transportOptions.map((option) => (
          <button
            key={option.href}
            type="button"
            onClick={() => router.push(option.href)}
            className="transport-button"
          >
            {option.label}
          </button>
        ))}
      </nav>
    </main>
  );
}