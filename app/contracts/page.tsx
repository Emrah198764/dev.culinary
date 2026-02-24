"use client";

import { useEffect, useState, useRef, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import Link from "next/link";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import ThemeToggle from "@/components/ThemeToggle";
import Sidebar from "@/components/Sidebar";
import { User, Bell } from "lucide-react";
import { MOCK_CONTRACTS, type MockContract } from "@/lib/mock-contracts";
import { useLanguage } from "@/contexts/LanguageContext";
import ContractsFilters from "./components/ContractsFilters";
import ContractsTable from "./components/ContractsTable";

export default function ContractsPage() {
    const router = useRouter();
    const { t } = useLanguage();
    const { data: session, status } = useSession();
    const [userEmail, setUserEmail] = useState<string | null>(null);
    const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
    const profileDropdownRef = useRef<HTMLDivElement>(null);
    const [dateRange, setDateRange] = useState("last30");
    const [contractTypeFilter, setContractTypeFilter] = useState("all");
    const [searchQuery, setSearchQuery] = useState("");
    const [rowData] = useState<MockContract[]>(MOCK_CONTRACTS);

    const filteredData = useMemo(() => {
        let data = [...rowData];
        if (dateRange === "last7") {
            const cutoff = new Date();
            cutoff.setDate(cutoff.getDate() - 7);
            data = data.filter(
                (r) => new Date(r.dateTime.replace("\n", " ")) >= cutoff
            );
        } else if (dateRange === "last90") {
            const cutoff = new Date();
            cutoff.setDate(cutoff.getDate() - 90);
            data = data.filter(
                (r) => new Date(r.dateTime.replace("\n", " ")) >= cutoff
            );
        }
        if (contractTypeFilter !== "all") {
            data = data.filter((r) => r.contractType === contractTypeFilter);
        }
        if (searchQuery.trim()) {
            const q = searchQuery.toLowerCase();
            data = data.filter(
                (r) =>
                    r.brand.toLowerCase().includes(q) ||
                    r.contractType.toLowerCase().includes(q)
            );
        }
        return data;
    }, [rowData, dateRange, contractTypeFilter, searchQuery]);

    useEffect(() => {
        if (status === "loading") return;

        if (typeof window !== "undefined") {
            const storedUser = sessionStorage.getItem("user");
            const storedEmail = sessionStorage.getItem("userEmail");

            // OAuth Check
            if ((!storedUser || !storedEmail) && session?.user) {
                setUserEmail(session.user.email || "");
                return;
            }

            if (!storedUser || !storedEmail) {
                router.push("/");
                return;
            }
            setUserEmail(storedEmail);
        }
    }, [router, status, session]);

    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (
                profileDropdownRef.current &&
                !profileDropdownRef.current.contains(event.target as Node)
            ) {
                setProfileDropdownOpen(false);
            }
        }
        document.addEventListener("mousedown", handleClickOutside);
        return () =>
            document.removeEventListener("mousedown", handleClickOutside);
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
                <div className="text-gray-600 dark:text-gray-400">
                    {t("common.loading")}
                </div>
            </div>
        );
    }

    return (
        <div className="flex min-h-screen bg-gray-50 dark:bg-gray-900">
            <Sidebar onLogout={handleLogout} />

            <main className="flex-1 overflow-auto">
                <header className="bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-700 px-8 py-4">
                    <div className="flex items-center justify-between">
                        <div>
                            <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
                                {t("contractsPage.title")}
                            </h1>
                            <p className="text-sm text-gray-500 dark:text-gray-400">
                                {t("contractsPage.subtitle")}
                            </p>
                        </div>
                        <div className="flex items-center gap-4">
                            <ThemeToggle />
                            <LanguageSwitcher />
                            <button
                                type="button"
                                className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors relative"
                                aria-label="Notifications"
                            >
                                <Bell className="w-5 h-5 text-gray-600 dark:text-gray-300" />
                                <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full" />
                            </button>
                            <div className="relative" ref={profileDropdownRef}>
                                <button
                                    type="button"
                                    onClick={() =>
                                        setProfileDropdownOpen(!profileDropdownOpen)
                                    }
                                    className="w-10 h-10 bg-green-100 dark:bg-green-900/40 rounded-full flex items-center justify-center"
                                    aria-label="Profile"
                                >
                                    <User className="w-5 h-5 text-green-600 dark:text-green-400" />
                                </button>
                                {profileDropdownOpen && (
                                    <div className="absolute top-full right-0 mt-2 bg-white dark:bg-gray-800 rounded-lg shadow-lg border border-gray-200 dark:border-gray-700 py-2 min-w-[180px] z-50">
                                        <div className="px-4 py-2 border-b border-gray-100 dark:border-gray-700">
                                            <p className="text-sm font-medium text-gray-900 dark:text-gray-100">
                                                {userEmail}
                                            </p>
                                        </div>
                                        <Link
                                            href="/account"
                                            onClick={() => setProfileDropdownOpen(false)}
                                            className="block w-full px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700"
                                        >
                                            {t("sidebar.account")}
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
                    <div className="mb-6">
                        <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-4">
                            {t("contractsPage.contractHistory")}
                        </h2>
                        <ContractsFilters
                            dateRange={dateRange}
                            onDateRangeChange={setDateRange}
                            contractTypeFilter={contractTypeFilter}
                            onContractTypeChange={setContractTypeFilter}
                            searchQuery={searchQuery}
                            onSearchChange={setSearchQuery}
                        />
                    </div>

                    <ContractsTable
                        rowData={filteredData}
                        totalCount={MOCK_CONTRACTS.length}
                    />
                </div>
            </main>
        </div>
    );
}
