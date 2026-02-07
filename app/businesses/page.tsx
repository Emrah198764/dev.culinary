"use client";

import { useEffect, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import AddressAutocomplete from "@/components/AddressAutocomplete";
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
  Plus,
  Pencil,
  Trash2,
} from "lucide-react";
import PhoneInput, { Country } from "react-phone-number-input";
import "react-phone-number-input/style.css";
import countries from "i18n-iso-countries";
import en from "i18n-iso-countries/langs/en.json";
import tr from "i18n-iso-countries/langs/tr.json";
import de from "i18n-iso-countries/langs/de.json";
import { useLanguage } from "@/contexts/LanguageContext";

countries.registerLocale(en);
countries.registerLocale(tr);
countries.registerLocale(de);

const PHONE_MAX_LENGTH = 20;

const getCountryIsoCode = (countryName?: string): Country | undefined => {
  if (!countryName) return undefined;
  const code =
    countries.getAlpha2Code(countryName, "en") ||
    countries.getAlpha2Code(countryName, "tr") ||
    countries.getAlpha2Code(countryName, "de");
  return code as Country;
};

export interface BusinessItem {
  businessName: string;
  ownerDirector: string;
  ownerTelephone: string;
  ownerEmail: string;
  differentContact: boolean;
  contactPerson: string;
  contactTelephone: string;
  contactEmail: string;
  street: string;
  city: string;
  postalCode: string;
  federalState: string;
  country: string;
}

const emptyBusiness = (): BusinessItem => ({
  businessName: "",
  ownerDirector: "",
  ownerTelephone: "",
  ownerEmail: "",
  differentContact: false,
  contactPerson: "",
  contactTelephone: "",
  contactEmail: "",
  street: "",
  city: "",
  postalCode: "",
  federalState: "",
  country: "",
});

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

function BusinessFormBlock({
  index,
  business,
  updateBusiness,
  updateBusinessAddress,
  defaultCountryIso,
  t,
  onDelete,
  canDelete,
}: {
  index: number;
  business: BusinessItem;
  updateBusiness: (index: number, field: keyof BusinessItem, value: unknown) => void;
  updateBusinessAddress: (index: number, details: Partial<Pick<BusinessItem, "street" | "city" | "postalCode" | "federalState" | "country">>) => void;
  defaultCountryIso: Country;
  t: (key: string) => string;
  onDelete: () => void;
  canDelete: boolean;
}) {
  const currentCountryIso = getCountryIsoCode(business.country) || defaultCountryIso;

  return (
    <Card className="border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800">
      <CardContent className="p-6">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
            {t("register.company.businessInfoNumber").replace("{number}", String(index + 1))}
          </h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="w-9 h-9 rounded-lg bg-orange-500 hover:bg-orange-600 flex items-center justify-center text-white transition-colors"
              aria-label={t("accountManagement.edit")}
            >
              <Pencil className="w-4 h-4" />
            </button>
            {canDelete && (
              <button
                type="button"
                onClick={onDelete}
                className="w-9 h-9 rounded-lg bg-red-500 hover:bg-red-600 flex items-center justify-center text-white transition-colors"
                aria-label="Delete"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        <div className="space-y-4">
          <div>
            <Label className="text-sm font-semibold text-gray-700 dark:text-gray-300">{t("register.company.businessName")}</Label>
            <Input
              placeholder={t("register.company.enterBusinessName")}
              value={business.businessName}
              onChange={(e) => updateBusiness(index, "businessName", e.target.value)}
              className="mt-1"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label className="text-sm font-semibold text-gray-700 dark:text-gray-300">
                {t("register.company.ownerDirector")} <span className="text-red-500">*</span>
              </Label>
              <Input
                placeholder={t("register.company.enterOwnerName")}
                value={business.ownerDirector}
                onChange={(e) => updateBusiness(index, "ownerDirector", e.target.value)}
                className="mt-1"
              />
            </div>
            <div>
              <Label className="text-sm font-semibold text-gray-700 dark:text-gray-300">
                {t("register.company.phone")} <span className="text-red-500">*</span>
              </Label>
              <PhoneInput
                international
                defaultCountry={currentCountryIso}
                value={business.ownerTelephone}
                onChange={(value) => updateBusiness(index, "ownerTelephone", (value || "").slice(0, PHONE_MAX_LENGTH))}
                className="phone-input mt-1"
                numberInputProps={{ maxLength: PHONE_MAX_LENGTH }}
              />
            </div>
          </div>

          <div>
            <Label className="text-sm font-semibold text-gray-700 dark:text-gray-300">
              {t("register.company.email")} <span className="text-red-500">*</span>
            </Label>
            <Input
              type="email"
              placeholder={t("register.company.enterEmail")}
              value={business.ownerEmail}
              onChange={(e) => updateBusiness(index, "ownerEmail", e.target.value)}
              className="mt-1"
            />
          </div>

          <div className="flex items-start space-x-2">
            <Checkbox
              id={`differentContact-${index}`}
              checked={business.differentContact}
              onCheckedChange={(checked) => updateBusiness(index, "differentContact", checked === true)}
              className="mt-1"
            />
            <Label htmlFor={`differentContact-${index}`} className="text-sm text-gray-700 dark:text-gray-300 cursor-pointer">
              {t("register.company.differentContact")}
            </Label>
          </div>

          {business.differentContact && (
            <div className="space-y-4 pl-6 border-l-2 border-gray-200 dark:border-gray-600">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label className="text-sm font-semibold text-gray-700 dark:text-gray-300">
                    {t("register.company.contactPerson")} <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    placeholder={t("register.company.enterContactPerson")}
                    value={business.contactPerson}
                    onChange={(e) => updateBusiness(index, "contactPerson", e.target.value)}
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label className="text-sm font-semibold text-gray-700 dark:text-gray-300">
                    {t("register.company.phone")} <span className="text-red-500">*</span>
                  </Label>
                  <PhoneInput
                    international
                    defaultCountry={currentCountryIso}
                    value={business.contactTelephone}
                    onChange={(value) => updateBusiness(index, "contactTelephone", (value || "").slice(0, PHONE_MAX_LENGTH))}
                    className="phone-input mt-1"
                    numberInputProps={{ maxLength: PHONE_MAX_LENGTH }}
                  />
                </div>
              </div>
              <div>
                <Label className="text-sm font-semibold text-gray-700 dark:text-gray-300">
                  {t("register.company.email")} <span className="text-red-500">*</span>
                </Label>
                <Input
                  type="email"
                  placeholder={t("register.company.enterEmail")}
                  value={business.contactEmail}
                  onChange={(e) => updateBusiness(index, "contactEmail", e.target.value)}
                  className="mt-1"
                />
              </div>
            </div>
          )}

          <div className="border-t border-gray-200 dark:border-gray-600 pt-6 mt-6">
            <h3 className="text-base font-semibold text-gray-800 dark:text-gray-200 mb-4">
              {t("register.company.businessAddressInfo").replace("{number}", String(index + 1))}
            </h3>
            <div className="space-y-4">
              <div>
                <Label className="text-sm font-semibold text-gray-700 dark:text-gray-300">{t("register.company.street")}</Label>
                <AddressAutocomplete
                  value={business.street}
                  onChange={(address, details) => {
                    if (details) {
                      updateBusinessAddress(index, {
                        street: details.street || address,
                        city: details.city,
                        postalCode: details.postalCode,
                        country: details.country,
                        federalState: details.federalState,
                      });
                    } else {
                      updateBusiness(index, "street", address);
                    }
                  }}
                  placeholder={t("register.company.enterLocation")}
                  className="mt-1"
                />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label className="text-sm font-semibold text-gray-700 dark:text-gray-300">{t("register.company.city")}</Label>
                  <AddressAutocomplete
                    value={business.city}
                    onChange={(addr) => updateBusiness(index, "city", addr)}
                    placeholder={t("register.company.enterCity")}
                    className="mt-1"
                    fieldType="city"
                    countryRestriction={business.country}
                  />
                </div>
                <div>
                  <Label className="text-sm font-semibold text-gray-700 dark:text-gray-300">{t("register.company.postalCode")}</Label>
                  <AddressAutocomplete
                    value={business.postalCode}
                    onChange={(addr) => updateBusiness(index, "postalCode", addr)}
                    placeholder={t("register.company.enterPostalCode")}
                    className="mt-1"
                    fieldType="postalCode"
                    countryRestriction={business.country}
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label className="text-sm font-semibold text-gray-700 dark:text-gray-300">
                    {t("register.company.federalState")} <span className="text-red-500">*</span>
                  </Label>
                  <AddressAutocomplete
                    value={business.federalState}
                    onChange={(addr) => updateBusiness(index, "federalState", addr)}
                    placeholder={t("register.company.enterState")}
                    className="mt-1"
                    fieldType="state"
                    countryRestriction={business.country}
                  />
                </div>
                <div>
                  <Label className="text-sm font-semibold text-gray-700 dark:text-gray-300">
                    {t("register.company.country")} <span className="text-red-500">*</span>
                  </Label>
                  <AddressAutocomplete
                    value={business.country}
                    onChange={(addr) => {
                      updateBusiness(index, "country", addr);
                      updateBusiness(index, "federalState", "");
                    }}
                    placeholder={t("register.company.enterCountry")}
                    className="mt-1"
                    fieldType="country"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export default function BusinessesPage() {
  const router = useRouter();
  const { t } = useLanguage();
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [businesses, setBusinesses] = useState<BusinessItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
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
    if (!userEmail) return;
    let cancelled = false;
    setLoading(true);
    fetch("/api/erp/get-lead", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: userEmail }),
    })
      .then((res) => res.json())
      .then((data) => {
        if (cancelled) return;
        if (data.success && data.lead) {
          const lead = data.lead;
          if (lead.businesses && Array.isArray(lead.businesses) && lead.businesses.length > 0) {
            setBusinesses(
              lead.businesses.map((b: any) => ({
                businessName: b.businessName ?? "",
                ownerDirector: b.ownerDirector ?? "",
                ownerTelephone: b.ownerTelephone ?? "",
                ownerEmail: b.ownerEmail ?? "",
                differentContact: !!b.differentContact,
                contactPerson: b.contactPerson ?? "",
                contactTelephone: b.contactTelephone ?? "",
                contactEmail: b.contactEmail ?? "",
                street: b.street ?? "",
                city: b.city ?? "",
                postalCode: b.postalCode ?? "",
                federalState: b.federalState ?? "",
                country: b.country ?? "",
              }))
            );
          } else {
            setBusinesses([emptyBusiness()]);
          }
        } else {
          setBusinesses([emptyBusiness()]);
        }
      })
      .catch(() => {
        if (!cancelled) setBusinesses([emptyBusiness()]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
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

  const addBusiness = () => {
    setBusinesses((prev) => [...prev, emptyBusiness()]);
  };

  const removeBusiness = (index: number) => {
    if (businesses.length <= 1) return;
    setBusinesses((prev) => prev.filter((_, i) => i !== index));
  };

  const updateBusiness = (index: number, field: keyof BusinessItem, value: unknown) => {
    setBusinesses((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      return next;
    });
  };

  const updateBusinessAddress = (
    index: number,
    details: Partial<Pick<BusinessItem, "street" | "city" | "postalCode" | "federalState" | "country">>
  ) => {
    setBusinesses((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], ...details };
      return next;
    });
  };

  const handleSave = async () => {
    if (!userEmail) return;
    setSaving(true);
    try {
      const res = await fetch("/api/erp/update-lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: userEmail, businesses }),
      });
      const data = await res.json();
      if (res.ok && !data.error) {
        alert(t("businessManagement.saved"));
      } else {
        alert(data.error || t("businessManagement.errorSave"));
      }
    } catch {
      alert(t("businessManagement.errorSave"));
    } finally {
      setSaving(false);
    }
  };

  const defaultCountryIso: Country = "DE";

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
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors ${item.id === "businesses"
                      ? "bg-green-50 dark:bg-green-900/30 text-green-600 dark:text-green-400"
                      : "text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800"
                    }`}
                >
                  {item.id === "businesses" ? (
                    <Building2 className="w-5 h-5" />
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
              <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">{t("businessManagement.title")}</h1>
              <p className="text-sm text-gray-500 dark:text-gray-400">{t("businessManagement.subtitle")}</p>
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
          <div className="max-w-4xl w-full">
            {loading ? (
              <p className="text-gray-500 dark:text-gray-400">{t("common.loading")}</p>
            ) : (
              <>
                <button
                  type="button"
                  onClick={addBusiness}
                  className="w-full border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-xl p-8 flex flex-col items-center justify-center gap-2 text-gray-500 dark:text-gray-400 hover:border-green-500 hover:text-green-600 dark:hover:text-green-400 transition-colors mb-8"
                >
                  <Plus className="w-10 h-10" />
                  <span className="font-medium">{t("businessManagement.addBusiness")}</span>
                </button>

                <div className="space-y-8">
                  {businesses.map((business, index) => (
                    <BusinessFormBlock
                      key={index}
                      index={index}
                      business={business}
                      updateBusiness={updateBusiness}
                      updateBusinessAddress={updateBusinessAddress}
                      defaultCountryIso={defaultCountryIso}
                      t={t}
                      onDelete={() => removeBusiness(index)}
                      canDelete={businesses.length > 1}
                    />
                  ))}
                </div>

                <div className="mt-8">
                  <Button onClick={handleSave} disabled={saving} className="bg-green-600 hover:bg-green-700">
                    {saving ? t("common.loading") : t("businessManagement.saveChanges")}
                  </Button>
                </div>
              </>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
