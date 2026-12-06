"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";

const transportOptions = [
  { label: "Vessels", href: "/vessels" },
  { label: "Tank Trucks", href: "/tank-trucks" },
  { label: "Railways", href: "/railways" },
];

export default function Home() {
  const router = useRouter();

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
