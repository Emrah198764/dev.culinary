"use client";

import { useEffect, useState, useRef } from "react";
import { useRouter, useParams } from "next/navigation";
import { useSession } from "next-auth/react";
import Link from "next/link";
import Sidebar from "@/components/Sidebar";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import ThemeToggle from "@/components/ThemeToggle";
import {
    ArrowLeft,
    User,
    Bell,
    AlertCircle,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { useLanguage } from "@/contexts/LanguageContext";

export default function CancelServicePage() {
    const router = useRouter();
    const params = useParams();
    const serviceId = params.id as string;
    const { t } = useLanguage();
    const { data: session, status } = useSession();

    const [userEmail, setUserEmail] = useState<string | null>(null);
    const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
    const profileDropdownRef = useRef<HTMLDivElement>(null);

    const [selectedReason, setSelectedReason] = useState<number | null>(null);
    const [additionalComments, setAdditionalComments] = useState("");
    const [confirmations, setConfirmations] = useState([false, false, false, false]);

    const serviceCode = `#SC-2025-${(serviceId || "001").slice(0, 3).toUpperCase()}`;

    const cancellationReasons = [
        { title: t("cancelService.reason1Title"), desc: t("cancelService.reason1Desc") },
        { title: t("cancelService.reason2Title"), desc: t("cancelService.reason2Desc") },
        { title: t("cancelService.reason3Title"), desc: t("cancelService.reason3Desc") },
    ];

    const cancellationWarnings = [
        t("cancelService.warning1"),
        t("cancelService.warning2"),
        t("cancelService.warning3"),
        t("cancelService.warning4"),
    ];

    const confirmationTexts = [
        t("cancelService.confirm1"),
        t("cancelService.confirm2"),
        t("cancelService.confirm3"),
        t("cancelService.confirm4"),
    ];

    const allConfirmed = confirmations.every(Boolean);

    /* auth check */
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

    /* click-away dropdown */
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

    const toggleConfirmation = (index: number) => {
        setConfirmations((prev) => {
            const next = [...prev];
            next[index] = !next[index];
            return next;
        });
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
            <Sidebar onLogout={handleLogout} />

            <main className="flex-1 overflow-auto">
                {/* ─── Header ─── */}
                <header className="bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-700 px-8 py-4">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-4">
                            <button
                                type="button"
                                onClick={() => router.push(`/services/${serviceId}`)}
                                className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
                                aria-label="Back"
                            >
                                <ArrowLeft className="w-5 h-5 text-gray-600 dark:text-gray-300" />
                            </button>
                            <div>
                                <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
                                    {t("cancelService.title")}
                                </h1>
                                <p className="text-sm text-gray-500 dark:text-gray-400">
                                    {t("serviceDetail.mock.name")} - {t("serviceDetail.serviceIdLabel")}: {serviceCode}
                                </p>
                            </div>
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

                {/* ─── Content ─── */}
                <div className="p-8 max-w-7xl mx-auto">
                    {/* Top Row: Service Summary + Cancellation Notice */}
                    <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 mb-6">
                        {/* Service Summary — 3 cols */}
                        <Card className="lg:col-span-3 border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800">
                            <CardContent className="p-6">
                                <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100 mb-5">
                                    {t("cancelService.serviceSummary")}
                                </h3>

                                <div className="grid grid-cols-2 gap-y-4 gap-x-8">
                                    <div>
                                        <p className="text-xs text-gray-500 dark:text-gray-400">{t("cancelService.serviceName")}</p>
                                        <p className="text-sm font-semibold text-gray-900 dark:text-gray-100">
                                            {t("serviceDetail.mock.name")}
                                        </p>
                                    </div>
                                    <div>
                                        <p className="text-xs text-gray-500 dark:text-gray-400">{t("cancelService.monthlyRate")}</p>
                                        <p className="text-sm font-semibold text-gray-900 dark:text-gray-100">1.200 €</p>
                                    </div>
                                    <div>
                                        <p className="text-xs text-gray-500 dark:text-gray-400">{t("serviceDetail.serviceIdLabel")}</p>
                                        <p className="text-sm font-semibold text-gray-900 dark:text-gray-100">{serviceCode}</p>
                                    </div>
                                    <div>
                                        <p className="text-xs text-gray-500 dark:text-gray-400">{t("cancelService.totalPaid")}</p>
                                        <p className="text-sm font-semibold text-gray-900 dark:text-gray-100">24.000 €</p>
                                    </div>
                                    <div>
                                        <p className="text-xs text-gray-500 dark:text-gray-400">{t("serviceDetail.startDate")}</p>
                                        <p className="text-sm font-semibold text-gray-900 dark:text-gray-100">
                                            {t("serviceDetail.mock.startDate")}
                                        </p>
                                    </div>
                                    <div>
                                        <p className="text-xs text-gray-500 dark:text-gray-400">{t("cancelService.contractDuration")}</p>
                                        <p className="text-sm font-semibold text-gray-900 dark:text-gray-100">
                                            {t("cancelService.durationValue")}
                                        </p>
                                    </div>
                                </div>

                                <div className="mt-4">
                                    <p className="text-xs text-gray-500 dark:text-gray-400">{t("cancelService.expirationDate")}</p>
                                    <p className="text-sm font-semibold text-gray-900 dark:text-gray-100">
                                        {t("serviceDetail.mock.expirationDate")}
                                    </p>
                                </div>
                            </CardContent>
                        </Card>

                        {/* Contract Cancellation Notice — 2 cols */}
                        <Card className="lg:col-span-2 border-2 border-dashed border-red-300 dark:border-red-700 bg-red-50 dark:bg-red-900/10">
                            <CardContent className="p-6">
                                <h3 className="text-lg font-bold text-red-700 dark:text-red-400 mb-3">
                                    {t("cancelService.cancellationNotice")}
                                </h3>
                                <p className="text-sm text-gray-700 dark:text-gray-300 mb-4">
                                    {t("cancelService.cancellationNoticeDesc")}
                                </p>
                                <ul className="space-y-2">
                                    {cancellationWarnings.map((warning, i) => (
                                        <li key={i} className="flex items-start gap-2">
                                            <AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0 mt-0.5" />
                                            <span className="text-sm text-gray-700 dark:text-gray-300">{warning}</span>
                                        </li>
                                    ))}
                                </ul>
                            </CardContent>
                        </Card>
                    </div>

                    {/* Middle Row: Reason + Financial Impact */}
                    <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 mb-6">
                        {/* Reason for Cancellation — 3 cols */}
                        <Card className="lg:col-span-3 border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800">
                            <CardContent className="p-6">
                                <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100 mb-1">
                                    {t("cancelService.reasonTitle")}
                                </h3>
                                <p className="text-sm text-gray-500 dark:text-gray-400 mb-5">
                                    {t("cancelService.reasonSubtitle")}
                                </p>

                                <div className="space-y-3 mb-6">
                                    {cancellationReasons.map((reason, i) => (
                                        <button
                                            key={i}
                                            type="button"
                                            onClick={() => setSelectedReason(i)}
                                            className={`w-full text-left p-4 rounded-xl border-2 transition-colors ${selectedReason === i
                                                ? "border-orange-400 bg-orange-50 dark:bg-orange-900/10 dark:border-orange-600"
                                                : "border-gray-200 dark:border-gray-600 hover:border-gray-300 dark:hover:border-gray-500"
                                                }`}
                                        >
                                            <div className="flex items-start gap-3">
                                                <div
                                                    className={`w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 mt-0.5 ${selectedReason === i
                                                        ? "border-orange-500"
                                                        : "border-gray-300 dark:border-gray-500"
                                                        }`}
                                                >
                                                    {selectedReason === i && (
                                                        <div className="w-2.5 h-2.5 rounded-full bg-orange-500" />
                                                    )}
                                                </div>
                                                <div>
                                                    <p className="text-sm font-semibold text-gray-900 dark:text-gray-100">
                                                        {reason.title}
                                                    </p>
                                                    <p className="text-xs text-gray-500 dark:text-gray-400">{reason.desc}</p>
                                                </div>
                                            </div>
                                        </button>
                                    ))}
                                </div>

                                {/* Additional Comments */}
                                <h4 className="text-sm font-semibold text-gray-900 dark:text-gray-100 mb-2">
                                    {t("cancelService.additionalComments")}
                                </h4>
                                <textarea
                                    value={additionalComments}
                                    onChange={(e) => setAdditionalComments(e.target.value)}
                                    placeholder={t("cancelService.commentsPlaceholder")}
                                    className="w-full h-32 px-4 py-3 border border-gray-200 dark:border-gray-600 rounded-xl bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-transparent resize-none text-sm"
                                />
                            </CardContent>
                        </Card>

                        {/* Financial Impact — 2 cols */}
                        <div className="lg:col-span-2 space-y-6">
                            <Card className="border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800">
                                <CardContent className="p-6">
                                    <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100 mb-5">
                                        {t("cancelService.financialImpact")}
                                    </h3>

                                    <div className="space-y-3">
                                        <div className="flex items-center justify-between">
                                            <span className="text-sm text-gray-600 dark:text-gray-400">
                                                {t("cancelService.remainingValue")}
                                            </span>
                                            <span className="text-sm font-semibold text-gray-900 dark:text-gray-100">
                                                4.000 €
                                            </span>
                                        </div>
                                        <div className="flex items-center justify-between">
                                            <span className="text-sm text-gray-600 dark:text-gray-400">
                                                {t("cancelService.earlyTerminationFee")}
                                            </span>
                                            <span className="text-sm font-semibold text-red-600 dark:text-red-400">
                                                800 €
                                            </span>
                                        </div>
                                        <div className="flex items-center justify-between">
                                            <span className="text-sm text-gray-600 dark:text-gray-400">
                                                {t("cancelService.unusedCredit")}
                                            </span>
                                            <span className="text-sm font-semibold text-green-600 dark:text-green-400">
                                                -220 €
                                            </span>
                                        </div>
                                        <div className="border-t border-gray-200 dark:border-gray-600 pt-3 mt-3">
                                            <div className="flex items-center justify-between">
                                                <span className="text-sm font-bold text-gray-900 dark:text-gray-100">
                                                    {t("cancelService.totalAmountDue")}
                                                </span>
                                                <span className="text-lg font-bold text-red-600 dark:text-red-400">
                                                    580 €
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>

                            {/* Fee Info Notice */}
                            <div className="rounded-xl border-2 border-dashed border-blue-300 dark:border-blue-700 bg-blue-50 dark:bg-blue-900/10 p-4">
                                <p className="text-sm text-blue-700 dark:text-blue-400">
                                    {t("cancelService.feeNotice")}
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* Confirmation Required */}
                    <Card className="border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 mb-6">
                        <CardContent className="p-6">
                            <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100 mb-5">
                                {t("cancelService.confirmationRequired")}
                            </h3>
                            <div className="space-y-4">
                                {confirmationTexts.map((text, i) => (
                                    <label key={i} className="flex items-start gap-3 cursor-pointer group">
                                        <div className="relative flex-shrink-0 mt-0.5">
                                            <input
                                                type="checkbox"
                                                checked={confirmations[i]}
                                                onChange={() => toggleConfirmation(i)}
                                                className="sr-only peer"
                                            />
                                            <div className="w-5 h-5 border-2 border-gray-300 dark:border-gray-500 rounded transition-colors peer-checked:border-red-500 peer-checked:bg-red-500 flex items-center justify-center">
                                                {confirmations[i] && (
                                                    <svg
                                                        className="w-3 h-3 text-white"
                                                        viewBox="0 0 12 12"
                                                        fill="none"
                                                    >
                                                        <path
                                                            d="M10 3L4.5 8.5L2 6"
                                                            stroke="currentColor"
                                                            strokeWidth="2"
                                                            strokeLinecap="round"
                                                            strokeLinejoin="round"
                                                        />
                                                    </svg>
                                                )}
                                            </div>
                                        </div>
                                        <span className="text-sm text-gray-700 dark:text-gray-300">{text}</span>
                                    </label>
                                ))}
                            </div>
                        </CardContent>
                    </Card>

                    {/* Cancel Button */}
                    <div className="flex justify-center">
                        <button
                            type="button"
                            disabled={!allConfirmed || selectedReason === null}
                            className={`px-16 py-4 rounded-xl font-bold text-base transition-colors ${allConfirmed && selectedReason !== null
                                ? "bg-red-600 hover:bg-red-700 text-white cursor-pointer"
                                : "bg-red-300 dark:bg-red-900/40 text-white/70 cursor-not-allowed"
                                }`}
                        >
                            {t("cancelService.cancelContract")}
                        </button>
                    </div>
                </div>
            </main>
        </div>
    );
}
