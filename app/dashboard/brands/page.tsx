"use client";

import { useEffect, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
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
    ChevronRight,
    Plus,
    Edit,
    Trash2,
    MapPin,
    Clock,
    CheckCircle,
} from "lucide-react";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import ThemeToggle from "@/components/ThemeToggle";
import { useLanguage } from "@/contexts/LanguageContext";

interface BrandSelection {
    brandId: string;
    brandName?: string;
    platforms: string[];
}

interface BrandData {
    selections?: BrandSelection[];
    deliveryMethod?: string;
    businessRegions?: any;
    weeklySchedule?: any;
    holidayExceptions?: any[];
}

export default function BrandsPage() {
    const router = useRouter();
    const { t } = useLanguage();
    const [user, setUser] = useState<any | null>(null);
    const [userEmail, setUserEmail] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const [brands, setBrands] = useState<BrandData | BrandSelection[]>([]);
    const [brandsSummary, setBrandsSummary] = useState<string>("");
    const [brandAgreementSigned, setBrandAgreementSigned] = useState<boolean>(false);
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

            try {
                setUser(JSON.parse(storedUser));
                setUserEmail(storedEmail);
                fetchBrandData(storedEmail);
            } catch (error) {
                console.error("Error parsing user data:", error);
                router.push("/");
            }
        }
    }, [router]);

    const fetchBrandData = async (email: string) => {
        try {
            const res = await fetch("/api/erp/get-lead", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email }),
            });

            const data = await res.json();

            if (data.success && data.lead) {
                setBrands(data.lead.selectedBrands || []);
                setBrandsSummary(data.lead.brandsSummary || "");
                setBrandAgreementSigned(data.lead.brandAgreementSigned || false);
            }
        } catch (error) {
            console.error("Error fetching brand data:", error);
        } finally {
            setLoading(false);
        }
    };

    // Close profile dropdown when clicking outside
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

    const handleAddBrand = () => {
        router.push("/brand-register/brand-selection");
    };

    if (loading) {
        return (
            <div className="flex min-h-screen items-center justify-center bg-gray-50 dark:bg-gray-900">
                <div className="text-gray-600 dark:text-gray-400">{t("common.loading")}</div>
            </div>
        );
    }

    const menuItems = [
        { id: "dashboard", icon: LayoutDashboard, href: "/dashboard" },
        { id: "orders", icon: ShoppingCart },
        { id: "downloads", icon: Download },
        { id: "offers", icon: Tag },
        { id: "shopping", icon: ClipboardList },
        { id: "services", icon: Briefcase, href: "/services" },
        { id: "transactions", icon: CreditCard, href: "/transactions" },
        { id: "contracts", icon: FileText },
        { id: "account", icon: User, href: "/account" },
        { id: "businesses", icon: Building2, href: "/businesses" },
        { id: "brands", icon: Tag, href: "/dashboard/brands", active: true },
        { id: "settings", icon: Settings },
    ];

    // Get brand selections from data
    const brandSelections: BrandSelection[] = Array.isArray(brands)
        ? brands
        : (brands as BrandData)?.selections || [];

    const deliveryMethod = !Array.isArray(brands) ? (brands as BrandData)?.deliveryMethod : null;
    const businessRegions = !Array.isArray(brands) ? (brands as BrandData)?.businessRegions : null;
    const weeklySchedule = !Array.isArray(brands) ? (brands as BrandData)?.weeklySchedule : null;

    const platformLabels: Record<string, string> = {
        "lieferando": "Lieferando",
        "uber-eats": "Uber Eats",
        "wolt": "Wolt",
        "shop-in-shop": "Shop-in-shop"
    };

    return (
        <div className="flex min-h-screen bg-gray-50 dark:bg-gray-900">
            {/* Sidebar */}
            <aside className="w-64 bg-white dark:bg-gray-900 border-r border-gray-200 dark:border-gray-700 flex flex-col">
                {/* Logo */}
                <div className="p-6 border-b border-gray-100 dark:border-gray-800">
                    <div className="flex items-center gap-2">
                        <div className="w-8 h-8 bg-green-600 rounded-lg flex items-center justify-center">
                            <span className="text-white font-bold text-sm">CC</span>
                        </div>
                        <span className="font-semibold text-gray-800 dark:text-gray-100">{t("sidebar.appName")}</span>
                    </div>
                </div>

                {/* Menu */}
                <nav className="flex-1 p-4">
                    <ul className="space-y-1">
                        {menuItems.map((item) => (
                            <li key={item.id}>
                                {item.href ? (
                                    <Link
                                        href={item.href}
                                        className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors ${item.active
                                            ? "bg-green-50 dark:bg-green-900/30 text-green-600 dark:text-green-400"
                                            : "text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800"
                                            }`}
                                    >
                                        <item.icon className="w-5 h-5" />
                                        {t(`sidebar.${item.id}`)}
                                    </Link>
                                ) : (
                                    <button
                                        className="w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
                                    >
                                        <item.icon className="w-5 h-5" />
                                        {t(`sidebar.${item.id}`)}
                                    </button>
                                )}
                            </li>
                        ))}
                    </ul>
                </nav>

                {/* Logout */}
                <div className="p-4 border-t border-gray-100 dark:border-gray-800">
                    <button
                        onClick={handleLogout}
                        className="w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                    >
                        <LogOut className="w-5 h-5" />
                        {t("sidebar.logout")}
                    </button>
                </div>
            </aside>

            {/* Main Content */}
            <main className="flex-1 overflow-auto">
                {/* Header */}
                <header className="bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-700 px-8 py-4">
                    <div className="flex items-center justify-between">
                        <div>
                            <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">{t("brandsPage.title")}</h1>
                            <p className="text-sm text-gray-500 dark:text-gray-400">{t("brandsPage.subtitle")}</p>
                        </div>
                        <div className="flex items-center gap-4">
                            <ThemeToggle />
                            <LanguageSwitcher />
                            <button type="button" className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors relative" aria-label="Notifications">
                                <Bell className="w-5 h-5 text-gray-600 dark:text-gray-300" />
                                <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full" />
                            </button>

                            {/* Profile Dropdown */}
                            <div className="relative" ref={profileDropdownRef}>
                                <button
                                    type="button"
                                    onClick={() => setProfileDropdownOpen(!profileDropdownOpen)}
                                    className="w-10 h-10 bg-green-100 dark:bg-green-900/40 rounded-full flex items-center justify-center hover:ring-2 hover:ring-green-300 dark:hover:ring-green-600 transition-all"
                                >
                                    <User className="w-5 h-5 text-green-600 dark:text-green-400" />
                                </button>

                                {profileDropdownOpen && (
                                    <div className="absolute top-full right-0 mt-2 bg-white dark:bg-gray-800 rounded-lg shadow-lg border border-gray-200 dark:border-gray-700 py-2 min-w-[180px] z-50">
                                        <div className="px-4 py-2 border-b border-gray-100 dark:border-gray-700">
                                            <p className="text-sm font-medium text-gray-900 dark:text-gray-100">{userEmail}</p>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setProfileDropdownOpen(false);
                                                handleLogout();
                                            }}
                                            className="w-full flex items-center gap-3 px-4 py-2 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors text-left"
                                        >
                                            <LogOut className="w-4 h-4" />
                                            <span>{t("sidebar.logout")}</span>
                                        </button>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </header>

                {/* Content */}
                <div className="p-8">
                    {/* Summary Card */}
                    <Card className="border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 mb-6">
                        <CardContent className="p-6">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-4">
                                    <div className="p-3 rounded-xl bg-orange-50 dark:bg-orange-900/30">
                                        <Tag className="w-6 h-6 text-orange-600 dark:text-orange-400" />
                                    </div>
                                    <div>
                                        <h3 className="font-semibold text-gray-900 dark:text-gray-100">
                                            {brandSelections.length > 0 ? `${brandSelections.length} ${t("brandsPage.brandsSelected")}` : t("brandsPage.noBrandsSelected")}
                                        </h3>
                                        <p className="text-sm text-gray-500 dark:text-gray-400">
                                            {brandsSummary || t("brandsPage.selectBrandsToStart")}
                                        </p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-3">
                                    {brandAgreementSigned && (
                                        <span className="flex items-center gap-1 text-sm text-green-600 bg-green-50 px-3 py-1 rounded-full">
                                            <CheckCircle className="w-4 h-4" />
                                            {t("brandsPage.agreementSigned")}
                                        </span>
                                    )}
                                    <Button
                                        onClick={handleAddBrand}
                                        className="bg-orange-500 hover:bg-orange-600 text-white"
                                    >
                                        <Plus className="w-4 h-4 mr-2" />
                                        {t("brandsPage.addBrand")}
                                    </Button>
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    {/* Brands Grid */}
                    {brandSelections.length > 0 ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                            {brandSelections.map((brand, index) => (
                                <Card key={brand.brandId || index} className="border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800">
                                    <CardContent className="p-6">
                                        <div className="flex items-start justify-between mb-4">
                                            <div className="flex items-center gap-3">
                                                <div className="w-12 h-12 bg-gradient-to-br from-orange-100 to-orange-50 rounded-lg flex items-center justify-center">
                                                    <span className="text-2xl">🍔</span>
                                                </div>
                                                <div>
                                                    <h4 className="font-semibold text-gray-900 dark:text-gray-100">
                                                        {brand.brandName || brand.brandId.split("-").map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ")}
                                                    </h4>
                                                    <p className="text-xs text-gray-500 dark:text-gray-400">
                                                        {brand.platforms.length} platform(s)
                                                    </p>
                                                </div>
                                            </div>
                                            <button className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors">
                                                <Edit className="w-4 h-4 text-gray-500" />
                                            </button>
                                        </div>

                                        {/* Platforms */}
                                        <div className="mb-4">
                                            <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-2">{t("brandsPage.deliveryPlatforms")}</p>
                                            <div className="flex flex-wrap gap-2">
                                                {brand.platforms.map((platform) => (
                                                    <span
                                                        key={platform}
                                                        className="px-2 py-1 bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 text-xs rounded-full"
                                                    >
                                                        {platformLabels[platform] || platform}
                                                    </span>
                                                ))}
                                            </div>
                                        </div>

                                        {/* Quick Info */}
                                        {deliveryMethod && (
                                            <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
                                                <MapPin className="w-4 h-4" />
                                                <span>{deliveryMethod === "own-delivery" ? t("brandsPage.ownDelivery") : t("brandsPage.portalDelivery")}</span>
                                            </div>
                                        )}
                                    </CardContent>
                                </Card>
                            ))}
                        </div>
                    ) : (
                        <Card className="border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800">
                            <CardContent className="p-12 text-center">
                                <div className="w-16 h-16 bg-gray-100 dark:bg-gray-700 rounded-full flex items-center justify-center mx-auto mb-4">
                                    <Tag className="w-8 h-8 text-gray-400" />
                                </div>
                                <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-2">
                                    {t("brandsPage.noBrandsYet")}
                                </h3>
                                <p className="text-gray-500 dark:text-gray-400 mb-6">
                                    {t("brandsPage.noBrandsDescription")}
                                </p>
                                <Button
                                    onClick={handleAddBrand}
                                    className="bg-orange-500 hover:bg-orange-600 text-white"
                                >
                                    <Plus className="w-4 h-4 mr-2" />
                                    {t("brandsPage.addFirstBrand")}
                                </Button>
                            </CardContent>
                        </Card>
                    )}

                    {/* Delivery Settings Summary */}
                    {brandSelections.length > 0 && weeklySchedule && (
                        <Card className="border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 mt-6">
                            <CardContent className="p-6">
                                <h3 className="font-semibold text-gray-900 dark:text-gray-100 mb-4 flex items-center gap-2">
                                    <Clock className="w-5 h-5" />
                                    {t("brandsPage.deliverySchedule")}
                                </h3>
                                <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
                                    {Object.entries(weeklySchedule).map(([day, schedule]: [string, any]) => (
                                        <div
                                            key={day}
                                            className={`p-3 rounded-lg border text-center ${schedule.isOpen
                                                ? "border-green-200 bg-green-50 dark:border-green-800 dark:bg-green-900/20"
                                                : "border-gray-200 bg-gray-50 dark:border-gray-700 dark:bg-gray-800"
                                                }`}
                                        >
                                            <p className="text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">
                                                {day.slice(0, 3)}
                                            </p>
                                            {schedule.isOpen ? (
                                                <p className="text-xs text-green-600 dark:text-green-400">
                                                    {schedule.from} - {schedule.to}
                                                </p>
                                            ) : (
                                                <p className="text-xs text-gray-400">{t("brandsPage.closed")}</p>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            </CardContent>
                        </Card>
                    )}
                </div>
            </main>
        </div>
    );
}
