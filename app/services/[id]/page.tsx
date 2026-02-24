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
    Calendar,
    AlertCircle,
    Clock,
    Coins,
    CheckCircle,
    RefreshCw,
    CircleDot,
    Package,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { useLanguage } from "@/contexts/LanguageContext";

/* ──────────────────────── Component ──────────────────────── */
export default function ServiceDetailPage() {
    const router = useRouter();
    const params = useParams();
    const serviceId = params.id as string;
    const { t } = useLanguage();
    const { data: session, status } = useSession();

    const [userEmail, setUserEmail] = useState<string | null>(null);
    const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
    const profileDropdownRef = useRef<HTMLDivElement>(null);

    /* Build mock data using translations */
    const serviceCode = `#SC-2025-${(serviceId || "001").slice(0, 3).toUpperCase()}`;

    const serviceFeatures = [
        t("serviceDetail.mock.feature1"),
        t("serviceDetail.mock.feature2"),
        t("serviceDetail.mock.feature3"),
        t("serviceDetail.mock.feature4"),
        t("serviceDetail.mock.feature5"),
        t("serviceDetail.mock.feature6"),
    ];

    const cancellationTerms = [
        t("serviceDetail.mock.cancellation1"),
        t("serviceDetail.mock.cancellation2"),
        t("serviceDetail.mock.cancellation3"),
        t("serviceDetail.mock.cancellation4"),
    ];

    const renewalOptions = [
        {
            label: t("serviceDetail.mock.renewal12Label"),
            price: "1.200€ /mo",
            desc: t("serviceDetail.mock.renewal12Desc"),
        },
        {
            label: t("serviceDetail.mock.renewal24Label"),
            price: "1.050€ /mo",
            desc: t("serviceDetail.mock.renewal24Desc"),
        },
        {
            label: t("serviceDetail.mock.premiumLabel"),
            price: "3.600€ /mo",
            desc: t("serviceDetail.mock.premiumDesc"),
        },
    ];

    const billingHistory = [
        { month: t("serviceDetail.mock.oct2025"), date: t("serviceDetail.mock.paidOct"), amount: "1.200€" },
        { month: t("serviceDetail.mock.sep2025"), date: t("serviceDetail.mock.paidSep"), amount: "1.200€" },
        { month: t("serviceDetail.mock.aug2025"), date: t("serviceDetail.mock.paidAug"), amount: "1.200€" },
        { month: t("serviceDetail.mock.jul2025"), date: t("serviceDetail.mock.paidJul"), amount: "1.200€" },
        { month: t("serviceDetail.mock.jun2025"), date: t("serviceDetail.mock.paidJun"), amount: "1.200€" },
    ];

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
                {/* ─── Header ─── */}
                <header className="bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-700 px-8 py-4">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-4">
                            <button
                                type="button"
                                onClick={() => router.push("/services")}
                                className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
                                aria-label="Back"
                            >
                                <ArrowLeft className="w-5 h-5 text-gray-600 dark:text-gray-300" />
                            </button>
                            <div>
                                <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
                                    {t("serviceDetail.title")}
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

                {/* ─── Content ─── */}
                <div className="p-8 max-w-7xl mx-auto">
                    {/* ─── Service Hero ─── */}
                    <Card className="border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 mb-6">
                        <CardContent className="p-6">
                            <div className="flex flex-col md:flex-row gap-6">
                                {/* Image */}
                                <div className="w-full md:w-56 h-40 md:h-auto rounded-xl overflow-hidden relative flex-shrink-0">
                                    <div className="absolute inset-0 bg-gradient-to-br from-green-200 via-emerald-300 to-teal-400 dark:from-green-900 dark:via-emerald-800 dark:to-teal-700 flex items-center justify-center">
                                        <Package className="w-16 h-16 text-white/60" />
                                    </div>
                                </div>

                                {/* Info */}
                                <div className="flex-1 flex flex-col justify-center">
                                    <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100 mb-1">
                                        {t("serviceDetail.mock.name")}
                                    </h2>
                                    <p className="text-sm text-gray-500 dark:text-gray-400 mb-3">
                                        {t("serviceDetail.mock.description")}
                                    </p>
                                    <p className="text-sm text-gray-500 dark:text-gray-400">
                                        {t("serviceDetail.serviceIdLabel")}: {serviceCode}
                                    </p>
                                    <p className="text-sm text-gray-500 dark:text-gray-400">
                                        {t("serviceDetail.created")}: {t("serviceDetail.mock.createdDate")}
                                    </p>
                                </div>

                                {/* Price */}
                                <div className="text-right flex-shrink-0">
                                    <p className="text-3xl font-bold text-gray-900 dark:text-gray-100">
                                        1.200 €
                                    </p>
                                    <p className="text-sm text-gray-500 dark:text-gray-400">
                                        {t("serviceDetail.perMonth")}
                                    </p>
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    {/* ─── Info Cards Row ─── */}
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                        {/* Start Date */}
                        <Card className="border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800">
                            <CardContent className="p-4 flex items-center gap-3">
                                <div className="w-9 h-9 rounded-lg bg-green-100 dark:bg-green-900/30 flex items-center justify-center flex-shrink-0">
                                    <Calendar className="w-5 h-5 text-green-600 dark:text-green-400" />
                                </div>
                                <div>
                                    <p className="text-xs font-semibold text-gray-500 dark:text-gray-400">
                                        {t("serviceDetail.startDate")}
                                    </p>
                                    <p className="font-bold text-gray-900 dark:text-gray-100 text-sm">
                                        {t("serviceDetail.mock.startDate")}
                                    </p>
                                </div>
                            </CardContent>
                        </Card>

                        {/* Expiration */}
                        <Card className="border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800">
                            <CardContent className="p-4 flex items-center gap-3">
                                <div className="w-9 h-9 rounded-lg bg-red-100 dark:bg-red-900/30 flex items-center justify-center flex-shrink-0">
                                    <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400" />
                                </div>
                                <div>
                                    <p className="text-xs font-semibold text-gray-500 dark:text-gray-400">
                                        {t("serviceDetail.expiration")}
                                    </p>
                                    <p className="font-bold text-gray-900 dark:text-gray-100 text-sm">
                                        {t("serviceDetail.mock.expirationDate")}
                                    </p>
                                    <p className="text-xs text-green-600 dark:text-green-400">
                                        85 {t("serviceDetail.daysRemaining")}
                                    </p>
                                </div>
                            </CardContent>
                        </Card>

                        {/* Duration */}
                        <Card className="border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800">
                            <CardContent className="p-4 flex items-center gap-3">
                                <div className="w-9 h-9 rounded-lg bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center flex-shrink-0">
                                    <Clock className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                                </div>
                                <div>
                                    <p className="text-xs font-semibold text-gray-500 dark:text-gray-400">
                                        {t("serviceDetail.duration")}
                                    </p>
                                    <p className="font-bold text-gray-900 dark:text-gray-100 text-sm">
                                        {t("serviceDetail.mock.durationValue")}
                                    </p>
                                    <p className="text-xs text-gray-500 dark:text-gray-400">
                                        {t("serviceDetail.autoRenewalEnabled")}
                                    </p>
                                </div>
                            </CardContent>
                        </Card>

                        {/* Total Value */}
                        <Card className="border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800">
                            <CardContent className="p-4 flex items-center gap-3">
                                <div className="w-9 h-9 rounded-lg bg-yellow-100 dark:bg-yellow-900/30 flex items-center justify-center flex-shrink-0">
                                    <Coins className="w-5 h-5 text-yellow-600 dark:text-yellow-400" />
                                </div>
                                <div>
                                    <p className="text-xs font-semibold text-gray-500 dark:text-gray-400">
                                        {t("serviceDetail.totalValue")}
                                    </p>
                                    <p className="font-bold text-gray-900 dark:text-gray-100 text-sm">
                                        26.000 €
                                    </p>
                                    <p className="text-xs text-gray-500 dark:text-gray-400">
                                        {t("serviceDetail.annualContractValue")}
                                    </p>
                                </div>
                            </CardContent>
                        </Card>
                    </div>

                    {/* ─── Two Column: Contract & Renewal ─── */}
                    <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 mb-6">
                        {/* Contract Term & Conditions — 3 cols */}
                        <Card className="lg:col-span-3 border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800">
                            <CardContent className="p-6">
                                <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100 mb-5">
                                    {t("serviceDetail.contractTerms")}
                                </h3>

                                {/* Service Details checkmarks */}
                                <h4 className="text-sm font-semibold text-gray-900 dark:text-gray-100 mb-3">
                                    {t("serviceDetail.serviceDetails")}
                                </h4>
                                <ul className="space-y-2 mb-6">
                                    {serviceFeatures.map((feature, i) => (
                                        <li key={i} className="flex items-start gap-2">
                                            <CheckCircle className="w-4 h-4 text-green-500 flex-shrink-0 mt-0.5" />
                                            <span className="text-sm text-gray-700 dark:text-gray-300">
                                                {feature}
                                            </span>
                                        </li>
                                    ))}
                                </ul>

                                {/* Payment Terms */}
                                <h4 className="text-sm font-semibold text-gray-900 dark:text-gray-100 mb-3">
                                    {t("serviceDetail.paymentTerms")}
                                </h4>
                                <div className="grid grid-cols-2 gap-4 bg-gray-50 dark:bg-gray-700/50 rounded-xl p-4 mb-6">
                                    <div>
                                        <p className="text-xs text-gray-500 dark:text-gray-400">
                                            {t("serviceDetail.billingCycle")}:
                                        </p>
                                        <p className="text-sm font-semibold text-gray-900 dark:text-gray-100">
                                            {t("serviceDetail.mock.billingCycleValue")}
                                        </p>
                                    </div>
                                    <div>
                                        <p className="text-xs text-gray-500 dark:text-gray-400">
                                            {t("serviceDetail.paymentDue")}:
                                        </p>
                                        <p className="text-sm font-semibold text-gray-900 dark:text-gray-100">
                                            {t("serviceDetail.mock.paymentDueValue")}
                                        </p>
                                    </div>
                                    <div>
                                        <p className="text-xs text-gray-500 dark:text-gray-400">
                                            {t("serviceDetail.lateFee")}:
                                        </p>
                                        <p className="text-sm font-semibold text-gray-900 dark:text-gray-100">
                                            {t("serviceDetail.mock.lateFeeValue")}
                                        </p>
                                    </div>
                                    <div>
                                        <p className="text-xs text-gray-500 dark:text-gray-400">
                                            {t("serviceDetail.discount")}:
                                        </p>
                                        <p className="text-sm font-semibold text-gray-900 dark:text-gray-100">
                                            {t("serviceDetail.mock.discountValue")}
                                        </p>
                                    </div>
                                </div>

                                {/* Service Details (cancellation) */}
                                <h4 className="text-sm font-semibold text-gray-900 dark:text-gray-100 mb-3">
                                    {t("serviceDetail.serviceDetails")}
                                </h4>
                                <ul className="space-y-2">
                                    {cancellationTerms.map((term, i) => (
                                        <li key={i} className="flex items-start gap-2">
                                            <CircleDot className="w-4 h-4 text-orange-500 flex-shrink-0 mt-0.5" />
                                            <span className="text-sm text-gray-700 dark:text-gray-300">
                                                {term}
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                            </CardContent>
                        </Card>

                        {/* Renewal Options — 2 cols */}
                        <Card className="lg:col-span-2 border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800">
                            <CardContent className="p-6 flex flex-col">
                                <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100 mb-5">
                                    {t("serviceDetail.renewalOptions")}
                                </h3>

                                {/* Auto-renewal status */}
                                <div className="rounded-xl border border-dashed border-green-400 dark:border-green-600 bg-green-50 dark:bg-green-900/20 p-4 mb-5">
                                    <div className="flex items-center gap-2 mb-1">
                                        <RefreshCw className="w-4 h-4 text-green-600 dark:text-green-400" />
                                        <span className="text-sm font-semibold text-green-700 dark:text-green-400">
                                            {t("serviceDetail.autoRenewalActive")}
                                        </span>
                                    </div>
                                    <p className="text-xs text-green-600 dark:text-green-500">
                                        {t("serviceDetail.autoRenewalDesc")}
                                    </p>
                                </div>

                                {/* Available Options */}
                                <p className="text-sm font-semibold text-gray-900 dark:text-gray-100 mb-3">
                                    {t("serviceDetail.availableOptions")}
                                </p>
                                <div className="space-y-3 flex-1">
                                    {renewalOptions.map((opt, i) => (
                                        <div
                                            key={i}
                                            className="flex items-center justify-between p-3 rounded-xl border border-gray-200 dark:border-gray-600 hover:border-orange-300 dark:hover:border-orange-600 transition-colors"
                                        >
                                            <div>
                                                <p className="text-sm font-semibold text-gray-900 dark:text-gray-100">
                                                    {opt.label}
                                                </p>
                                                <p className="text-xs text-gray-500 dark:text-gray-400">
                                                    {opt.desc}
                                                </p>
                                            </div>
                                            <span className="text-sm font-bold text-green-600 dark:text-green-400 whitespace-nowrap">
                                                {opt.price}
                                            </span>
                                        </div>
                                    ))}
                                </div>

                                {/* Buttons */}
                                <button
                                    type="button"
                                    className="w-full mt-5 py-3 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-semibold text-sm transition-colors"
                                >
                                    {t("serviceDetail.modifyAutoRenewal")}
                                </button>

                                <Link
                                    href={`/services/${serviceId}/cancel`}
                                    className="w-full mt-3 py-3 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-base transition-colors text-center block"
                                >
                                    {t("serviceDetail.cancelService")}
                                </Link>
                            </CardContent>
                        </Card>
                    </div>

                    {/* ─── Billing History ─── */}
                    <Card className="border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800">
                        <CardContent className="p-6">
                            <div className="flex items-center justify-between mb-5">
                                <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100">
                                    {t("serviceDetail.billingHistory")}
                                </h3>
                                <button
                                    type="button"
                                    className="text-sm font-medium text-orange-500 hover:text-orange-600"
                                >
                                    {t("serviceDetail.viewAll")}
                                </button>
                            </div>
                            <ul className="space-y-4">
                                {billingHistory.map((entry, i) => (
                                    <li key={i} className="flex items-center gap-4">
                                        <div className="w-9 h-9 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center flex-shrink-0">
                                            <CheckCircle className="w-5 h-5 text-green-600 dark:text-green-400" />
                                        </div>
                                        <div className="flex-1">
                                            <p className="text-sm font-semibold text-gray-900 dark:text-gray-100">
                                                {entry.month}
                                            </p>
                                            <p className="text-xs text-gray-500 dark:text-gray-400">
                                                {entry.date}
                                            </p>
                                        </div>
                                        <span className="text-sm font-bold text-gray-900 dark:text-gray-100">
                                            {entry.amount}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        </CardContent>
                    </Card>
                </div>
            </main>
        </div>
    );
}
