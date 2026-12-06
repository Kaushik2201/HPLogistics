"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ChevronRight, Menu, X } from "lucide-react";

const navigationItems = [
  { label: "Add Charter Party Data", href: "/vessels/adhbhut/add-charter-party-data" },
  { label: "Noon Reports", href: "/vessels/adhbhut/noon-reports" },
  { label: "Vessel Month Plan", href: "/vessels/adhbhut/vessel-month-plan" },
  { label: "Monthly MIS Data", href: "/vessels/adhbhut/monthly-mis-data" },
  { label: "VMS and SAP Entry", href: "/vessels/adhbhut/vms-sap-entry" },
  { label: "Pending and Payments", href: "/vessels/adhbhut/pending-and-payments" },
  { label: "Vessel Tracking", href: "/vessels/adhbhut/vessel-tracking" },
];

export default function AdhbhutPage() {
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    if (!drawerOpen) return;

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setDrawerOpen(false);
    };

    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", closeOnEscape);

    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [drawerOpen]);

  return (
    <main className="adhbhut-page">
      <Image
        src="/Images/Adhbhut.jpg"
        alt=""
        aria-hidden="true"
        fill
        priority
        sizes="100vw"
        className="adhbhut-blurred-image"
      />
      <Image
        src="/Images/Adhbhut.jpg"
        alt="A vessel at sea"
        fill
        priority
        sizes="100vw"
        className="adhbhut-main-image"
      />

      <header className="adhbhut-header">
        <div className="adhbhut-header-top">
          <h1>HPCL Bitumen TC Vessel - MT Adhbhut</h1>
          <button
            type="button"
            className="drawer-toggle"
            aria-label="Open navigation"
            aria-expanded={drawerOpen}
            aria-controls="adhbhut-mobile-drawer"
            onClick={() => setDrawerOpen(true)}
          >
            <Menu size={24} />
          </button>
        </div>

        <nav className="adhbhut-desktop-nav" aria-label="Vessel sections">
          {navigationItems.map((item) => (
            <Link key={item.href} href={item.href}>
              {item.label}
            </Link>
          ))}
        </nav>
      </header>

      {drawerOpen && (
        <>
          <button
            type="button"
            className="drawer-backdrop"
            aria-label="Close navigation"
            onClick={() => setDrawerOpen(false)}
          />
          <aside
            id="adhbhut-mobile-drawer"
            className="adhbhut-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Vessel navigation"
          >
            <div className="drawer-title">
              <span>Vessel Menu</span>
              <button
                type="button"
                className="drawer-close"
                aria-label="Close navigation"
                onClick={() => setDrawerOpen(false)}
              >
                <X size={22} />
              </button>
            </div>

            <nav className="adhbhut-drawer-nav">
              {navigationItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setDrawerOpen(false)}
                >
                  <span>{item.label}</span>
                  <ChevronRight size={18} />
                </Link>
              ))}
            </nav>
          </aside>
        </>
      )}
    </main>
  );
}
