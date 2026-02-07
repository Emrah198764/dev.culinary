"use client";

import { useEffect, useState, useRef, useMemo } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import ThemeToggle from "@/components/ThemeToggle";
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
  Search,
  Eye,
  Download as DownloadIcon,
  Trash2,
  RefreshCw,
  UtensilsCrossed,
  RotateCcw,
  KeyRound,
  Truck,
  CreditCard as CardIcon,
  HelpCircle,
} from "lucide-react";
import { AgGridReact } from "ag-grid-react";
import { AllCommunityModule, ModuleRegistry } from "ag-grid-community";
import { ColDef } from "ag-grid-community";
import { MOCK_TRANSACTIONS, type MockTransaction, type ServiceType, type TransactionStatus } from "@/lib/mock-transactions";
import { useLanguage } from "@/contexts/LanguageContext";
import { useTheme } from "@/contexts/ThemeContext";

import "ag-grid-community/styles/ag-grid.css";
import "ag-grid-community/styles/ag-theme-quartz.css";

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

const serviceIcons: Record<ServiceType, React.ElementType> = {
  Catering: UtensilsCrossed,
  Refund: RotateCcw,
  Consulting: KeyRound,
  Delivery: Truck,
  Subscription: CardIcon,
  Other: HelpCircle,
};

function ServiceCellRenderer({ value }: { value?: ServiceType }) {
  const Icon = value ? serviceIcons[value] ?? HelpCircle : HelpCircle;
  return (
    <div className="flex items-center gap-2 h-full">
      <Icon className="w-4 h-4 text-gray-500 dark:text-gray-400 flex-shrink-0" />
      <span>{value ?? "—"}</span>
    </div>
  );
}

function StatusBadge({ value }: { value?: TransactionStatus }) {
  if (!value) return <span>—</span>;
  const classes: Record<TransactionStatus, string> = {
    Completed: "bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300",
    Pending: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300",
    Failed: "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300",
  };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${classes[value]}`}>
      {value}
    </span>
  );
}

function ActionsCellRenderer() {
  return (
    <div className="flex items-center gap-1 h-full">
      <button type="button" className="p-1.5 rounded hover:bg-gray-100 dark:hover:bg-gray-700" title="View" aria-label="View">
        <Eye className="w-4 h-4 text-gray-600 dark:text-gray-400" />
      </button>
      <button type="button" className="p-1.5 rounded hover:bg-gray-100 dark:hover:bg-gray-700" title="Download" aria-label="Download">
        <DownloadIcon className="w-4 h-4 text-gray-600 dark:text-gray-400" />
      </button>
      <button type="button" className="p-1.5 rounded hover:bg-gray-100 dark:hover:bg-gray-700" title="Delete" aria-label="Delete">
        <Trash2 className="w-4 h-4 text-red-500" />
      </button>
      <button type="button" className="p-1.5 rounded hover:bg-gray-100 dark:hover:bg-gray-700" title="Retry" aria-label="Retry">
        <RefreshCw className="w-4 h-4 text-gray-600 dark:text-gray-400" />
      </button>
    </div>
  );
}

export default function TransactionsPage() {
  const router = useRouter();
  const { t } = useLanguage();
  const { theme } = useTheme();
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
  const profileDropdownRef = useRef<HTMLDivElement>(null);
  const [dateRange, setDateRange] = useState("last30");
  const [statusFilter, setStatusFilter] = useState("all");
  const [serviceFilter, setServiceFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [rowData] = useState<MockTransaction[]>(MOCK_TRANSACTIONS);

  const filteredData = useMemo(() => {
    let data = [...rowData];
    if (dateRange === "last7") {
      const cutoff = new Date();
      cutoff.setDate(cutoff.getDate() - 7);
      data = data.filter((r) => new Date(r.dateTime) >= cutoff);
    } else if (dateRange === "last90") {
      const cutoff = new Date();
      cutoff.setDate(cutoff.getDate() - 90);
      data = data.filter((r) => new Date(r.dateTime) >= cutoff);
    }
    if (statusFilter !== "all") {
      data = data.filter((r) => r.status === statusFilter);
    }
    if (serviceFilter !== "all") {
      data = data.filter((r) => r.service === serviceFilter);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      data = data.filter(
        (r) =>
          r.transactionId.toLowerCase().includes(q) ||
          r.description.toLowerCase().includes(q) ||
          r.amount.toLowerCase().includes(q)
      );
    }
    return data;
  }, [rowData, dateRange, statusFilter, serviceFilter, searchQuery]);

  const columnDefs = useMemo<ColDef<MockTransaction>[]>(
    () => [
      { field: "transactionId", headerName: "Transaction ID", flex: 1, minWidth: 130 },
      { field: "dateTime", headerName: "Date & Time", flex: 1, minWidth: 150 },
      {
        field: "service",
        headerName: "Service",
        flex: 1,
        minWidth: 120,
        cellRenderer: ServiceCellRenderer,
      },
      { field: "description", headerName: "Description", flex: 2, minWidth: 200 },
      { field: "amount", headerName: "Amount", flex: 1, minWidth: 100 },
      {
        field: "status",
        headerName: "Status",
        flex: 1,
        minWidth: 110,
        cellRenderer: StatusBadge,
      },
      {
        headerName: "Actions",
        flex: 1,
        minWidth: 140,
        cellRenderer: ActionsCellRenderer,
        sortable: false,
        filter: false,
      },
    ],
    []
  );

  const defaultColDef = useMemo(
    () => ({
      sortable: true,
      filter: true,
      resizable: true,
    }),
    []
  );

  useEffect(() => {
    ModuleRegistry.registerModules([AllCommunityModule]);
  }, []);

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

  if (!userEmail) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50 dark:bg-gray-900">
        <div className="text-gray-600 dark:text-gray-400">{t("common.loading")}</div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-gray-50 dark:bg-gray-900">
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
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors ${item.id === "transactions"
                      ? "bg-green-50 dark:bg-green-900/30 text-green-600 dark:text-green-400"
                      : "text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800"
                    }`}
                >
                  {item.id === "transactions" ? (
                    <CreditCard className="w-5 h-5" />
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
              <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">{t("transactionHistory.title")}</h1>
              <p className="text-sm text-gray-500 dark:text-gray-400">{t("transactionHistory.subtitle")}</p>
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
                  className="w-10 h-10 bg-green-100 dark:bg-green-900/40 rounded-full flex items-center justify-center"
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
                    <div className="border-t border-gray-100 dark:border-gray-700 mt-1 pt-1">
                      <button type="button" onClick={() => { setProfileDropdownOpen(false); handleLogout(); }} className="w-full text-left px-4 py-2 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20">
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
          <div className="mb-6">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-4">{t("transactionHistory.recentTransactions")}</h2>
            <div className="flex flex-wrap items-end gap-6 mb-4">
              <div className="flex flex-col gap-1">
                <label className="text-xs font-medium text-gray-500 dark:text-gray-400">{t("transactionHistory.dateRange")}</label>
                <select
                  value={dateRange}
                  onChange={(e) => setDateRange(e.target.value)}
                  className="rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 px-3 py-2 text-sm min-w-[140px]"
                >
                  <option value="last7">{t("transactionHistory.last7Days")}</option>
                  <option value="last30">{t("transactionHistory.last30Days")}</option>
                  <option value="last90">{t("transactionHistory.last90Days")}</option>
                </select>
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-xs font-medium text-gray-500 dark:text-gray-400">{t("transactionHistory.status")}</label>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 px-3 py-2 text-sm min-w-[140px]"
                >
                  <option value="all">{t("transactionHistory.allStatuses")}</option>
                  <option value="Completed">Completed</option>
                  <option value="Pending">Pending</option>
                  <option value="Failed">Failed</option>
                </select>
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-xs font-medium text-gray-500 dark:text-gray-400">{t("transactionHistory.service")}</label>
                <select
                  value={serviceFilter}
                  onChange={(e) => setServiceFilter(e.target.value)}
                  className="rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 px-3 py-2 text-sm min-w-[140px]"
                >
                  <option value="all">{t("transactionHistory.allServices")}</option>
                  <option value="Catering">Catering</option>
                  <option value="Refund">Refund</option>
                  <option value="Consulting">Consulting</option>
                  <option value="Delivery">Delivery</option>
                  <option value="Subscription">Subscription</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div className="flex flex-col gap-1 flex-1 min-w-[200px] max-w-sm">
                <label className="text-xs font-medium text-gray-500 dark:text-gray-400 sr-only">{t("transactionHistory.searchTransactions")}</label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                  <input
                    type="text"
                    placeholder={t("transactionHistory.searchTransactions")}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 pl-9 pr-3 py-2 text-sm"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className={theme === "dark" ? "ag-theme-quartz-dark transactions-grid w-full" : "ag-theme-quartz transactions-grid w-full"} style={{ height: 480 }}>
            <AgGridReact<MockTransaction>
              rowData={filteredData}
              columnDefs={columnDefs}
              defaultColDef={defaultColDef}
              rowHeight={46}
              pagination={true}
              paginationPageSize={10}
              paginationPageSizeSelector={[10, 25, 50]}
              domLayout="normal"
              suppressCellFocus={true}
            />
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
            <p className="text-sm text-gray-500 dark:text-gray-400">
              {t("transactionHistory.showing").replace("{count}", String(filteredData.length)).replace("{total}", String(MOCK_TRANSACTIONS.length))} {t("transactionHistory.transactions")}
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
