"use client";

import { usePathname } from "next/navigation";

import { DashboardNavBar } from "@/components/DashboardNavBar";
import { HomeNavBar } from "@/components/HomeNavBar";

function isDashboardChromePathname(pathname: string) {
  return (
    pathname === "/dashboard" ||
    pathname.startsWith("/dashboard/") ||
    pathname.startsWith("/icon/")
  );
}

export default function NavBar() {
  const pathname = usePathname();
  const isDashboardChrome = isDashboardChromePathname(pathname);

  if (isDashboardChrome) return <DashboardNavBar />;
  // The docs are a centred column, and their nav lines up with it.
  return <HomeNavBar inset={pathname === "/docs" || pathname.startsWith("/docs/")} />;
}