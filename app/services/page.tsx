"use client";

import { useEffect, useState, useRef, useMemo } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import {
  LayoutDashboard,
  ShoppingCart,
  Download,
  Tag,
  ClipboardList,
  Briefcase,
  CreditCard,
  FileText,
  User,
  Building2,
  Settings,
  LogOut,
  Moon,
  Bell,
  ChevronRight,
  Search,
  Sparkles,
  Package,
} from "lucide-react";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import ThemeToggle from "@/components/ThemeToggle";
import { useLanguage } from "@/contexts/LanguageContext";
import Image from "next/image";

const ITEMS_PER_PAGE = 8;

interface Service {
  id: string;
  name: string;
  description: string;
  image: string | null;
  isActive: boolean;
  contracts?: unknown[];
}

const menuItems = [
  { id: "dashboard", icon: LayoutDashboard, href: "/dashboard" },
  { id: "orders", icon: ShoppingCart, href: "/dashboard" },
  { id: "downloads", icon: Download, href: "/dashboard" },
  { id: "offers", icon: Tag, href: "/dashboard" },
  { id: "shopping", icon: ClipboardList, href: "/dashboard" },
  { id: "services", icon: Briefcase, href: "/services" },
  { id: "transactions", icon: CreditCard, href: "/transactions" },
  { id: "contracts", icon: FileText, href: "/dashboard" },
  { id: "account", icon: User, href: "/account" },
  { id: "businesses", icon: Building2, href: "/dashboard" },
  { id: "brands", icon: Tag, href: "/dashboard/brands" },
  { id: "settings", icon: Settings, href: "/dashboard" },
];

export default function ServicesPage() {
  const router = useRouter();
  const { t } = useLanguage();
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
  const profileDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const storedUser = sessionStorage.getItem("user");
      const storedEmail = sessionStorage.getItem("userEmail");
      if (!storedUser || !storedEmail) {
        router.push("/");
        return;
      }
      setUserEmail(storedEmail);
    }
  }, [router]);

  useEffect(() => {
    async function fetchServices() {
      try {
        const res = await fetch("/api/erp/get-services");
        const data = await res.json();
        if (data.success && Array.isArray(data.services)) {
          setServices(data.services);
        }
      } catch (e) {
        console.error("Error fetching services:", e);
      } finally {
        setLoading(false);
      }
    }
    fetchServices();
  }, []);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (profileDropdownRef.current && !profileDropdownRef.current.contains(event.target as Node)) {
        setProfileDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const filteredServices = useMemo(() => {
    if (!searchQuery.trim()) return services;
    const q = searchQuery.toLowerCase().trim();
    return services.filter(
      (s) =>
        s.name?.toLowerCase().includes(q) || s.description?.toLowerCase().includes(q)
    );
  }, [services, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredServices.length / ITEMS_PER_PAGE));
  const start = (currentPage - 1) * ITEMS_PER_PAGE;
  const paginatedServices = filteredServices.slice(start, start + ITEMS_PER_PAGE);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery]);

  const handleLogout = () => {
    if (typeof window !== "undefined") {
      sessionStorage.removeItem("user");
      sessionStorage.removeItem("userEmail");
      localStorage.removeItem("rememberMe");
      localStorage.removeItem("userEmail");
    }
    router.push("/");
  };

  const showingText = t("servicesPage.showing")
    .replace("{count}", String(paginatedServices.length))
    .replace("{total}", String(filteredServices.length));

  return (
    <div className="flex min-h-screen bg-gray-50 dark:bg-gray-900">
      {/* Sidebar */}
      <aside className="w-64 bg-white dark:bg-gray-900 border-r border-gray-200 dark:border-gray-700 flex flex-col">
        <div className="p-6 border-b border-gray-100 dark:border-gray-800">
          <Link href="/dashboard" className="flex items-center gap-2">
            <div className="w-8 h-8 bg-green-600 rounded-lg flex items-center justify-center">
              <span className="text-white font-bold text-sm">CC</span>
            </div>
            <span className="font-semibold text-gray-800 dark:text-gray-100">{t("sidebar.appName")}</span>
          </Link>
        </div>
        <nav className="flex-1 p-4">
          <ul className="space-y-1">
            {menuItems.map((item) => (
              <li key={item.id}>
                <Link
                  href={item.href}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors ${item.id === "services"
                      ? "bg-green-50 dark:bg-green-900/30 text-green-600 dark:text-green-400"
                      : item.id === "account"
                        ? "text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800"
                        : "text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800"
                    }`}
                >
                  {item.id === "services" ? (
                    <Sparkles className="w-5 h-5" />
                  ) : (
                    <item.icon className="w-5 h-5" />
                  )}
                  {t(`sidebar.${item.id}`)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="p-4 border-t border-gray-100 dark:border-gray-800">
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
          >
            <LogOut className="w-5 h-5" />
            {t("sidebar.logout")}
          </button>
        </div>
      </aside>

      <main className="flex-1 overflow-auto">
        <header className="bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-700 px-8 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">{t("servicesPage.title")}</h1>
              <p className="text-sm text-gray-500 dark:text-gray-400">{t("servicesPage.subtitle")}</p>
            </div>
            <div className="flex items-center gap-4">
              <ThemeToggle />
              <LanguageSwitcher />
              <button type="button" className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors relative" aria-label="Notifications">
                <Bell className="w-5 h-5 text-gray-600 dark:text-gray-300" />
                <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full" />
              </button>
              <div className="relative" ref={profileDropdownRef}>
                <button
                  type="button"
                  onClick={() => setProfileDropdownOpen(!profileDropdownOpen)}
                  className="w-10 h-10 bg-green-100 dark:bg-green-900/40 rounded-full flex items-center justify-center hover:ring-2 hover:ring-green-300 dark:hover:ring-green-600 transition-all"
                  aria-label="Profile"
                >
                  <User className="w-5 h-5 text-green-600 dark:text-green-400" />
                </button>
                {profileDropdownOpen && (
                  <div className="absolute top-full right-0 mt-2 bg-white dark:bg-gray-800 rounded-lg shadow-lg border border-gray-200 dark:border-gray-700 py-2 min-w-[180px] z-50">
                    <div className="px-4 py-2 border-b border-gray-100 dark:border-gray-700">
                      <p className="text-sm font-medium text-gray-900 dark:text-gray-100">{userEmail}</p>
                    </div>
                    <Link
                      href="/account"
                      onClick={() => setProfileDropdownOpen(false)}
                      className="block w-full px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700"
                    >
                      {t("sidebar.account")}
                    </Link>
                    <Link
                      href="/dashboard"
                      onClick={() => setProfileDropdownOpen(false)}
                      className="block w-full px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700"
                    >
                      {t("sidebar.settings")}
                    </Link>
                    <div className="border-t border-gray-100 dark:border-gray-700 mt-1 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setProfileDropdownOpen(false);
                          handleLogout();
                        }}
                        className="w-full text-left px-4 py-2 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20"
                      >
                        {t("sidebar.logout")}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        <div className="p-8">
          {/* Search */}
          <div className="mb-6">
            <div className="relative max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 dark:text-gray-500" />
              <input
                type="search"
                placeholder={t("servicesPage.searchPlaceholder")}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 border border-gray-200 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 placeholder-gray-500 dark:placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent"
              />
            </div>
          </div>

          {/* Service list */}
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">{t("servicesPage.title")}</h2>
            <span className="text-sm text-gray-500 dark:text-gray-400">{showingText}</span>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-16">
              <div className="text-gray-500 dark:text-gray-400">{t("servicesPage.loading")}</div>
            </div>
          ) : filteredServices.length === 0 ? (
            <div className="text-center py-16 text-gray-500 dark:text-gray-400">
              {t("servicesPage.noServices")} {searchQuery ? t("servicesPage.noServicesSearch") : t("servicesPage.noServicesEmpty")}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                {paginatedServices.map((service) => (
                  <Card
                    key={service.id}
                    className="border-gray-200 dark:border-gray-700 overflow-hidden group hover:shadow-lg transition-shadow bg-white dark:bg-gray-800"
                  >
                    <div className="h-40 bg-gray-100 dark:bg-gray-700 relative overflow-hidden">
                      {service.image ? (
                        <Image
                          src={service.image}
                          alt=""
                          fill
                          className="object-cover"
                          sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 25vw"
                          unoptimized
                        />
                      ) : (
                        <div className="absolute inset-0 bg-gradient-to-br from-gray-200 to-gray-300 dark:from-gray-600 dark:to-gray-700 flex items-center justify-center">
                          <Package className="w-14 h-14 text-gray-400 dark:text-gray-500" aria-hidden />
                        </div>
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent" />
                      <div className="absolute top-3 left-3 w-9 h-9 rounded-lg bg-white/90 dark:bg-gray-800/90 flex items-center justify-center shadow-sm">
                        <Package className="w-5 h-5 text-gray-600 dark:text-gray-300" aria-hidden />
                      </div>
                    </div>
                    <CardContent className="p-4">
                      <h3 className="font-semibold text-gray-900 dark:text-gray-100 mb-2 line-clamp-2">
                        {service.name}
                      </h3>
                      <p className="text-sm text-gray-500 dark:text-gray-400 mb-3 line-clamp-2 min-h-[2.5rem]">
                        {service.description || "—"}
                      </p>
                      <div className="flex items-center justify-end">
                        <button
                          type="button"
                          className="w-10 h-10 rounded-lg bg-blue-100 hover:bg-blue-200 dark:bg-blue-900/40 dark:hover:bg-blue-900/60 flex items-center justify-center shadow-sm transition-colors group/btn"
                          aria-label={t("servicesPage.view")}
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#2563eb" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5 group-hover/btn:translate-x-0.5 transition-transform dark:[stroke:#3b82f6]" aria-hidden>
                            <path d="M5 12h14" />
                            <path d="m12 5 7 7-7 7" />
                          </svg>
                        </button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="flex items-center justify-center gap-2 mt-8">
                  <button
                    type="button"
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    disabled={currentPage === 1}
                    className="p-2 rounded-lg border border-gray-200 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed text-gray-600 dark:text-gray-300"
                    aria-label="Previous page"
                  >
                    <ChevronRight className="w-5 h-5 rotate-180" />
                  </button>
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                    <button
                      key={page}
                      type="button"
                      onClick={() => setCurrentPage(page)}
                      className={`min-w-[2.5rem] py-2 px-3 rounded-lg text-sm font-medium transition-colors ${currentPage === page
                          ? "bg-orange-500 text-white"
                          : "border border-gray-200 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300"
                        }`}
                    >
                      {page}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    disabled={currentPage === totalPages}
                    className="p-2 rounded-lg border border-gray-200 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed text-gray-600 dark:text-gray-300"
                    aria-label="Next page"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </main>
    </div>
  );
}
