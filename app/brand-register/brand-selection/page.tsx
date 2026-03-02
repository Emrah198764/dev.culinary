"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import RegisterButton from "@/components/RegisterButton";
import BrandProgressBar from "@/components/BrandProgressBar";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import ThemeToggle from "@/components/ThemeToggle";
import { useLanguage } from "@/contexts/LanguageContext";
import { Loader2 } from "lucide-react";

interface DeliveryPlatform {
  id: string;
  name: string;
}

interface Brand {
  id: string;
  name: string;
  image: string;
  deliveryPlatforms: DeliveryPlatform[];
}

const MAX_PLATFORM_SELECTIONS = 3;

interface BrandSelection {
  brandId: string;
  platforms: string[];
}

export default function BrandSelectionPage() {
  const router = useRouter();
  const { t } = useLanguage();
  const [brands, setBrands] = useState<Brand[]>([]);
  const [selections, setSelections] = useState<BrandSelection[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingBrands, setLoadingBrands] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Load brands from API and existing selections from ERP on mount
  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoadingBrands(true);
        setError(null);

        // Get user email
        let userEmail = "";
        if (typeof window !== "undefined") {
          userEmail = sessionStorage.getItem("userEmail") || "";
        }

        // Fetch brands list
        const brandsRes = await fetch("/api/erp/get-suppliers");
        const brandsData = await brandsRes.json();

        if (!brandsRes.ok || !brandsData.success) {
          throw new Error(brandsData.error || "Failed to load brands");
        }

        setBrands(brandsData.brands || []);
        console.log(`Loaded ${brandsData.brands?.length || 0} brands from ERP`);

        // Fetch existing selections from ERP if user is logged in
        if (userEmail) {
          try {
            const leadRes = await fetch("/api/erp/get-lead", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ email: userEmail }),
            });
            const leadData = await leadRes.json();

            if (leadData.success && leadData.lead) {
              // Load existing brand selections
              const existingSelections = leadData.lead.selectedBrands || [];
              if (existingSelections.length > 0) {
                // Transform to BrandSelection format
                const formattedSelections: BrandSelection[] = existingSelections.map((b: any) => ({
                  brandId: b.brandId,
                  platforms: b.platforms || []
                }));
                setSelections(formattedSelections);
                console.log(`Loaded ${formattedSelections.length} existing brand selections`);
              }

              // Also restore other settings to localStorage so they persist through the flow
              if (leadData.lead.deliveryMethod) {
                localStorage.setItem("deliveryMethod", leadData.lead.deliveryMethod);
              }
              // ========================= START: Delivery postcode child table restore =========================
              if (leadData.lead.deliveryPostcodes) {
                localStorage.setItem("postcodeSettings", JSON.stringify(leadData.lead.deliveryPostcodes));
              }
              // ========================= END: Delivery postcode child table restore =========================
              if (leadData.lead.businessRegions) {
                localStorage.setItem("businessRegions", JSON.stringify(leadData.lead.businessRegions));
              }
              if (leadData.lead.weeklySchedule) {
                localStorage.setItem("weeklySchedule", JSON.stringify(leadData.lead.weeklySchedule));
              }
              if (leadData.lead.holidayExceptions) {
                localStorage.setItem("holidayExceptions", JSON.stringify(leadData.lead.holidayExceptions));
              }
            }
          } catch (leadErr) {
            console.log("No existing lead data found, starting fresh");
          }
        }
      } catch (err: any) {
        console.error("Error loading data:", err);
        setError(err.message || "Failed to load brands");
      } finally {
        setLoadingBrands(false);
      }
    };

    fetchData();
  }, []);

  // Her platform için kaç kez seçildiğini hesapla
  const getPlatformCount = (platformId: string): number => {
    let count = 0;
    selections.forEach((sel) => {
      if (sel.platforms.includes(platformId)) {
        count++;
      }
    });
    return count;
  };

  // Platform max'a ulaştı mı?
  const isPlatformMaxReached = (platformId: string): boolean => {
    return getPlatformCount(platformId) >= MAX_PLATFORM_SELECTIONS;
  };

  // Marka seçili mi?
  const isBrandSelected = (brandId: string): boolean => {
    return selections.some((s) => s.brandId === brandId);
  };

  // Marka checkbox toggle
  const toggleBrand = (brandId: string) => {
    const existingIndex = selections.findIndex((s) => s.brandId === brandId);

    if (existingIndex >= 0) {
      setSelections(selections.filter((s) => s.brandId !== brandId));
    } else {
      setSelections([
        ...selections,
        { brandId, platforms: [] },
      ]);
    }
  };

  // Platform toggle
  const togglePlatform = (brandId: string, platformId: string) => {
    const existingIndex = selections.findIndex((s) => s.brandId === brandId);

    if (existingIndex >= 0) {
      const currentPlatforms = selections[existingIndex].platforms;
      const platformIndex = currentPlatforms.indexOf(platformId);

      if (platformIndex >= 0) {
        const newPlatforms = currentPlatforms.filter((p) => p !== platformId);

        if (newPlatforms.length === 0) {
          setSelections(selections.filter((s) => s.brandId !== brandId));
        } else {
          const newSelections = [...selections];
          newSelections[existingIndex] = {
            ...newSelections[existingIndex],
            platforms: newPlatforms,
          };
          setSelections(newSelections);
        }
      } else {
        if (!isPlatformMaxReached(platformId)) {
          const newSelections = [...selections];
          newSelections[existingIndex] = {
            ...newSelections[existingIndex],
            platforms: [...currentPlatforms, platformId],
          };
          setSelections(newSelections);
        }
      }
    } else {
      if (!isPlatformMaxReached(platformId)) {
        setSelections([...selections, { brandId, platforms: [platformId] }]);
      }
    }
  };

  // Platform seçili mi?
  const isPlatformSelected = (brandId: string, platformId: string): boolean => {
    const selection = selections.find((s) => s.brandId === brandId);
    return selection?.platforms.includes(platformId) || false;
  };

  // Platform disabled mı?
  const isPlatformDisabled = (brandId: string, platformId: string): boolean => {
    if (isPlatformSelected(brandId, platformId)) {
      return false;
    }
    return isPlatformMaxReached(platformId);
  };

  const handleBack = () => {
    router.push("/brand-register/services");
  };

  // Next butonu
  const handleNext = () => {
    const hasValidSelection = selections.some((s) => s.platforms.length > 0);

    if (!hasValidSelection) {
      alert(t("brandSelection.alertSelectBrand"));
      return;
    }

    localStorage.setItem("brandSelections", JSON.stringify(selections));
    router.push("/brand-register/delivery-method");
  };

  return (
    <div className="portal-dark-ready min-h-screen bg-gray-50 relative">
      {/* ========================= START: Dark mode için sayfa kapsayıcı sınıfı eklendi ========================= */}
      {/* portal-dark-ready class bu sayfada dark override'ları aktive eder */}
      {/* ========================= END: Dark mode için sayfa kapsayıcı sınıfı eklendi ========================= */}
      {/* Language Switcher - Top Right */}
      {/* ========================= START: Brand Selection üst bar'a Theme Toggle eklendi ========================= */}
      <div className="absolute top-4 right-4 z-10 flex items-center gap-2">
        <ThemeToggle />
        <LanguageSwitcher />
      </div>
      {/* ========================= END: Brand Selection üst bar'a Theme Toggle eklendi ========================= */}

      <BrandProgressBar currentStep={2} />

      <div className="max-w-6xl mx-auto px-4 py-6">
        <Card className="shadow-lg">
          <CardHeader>
            <CardTitle className="text-2xl font-bold">
              {t("brandSelection.title")}
            </CardTitle>
            <p className="text-gray-600">
              {t("brandSelection.subtitle")}
            </p>
          </CardHeader>
          <CardContent>
            {/* Loading State */}
            {loadingBrands && (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="w-8 h-8 text-green-600 animate-spin mr-2" />
                <span className="text-gray-600">{t("brandSelection.loadingBrands")}</span>
              </div>
            )}

            {/* Error State */}
            {error && !loadingBrands && (
              <div className="text-center py-12">
                <p className="text-red-500 mb-4">{error}</p>
                <button
                  onClick={() => window.location.reload()}
                  className="text-green-600 hover:underline"
                >
                  {t("brandSelection.tryAgain")}
                </button>
              </div>
            )}

            {/* Empty State */}
            {!loadingBrands && !error && brands.length === 0 && (
              <div className="text-center py-12">
                <p className="text-gray-500">{t("brandSelection.noBrandsAvailable")}</p>
              </div>
            )}

            {/* Brands Grid */}
            {!loadingBrands && !error && brands.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
                {brands.map((brand) => {
                  const brandSelected = isBrandSelected(brand.id);

                  // Bu marka için tüm platformlar max'a ulaştı mı?
                  const allPlatformsMaxed = brand.deliveryPlatforms.every(
                    (p) => isPlatformMaxReached(p.id) && !isPlatformSelected(brand.id, p.id)
                  );

                  return (
                    <div
                      key={brand.id}
                      className={`border rounded-lg p-4 transition-all ${brandSelected
                        ? "border-blue-500 bg-blue-50/30"
                        : allPlatformsMaxed
                          ? "border-gray-200 bg-gray-50 opacity-60"
                          : "border-gray-200 hover:border-gray-300"
                        }`}
                    >
                      {/* Brand Header */}
                      <div className="flex items-center justify-between mb-3">
                        <span className="font-semibold text-gray-800">
                          {brand.name}
                        </span>
                      </div>

                      {/* Brand Image with Checkbox */}
                      <div className="relative mb-4">
                        <div
                          className={`absolute top-2 left-2 z-10 ${allPlatformsMaxed && !brandSelected ? "opacity-50" : ""
                            }`}
                        >
                          <Checkbox
                            checked={brandSelected}
                            onCheckedChange={() => toggleBrand(brand.id)}
                            disabled={allPlatformsMaxed && !brandSelected}
                            className="h-5 w-5 border-2 data-[state=checked]:bg-blue-900 data-[state=checked]:border-blue-900"
                          />
                        </div>
                        <div className="w-full aspect-square bg-white rounded-lg border flex items-center justify-center overflow-hidden">
                          <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-orange-100 to-orange-50">
                            <div className="text-center">
                              <div className="text-4xl mb-1">🍔</div>
                              <div className="text-xs font-bold text-orange-600">
                                BURGER
                              </div>
                              <div className="text-xs font-bold text-orange-500">
                                BOOST
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Delivery Platforms */}
                      <div className="space-y-2">
                        {brand.deliveryPlatforms.map((platform) => {
                          const platformSelected = isPlatformSelected(
                            brand.id,
                            platform.id
                          );
                          const platformDisabled = isPlatformDisabled(
                            brand.id,
                            platform.id
                          );

                          return (
                            <div
                              key={platform.id}
                              className="flex items-center gap-2"
                            >
                              <Checkbox
                                checked={platformSelected}
                                onCheckedChange={() =>
                                  togglePlatform(brand.id, platform.id)
                                }
                                disabled={platformDisabled}
                                className={`h-4 w-4 border-2 ${platformSelected
                                  ? "data-[state=checked]:bg-blue-900 data-[state=checked]:border-blue-900"
                                  : ""
                                  } ${platformDisabled ? "opacity-50" : ""}`}
                              />
                              <span
                                className={`text-sm ${platformDisabled
                                  ? "text-gray-400"
                                  : "text-gray-700"
                                  }`}
                              >
                                {platform.name}
                              </span>
                            </div>
                          );
                        })}

                        {/* Warning message when all platforms are maxed for this brand */}
                        {allPlatformsMaxed && !brandSelected && (
                          <div className="mt-2 p-2 bg-yellow-50 border border-yellow-200 rounded text-xs text-yellow-700">
                            {t("brandSelection.allPlatformsMaxed")}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Navigation Buttons */}
            <div className="mt-8 flex justify-center gap-4">
              <Button onClick={handleBack} variant="outline" className="px-8 h-[50px] w-[200px]">
                {t("common.back")}
              </Button>
              <RegisterButton
                type="button"
                onClick={handleNext}
                disabled={selections.length === 0 || loading}
              >
                {t("brandSelection.next")}
              </RegisterButton>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
