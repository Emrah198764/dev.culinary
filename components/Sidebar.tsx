"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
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
    Sparkles,
} from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";

const menuItems = [
    { id: "dashboard", icon: LayoutDashboard, href: "/dashboard" },
    { id: "orders", icon: ShoppingCart, href: "/dashboard" },
    { id: "downloads", icon: Download, href: "/dashboard" },
    { id: "offers", icon: Tag, href: "/dashboard" },
    { id: "shopping", icon: ClipboardList, href: "/shop" },
    { id: "services", icon: Briefcase, href: "/services" },
    { id: "transactions", icon: CreditCard, href: "/transactions" },
    { id: "contracts", icon: FileText, href: "/contracts" },
    { id: "account", icon: User, href: "/account" },
    { id: "businesses", icon: Building2, href: "/businesses" },
    { id: "brands", icon: Tag, href: "/dashboard/brands" },
    { id: "settings", icon: Settings, href: "/dashboard" },
];

interface SidebarProps {
    onLogout: () => void;
    activeItem?: string;
}

export default function Sidebar({ onLogout, activeItem }: SidebarProps) {
    const { t } = useLanguage();
    const pathname = usePathname();

    // Determine active item from pathname if not provided
    const currentActiveItem = activeItem || (() => {
        if (pathname === "/dashboard") return "dashboard";
        if (pathname === "/services") return "services";
        if (pathname === "/transactions") return "transactions";
        if (pathname === "/contracts") return "contracts";
        if (pathname === "/account") return "account";
        if (pathname === "/businesses") return "businesses";
        if (pathname === "/dashboard/brands") return "brands";
        if (pathname.startsWith("/shop")) return "shopping";
        return "dashboard";
    })();

    return (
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
                    {menuItems.map((item) => {
                        const isActive = item.id === currentActiveItem;
                        return (
                            <li key={item.id}>
                                <Link
                                    href={item.href}
                                    className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors ${isActive
                                        ? "bg-green-50 dark:bg-green-900/30 text-green-600 dark:text-green-400"
                                        : "text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800"
                                        }`}
                                >
                                    {item.id === "services" && isActive ? (
                                        <Sparkles className="w-5 h-5" />
                                    ) : (
                                        <item.icon className="w-5 h-5" />
                                    )}
                                    {t(`sidebar.${item.id}`)}
                                </Link>
                            </li>
                        );
                    })}
                </ul>
            </nav>
            <div className="p-4 border-t border-gray-100 dark:border-gray-800">
                <button
                    type="button"
                    onClick={onLogout}
                    className="w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                >
                    <LogOut className="w-5 h-5" />
                    {t("sidebar.logout")}
                </button>
            </div>
        </aside>
    );
}
