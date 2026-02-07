"use client";

import { useEffect, useState, useRef } from "react";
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
  Bell,
  Pencil,
  Shield,
} from "lucide-react";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import ThemeToggle from "@/components/ThemeToggle";
import { useLanguage } from "@/contexts/LanguageContext";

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
  { id: "businesses", icon: Building2, href: "/businesses" },
  { id: "brands", icon: Tag, href: "/dashboard/brands" },
  { id: "settings", icon: Settings, href: "/dashboard" },
];

const recentActivitiesData = [
  { type: "login" as const, iconBg: "bg-green-500" },
  { type: "profile" as const, iconBg: "bg-blue-500" },
  { type: "login" as const, iconBg: "bg-green-500" },
  { type: "profile" as const, iconBg: "bg-blue-500" },
];

function EditIconButton({ ariaLabel }: { ariaLabel: string }) {
  return (
    <button
      type="button"
      className="w-9 h-9 rounded-lg bg-orange-500 hover:bg-orange-600 flex items-center justify-center text-white transition-colors"
      aria-label={ariaLabel}
    >
      <Pencil className="w-4 h-4" />
    </button>
  );
}

function ToggleSwitch({
  checked,
  onToggle,
  ariaLabel,
}: {
  checked: boolean;
  onToggle: () => void;
  ariaLabel?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      onClick={onToggle}
      className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2 ${checked ? "bg-green-500" : "bg-gray-200 dark:bg-gray-600"
        }`}
    >
      <span
        className={`pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow ring-0 transition ${checked ? "translate-x-5" : "translate-x-0.5"
          }`}
      />
    </button>
  );
}

interface LeadData {
  lead_name?: string;
  email_id?: string;
  phone?: string;
  mobile_no?: string;
  company_name?: string;
  custom_vat_number?: string;
  custom_tax_id?: string;
  custom_account_holder?: string;
  custom_iban?: string;
  custom_bic?: string;
}

export default function AccountPage() {
  const router = useRouter();
  const { t, translations } = useLanguage();
  const am = translations?.accountManagement as Record<string, string> | undefined;
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [lead, setLead] = useState<LeadData | null>(null);
  const [leadLoading, setLeadLoading] = useState(true);
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
  const profileDropdownRef = useRef<HTMLDivElement>(null);
  const [twoFactor, setTwoFactor] = useState(true);
  const [emailNotif, setEmailNotif] = useState(true);
  const [loginAlerts, setLoginAlerts] = useState(false);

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
    if (!userEmail) return;
    let cancelled = false;
    setLeadLoading(true);
    fetch("/api/erp/get-lead", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: userEmail }),
    })
      .then((res) => res.json())
      .then((data) => {
        if (cancelled) return;
        if (data.success && data.lead) setLead(data.lead);
      })
      .catch(() => {
        if (!cancelled) setLead(null);
      })
      .finally(() => {
        if (!cancelled) setLeadLoading(false);
      });
    return () => { cancelled = true; };
  }, [userEmail]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (profileDropdownRef.current && !profileDropdownRef.current.contains(event.target as Node)) {
        setProfileDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleLogout = () => {
    if (typeof window !== "undefined") {
      sessionStorage.removeItem("user");
      sessionStorage.removeItem("userEmail");
      localStorage.removeItem("rememberMe");
      localStorage.removeItem("userEmail");
    }
    router.push("/");
  };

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
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors ${item.id === "account"
                      ? "bg-green-50 dark:bg-green-900/30 text-green-600 dark:text-green-400"
                      : "text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800"
                    }`}
                >
                  {item.id === "account" ? (
                    <User className="w-5 h-5" />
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
              <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">{t("accountManagement.title")}</h1>
              <p className="text-sm text-gray-500 dark:text-gray-400">{t("accountManagement.subtitle")}</p>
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
                    <Link href="/account" onClick={() => setProfileDropdownOpen(false)} className="block w-full px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700">
                      {t("sidebar.account")}
                    </Link>
                    <Link href="/dashboard" onClick={() => setProfileDropdownOpen(false)} className="block w-full px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700">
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
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Personnel Information */}
            <Card className="border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800">
              <CardContent className="p-6">
                <div className="flex items-start justify-between mb-4">
                  <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">{t("accountManagement.personnelInfo")}</h2>
                  <EditIconButton ariaLabel={t("accountManagement.edit")} />
                </div>
                <dl className="space-y-3">
                  <div>
                    <dt className="text-sm text-gray-500 dark:text-gray-400">{t("accountManagement.customerName")}</dt>
                    <dd className="font-medium text-gray-900 dark:text-gray-100">
                      {leadLoading ? "—" : (lead?.lead_name || lead?.company_name || userEmail || "—")}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-sm text-gray-500 dark:text-gray-400">{t("accountManagement.email")}</dt>
                    <dd className="font-medium text-gray-900 dark:text-gray-100">
                      {leadLoading ? "—" : (userEmail || lead?.email_id || "—")}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-sm text-gray-500 dark:text-gray-400">{t("accountManagement.telephone")}</dt>
                    <dd className="font-medium text-gray-900 dark:text-gray-100">
                      {leadLoading ? "—" : (lead?.phone || lead?.mobile_no || "—")}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-sm text-gray-500 dark:text-gray-400">{t("accountManagement.password")}</dt>
                    <dd className="font-medium text-gray-900 dark:text-gray-100">••••••••</dd>
                  </div>
                </dl>
              </CardContent>
            </Card>

            {/* Recent Activity */}
            <Card className="border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800">
              <CardContent className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">{t("accountManagement.recentActivity")}</h2>
                  <Link href="#" className="text-sm font-medium text-orange-500 hover:text-orange-600">{t("accountManagement.viewAllActivity")}</Link>
                </div>
                <ul className="space-y-4">
                  {recentActivitiesData.map((activity, i) => (
                    <li key={i} className="flex items-start gap-3">
                      <div className={`w-9 h-9 rounded-lg ${activity.iconBg} flex items-center justify-center flex-shrink-0 text-white`}>
                        {activity.type === "login" ? (
                          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M5 12h14" />
                            <path d="m12 5 7 7-7 7" />
                          </svg>
                        ) : (
                          <Pencil className="w-4 h-4" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-900 dark:text-gray-100">
                          {activity.type === "login" ? (am?.activityLogin ?? t("accountManagement.activityLogin")) : (am?.activityProfile ?? t("accountManagement.activityProfile"))}
                        </p>
                        <p className="text-xs text-gray-500 dark:text-gray-400">
                          {activity.type === "login" ? (am?.activityLoginSubtitle ?? t("accountManagement.activityLoginSubtitle")) : (am?.activityProfileSubtitle ?? t("accountManagement.activityProfileSubtitle"))}
                        </p>
                      </div>
                      <span className="text-xs text-gray-500 dark:text-gray-400 flex-shrink-0">
                        {activity.type === "login" ? (am?.timeHoursAgo ?? t("accountManagement.timeHoursAgo")) : (am?.timeDaysAgo ?? t("accountManagement.timeDaysAgo"))}
                      </span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>

            {/* Company Information */}
            <Card className="border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800">
              <CardContent className="p-6">
                <div className="flex items-start justify-between mb-4">
                  <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">{t("accountManagement.companyInfo")}</h2>
                  <EditIconButton ariaLabel={t("accountManagement.edit")} />
                </div>
                <dl className="space-y-3">
                  <div>
                    <dt className="text-sm text-gray-500 dark:text-gray-400">{t("accountManagement.companyName")}</dt>
                    <dd className="font-medium text-gray-900 dark:text-gray-100">
                      {leadLoading ? "—" : (lead?.company_name || "—")}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-sm text-gray-500 dark:text-gray-400">{t("accountManagement.vatId")}</dt>
                    <dd className="font-medium text-gray-900 dark:text-gray-100">
                      {leadLoading ? "—" : (lead?.custom_vat_number || "—")}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-sm text-gray-500 dark:text-gray-400">{t("accountManagement.taxId")}</dt>
                    <dd className="font-medium text-gray-900 dark:text-gray-100">
                      {leadLoading ? "—" : (lead?.custom_tax_id || "—")}
                    </dd>
                  </div>
                </dl>
              </CardContent>
            </Card>

            {/* Security Settings */}
            <Card className="border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800">
              <CardContent className="p-6">
                <div className="flex items-start justify-between mb-4">
                  <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">{t("accountManagement.securitySettings")}</h2>
                  <div className="w-9 h-9 rounded-lg bg-orange-500 flex items-center justify-center">
                    <Shield className="w-4 h-4 text-white" />
                  </div>
                </div>
                <div className="space-y-4">
                  <div className="flex items-center justify-between py-3 border-b border-gray-100 dark:border-gray-700">
                    <div>
                      <p className="font-medium text-gray-900 dark:text-gray-100">{t("accountManagement.twoFactor")}</p>
                      <p className="text-sm text-gray-500 dark:text-gray-400">{t("accountManagement.twoFactorDesc")}</p>
                    </div>
                    <ToggleSwitch checked={twoFactor} onToggle={() => setTwoFactor(!twoFactor)} ariaLabel={t("accountManagement.twoFactor")} />
                  </div>
                  <div className="flex items-center justify-between py-3 border-b border-gray-100 dark:border-gray-700">
                    <div>
                      <p className="font-medium text-gray-900 dark:text-gray-100">{t("accountManagement.emailNotif")}</p>
                      <p className="text-sm text-gray-500 dark:text-gray-400">{t("accountManagement.emailNotifDesc")}</p>
                    </div>
                    <ToggleSwitch checked={emailNotif} onToggle={() => setEmailNotif(!emailNotif)} ariaLabel={t("accountManagement.emailNotif")} />
                  </div>
                  <div className="flex items-center justify-between py-3">
                    <div>
                      <p className="font-medium text-gray-900 dark:text-gray-100">{t("accountManagement.loginAlerts")}</p>
                      <p className="text-sm text-gray-500 dark:text-gray-400">{t("accountManagement.loginAlertsDesc")}</p>
                    </div>
                    <ToggleSwitch checked={loginAlerts} onToggle={() => setLoginAlerts(!loginAlerts)} ariaLabel={t("accountManagement.loginAlerts")} />
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Billing Information */}
            <Card className="border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 lg:col-span-2">
              <CardContent className="p-6">
                <div className="flex items-start justify-between mb-4">
                  <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">{t("accountManagement.billingInfo")}</h2>
                  <EditIconButton ariaLabel={t("accountManagement.edit")} />
                </div>
                <div className="rounded-lg bg-gray-100 dark:bg-gray-700/50 p-4 mb-4">
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded-lg bg-blue-100 dark:bg-blue-900/40 flex items-center justify-center flex-shrink-0">
                      <CreditCard className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-gray-900 dark:text-gray-100">
                        {leadLoading ? "—" : (lead?.custom_iban ? `**** ${lead.custom_iban.replace(/\s/g, "").slice(-4)}` : "—")}
                      </p>
                      <p className="text-sm text-gray-500 dark:text-gray-400">
                        {leadLoading ? "—" : lead?.custom_account_holder ? `${t("accountManagement.accountHolder")}: ${lead.custom_account_holder}` : "—"}
                      </p>
                    </div>
                    {(lead?.custom_iban || lead?.custom_account_holder) && !leadLoading && (
                      <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-400">
                        {t("accountManagement.primary")}
                      </span>
                    )}
                  </div>
                </div>
                <dl className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="flex justify-between sm:block gap-2">
                    <dt className="text-sm text-gray-500 dark:text-gray-400">{t("accountManagement.billingCycle")}</dt>
                    <dd className="font-medium text-gray-900 dark:text-gray-100">{t("accountManagement.monthly")}</dd>
                  </div>
                  <div className="flex justify-between sm:block gap-2">
                    <dt className="text-sm text-gray-500 dark:text-gray-400">{t("accountManagement.nextPayment")}</dt>
                    <dd className="font-medium text-gray-900 dark:text-gray-100">Jan 29, 2025</dd>
                  </div>
                  <div className="flex justify-between sm:block gap-2">
                    <dt className="text-sm text-gray-500 dark:text-gray-400">{t("accountManagement.autoPay")}</dt>
                    <dd className="font-medium text-green-600 dark:text-green-400">{t("accountManagement.enabled")}</dd>
                  </div>
                </dl>
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
    </div>
  );
}
