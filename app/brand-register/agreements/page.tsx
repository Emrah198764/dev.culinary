"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import RegisterButton from "@/components/RegisterButton";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import BrandProgressBar from "@/components/BrandProgressBar";
import { ArrowRight, AlertTriangle, CheckCircle2, Camera } from "lucide-react";
import dynamic from "next/dynamic";
import { PDFDocument, rgb } from "pdf-lib";
import { toast, ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import { useLanguage } from "@/contexts/LanguageContext";

// Signature Canvas dynamic import
const SignatureCanvas = dynamic(
  () => import("react-signature-canvas"),
  { ssr: false }
) as any;

interface BrandSelection {
  brandId: string;
  platforms: string[];
}

const DEFAULT_PDF_URL = "https://culinary.erpsfer.com/files/Business%20Registration.pdf";

interface PaymentInfo {
  accountHolder: string;
  iban: string;
  bic: string;
  isVerified: boolean;
  cardFiles: File[];
}

const BRAND_AGREEMENTS: { [key: string]: { name: string; pdfUrl: string } } = {
  "burger-boost": { name: "Burger Boost", pdfUrl: DEFAULT_PDF_URL },
  "burger-boost-2": { name: "Burger Boost 2", pdfUrl: DEFAULT_PDF_URL },
  "burger-boost-3": { name: "Burger Boost 3", pdfUrl: DEFAULT_PDF_URL },
  "chickenico": { name: "Chickenico", pdfUrl: DEFAULT_PDF_URL },
  "doner-kapsalon": { name: "Döner Kapsalon", pdfUrl: DEFAULT_PDF_URL },
  "doner-menu": { name: "Doner menu", pdfUrl: DEFAULT_PDF_URL },
  "edel-weiss": { name: "Edel Weiss", pdfUrl: DEFAULT_PDF_URL },
  "crispy-chicken": { name: "Crispy Chicken", pdfUrl: DEFAULT_PDF_URL },
  "pizza-palace": { name: "Pizza Palace", pdfUrl: DEFAULT_PDF_URL },
};

export default function AgreementsPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { t } = useLanguage();
  const signatureRef = useRef<any>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  // ========================= START: Agreements token query param okuma =========================
  const agreementToken = (searchParams.get("token") || "").trim();
  // ========================= END: Agreements token query param okuma =========================

  const [selections, setSelections] = useState<BrandSelection[]>([]);
  const [selectedBrand, setSelectedBrand] = useState<string | null>(null);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [signatureData, setSignatureData] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [ibanError, setIbanError] = useState(false);

  const [paymentInfo, setPaymentInfo] = useState<PaymentInfo>({
    accountHolder: "",
    iban: "",
    bic: "",
    isVerified: false,
    cardFiles: [],
  });

  const [brandPdfs, setBrandPdfs] = useState<{
    [brandId: string]: {
      originalBytes: ArrayBuffer | null;
      signedUrl: string | null;
      signedBlob: Blob | null;
      loading: boolean;
      error: string | null;
    };
  }>({});

  const [allBrandDetails, setAllBrandDetails] = useState<{ [id: string]: any }>({});
  // ========================= START: Customer flow role kontrolü (sales bu adımı tamamlayamasın) =========================
  const [isCustomerFlow, setIsCustomerFlow] = useState(false);
  const [isSalesProxyFlow, setIsSalesProxyFlow] = useState(false);
  const [isContextLoading, setIsContextLoading] = useState(false);
  // ========================= END: Customer flow role kontrolü (sales bu adımı tamamlayamasın) =========================

  useEffect(() => {
    const savedSelections = localStorage.getItem("brandSelections");
    if (savedSelections) {
      const parsed = JSON.parse(savedSelections);
      setSelections(parsed);
      if (parsed.length > 0) {
        setSelectedBrand(parsed[0].brandId);
      }
    } else if (!agreementToken) {
      router.push("/brand-register/brand-selection");
    }
  }, [router, agreementToken]);

  // ========================= START: Customer flow context okuma =========================
  useEffect(() => {
    if (typeof window === "undefined") return;
    const customerFlowAuthorized =
      sessionStorage.getItem("customerFlowAuthorized") === "true" ||
      localStorage.getItem("customerFlowAuthorized") === "true";
    const salesProxyAuthorized =
      sessionStorage.getItem("salesProxyFlow") === "true" ||
      localStorage.getItem("salesProxyFlow") === "true";
    // ========================= START: Sales proxy flow önceliği (token yoksa customer signature UI açılmasın) =========================
    const resolvedCustomerFlow = !!agreementToken || (customerFlowAuthorized && !salesProxyAuthorized);
    setIsCustomerFlow(resolvedCustomerFlow);
    // ========================= END: Sales proxy flow önceliği (token yoksa customer signature UI açılmasın) =========================
    setIsSalesProxyFlow(salesProxyAuthorized);

    // Müşteri email'i context'i varsa userEmail'e senkronla (brand adımlarında doğru Lead güncellensin)
    const customerEmail =
      sessionStorage.getItem("customerEmail") ||
      localStorage.getItem("customerEmail") ||
      "";
    if (resolvedCustomerFlow && customerEmail) {
      sessionStorage.setItem("userEmail", customerEmail);
      localStorage.setItem("userEmail", customerEmail);
    }
  }, [agreementToken]);
  // ========================= END: Customer flow context okuma =========================

  // ========================= START: Agreements mail linki ile gelen müşteri context'ini Lead'den kur =========================
  useEffect(() => {
    const loadAgreementContextFromToken = async () => {
      if (!agreementToken) return;

      try {
        setIsContextLoading(true);
        const response = await fetch(
          `/api/brand-agreements/get-context?token=${encodeURIComponent(agreementToken)}`
        );
        const data = await response.json();

        if (!response.ok || !data.success) {
          toast.error(data.error || "Brand agreement context could not be loaded.");
          return;
        }

        const lead = data.lead || {};
        const normalizedSelections = Array.isArray(lead.selectedBrands)
          ? lead.selectedBrands.map((item: any) => ({
              brandId: item.brandId || item.id || item.name || "",
              platforms: Array.isArray(item.platforms) ? item.platforms : [],
            }))
          : [];

        if (normalizedSelections.length > 0) {
          setSelections(normalizedSelections);
          setSelectedBrand((prev) => prev || normalizedSelections[0].brandId);
          localStorage.setItem("brandSelections", JSON.stringify(normalizedSelections));
        }

        localStorage.setItem("deliveryMethod", lead.deliveryMethod || "");
        // ========================= START: Delivery postcode child table verisini localStorage'a geri koy =========================
        if (lead.deliveryPostcodes && typeof lead.deliveryPostcodes === "object") {
          localStorage.setItem("postcodeSettings", JSON.stringify(lead.deliveryPostcodes));
        }
        // ========================= END: Delivery postcode child table verisini localStorage'a geri koy =========================
        localStorage.setItem("businessRegions", JSON.stringify(lead.businessRegions || {}));
        localStorage.setItem("weeklySchedule", JSON.stringify(lead.weeklySchedule || {}));
        localStorage.setItem("holidayExceptions", JSON.stringify(lead.holidayExceptions || []));

        setPaymentInfo({
          accountHolder: lead.paymentInfo?.accountHolder || "",
          iban: lead.paymentInfo?.iban || "",
          bic: lead.paymentInfo?.bic || "",
          isVerified: !!lead.paymentInfo?.isVerified,
          cardFiles: [],
        });

        if (lead.email) {
          sessionStorage.setItem("customerFlowAuthorized", "true");
          localStorage.setItem("customerFlowAuthorized", "true");
          sessionStorage.setItem("salesProxyFlow", "false");
          localStorage.setItem("salesProxyFlow", "false");
          sessionStorage.setItem("customerEmail", lead.email);
          localStorage.setItem("customerEmail", lead.email);
          sessionStorage.setItem("userEmail", lead.email);
          localStorage.setItem("userEmail", lead.email);
        }

        setIsCustomerFlow(true);
        setIsSalesProxyFlow(false);
      } catch (error) {
        console.error("Error loading brand agreement context:", error);
        toast.error("Brand agreement context could not be loaded.");
      } finally {
        setIsContextLoading(false);
      }
    };

    loadAgreementContextFromToken();
  }, [agreementToken]);
  // ========================= END: Agreements mail linki ile gelen müşteri context'ini Lead'den kur =========================

  // Fetch brand details to get agreementHtml
  useEffect(() => {
    const fetchBrandDetails = async () => {
      try {
        const res = await fetch("/api/erp/get-suppliers");
        const data = await res.json();
        if (data.success && data.brands) {
          const detailsMap: { [id: string]: any } = {};
          data.brands.forEach((b: any) => {
            detailsMap[b.id] = b;
          });
          setAllBrandDetails(detailsMap);
          console.log("Loaded brand details for IDs:", Object.keys(detailsMap));
        }
      } catch (err) {
        console.error("Error fetching brand details:", err);
      }
    };
    fetchBrandDetails();
  }, []);

  const loadAllPdfs = useCallback(async () => {
    const pdfPromises = selections.map(async (selection) => {
      const brandId = selection.brandId;

      setBrandPdfs((prev) => ({
        ...prev,
        [brandId]: { ...prev[brandId], loading: true, error: null },
      }));

      let agreementHtml = "";
      let pdfUrl = BRAND_AGREEMENTS[brandId]?.pdfUrl || DEFAULT_PDF_URL;

      try {
        // Fetch full brand details to get the HTML agreement (list API may not return it)
        const supplierRes = await fetch(`/api/erp/get-supplier?name=${encodeURIComponent(brandId)}`);
        const supplierData = await supplierRes.json();

        const brandDetail = supplierData.success ? supplierData.supplier :
          (allBrandDetails[brandId] ||
            allBrandDetails[brandId.toLowerCase()] ||
            allBrandDetails[brandId.toUpperCase()] ||
            Object.values(allBrandDetails).find((b: any) => b.name === brandId || b.id === brandId));

        agreementHtml = brandDetail?.agreementHtml || "";
        pdfUrl = BRAND_AGREEMENTS[brandId]?.pdfUrl || DEFAULT_PDF_URL;

        console.log(`Loading PDF for brand: ${brandId}`, { hasAgreementHtml: !!agreementHtml, htmlLength: agreementHtml?.length });

        let response: Response;

        if (agreementHtml && agreementHtml.length > 20) {
          console.log(`Converting HTML to PDF for ${brandId}...`);
          try {
            response = await fetch("/api/erp/convert-html-to-pdf", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                html: agreementHtml,
                filename: `Agreement_${brandId}`
              }),
            });

            if (!response.ok) {
              const errorData = await response.json().catch(() => ({ error: response.statusText }));
              console.warn(`HTML conversion failed for ${brandId}, falling back to static URL:`, errorData);
              throw new Error("Conversion failed");
            }
          } catch (error) {
            console.log(`Using fallback PDF URL for ${brandId} due to conversion failure: ${pdfUrl}`);
            try {
              response = await fetch(pdfUrl, {
                method: "GET",
                mode: "cors",
                headers: { Accept: "application/pdf" },
              });
            } catch {
              const proxyUrl = `/api/erp/proxy-pdf?url=${encodeURIComponent(pdfUrl)}`;
              response = await fetch(proxyUrl, {
                method: "GET",
                headers: { Accept: "application/pdf" },
              });
            }
          }
        } else {
          console.log(`Using fallback PDF URL for ${brandId}: ${pdfUrl}`);
          try {
            response = await fetch(pdfUrl, {
              method: "GET",
              mode: "cors",
              headers: { Accept: "application/pdf" },
            });
          } catch {
            const proxyUrl = `/api/erp/proxy-pdf?url=${encodeURIComponent(pdfUrl)}`;
            response = await fetch(proxyUrl, {
              method: "GET",
              headers: { Accept: "application/pdf" },
            });
          }
        }

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({ error: response.statusText }));
          console.error(`PDF Fetch Error for ${brandId}:`, errorData);
          throw new Error(`Could not load PDF (${response.status}): ${errorData.error || response.statusText}`);
        }

        const arrayBuffer = await response.arrayBuffer();
        console.log(`Fetched PDF buffer for ${brandId}, size: ${arrayBuffer.byteLength} bytes`);
        const blob = new Blob([arrayBuffer], { type: "application/pdf" });
        const url = URL.createObjectURL(blob);

        setBrandPdfs((prev) => ({
          ...prev,
          [brandId]: { originalBytes: arrayBuffer, signedUrl: url, signedBlob: null, loading: false, error: null },
        }));
      } catch (err: any) {
        console.error(`PDF Fetch Error for ${brandId}:`, err);
        let errorMessage = err.message || "Could not load PDF.";
        const failedUrl = agreementHtml && agreementHtml.length > 20 ? "/api/erp/convert-html-to-pdf" : pdfUrl;

        if (err.message?.includes("CORS") || err.message?.includes("cors")) {
          errorMessage = `CORS error at ${failedUrl}: PDF server does not allow access.`;
        } else if (err.message?.includes("Failed to fetch")) {
          errorMessage = `Network error at ${failedUrl}: Could not connect to server. Check if the path exists.`;
        } else {
          errorMessage = `Error: ${errorMessage} (${failedUrl})`;
        }

        setBrandPdfs((prev) => ({
          ...prev,
          [brandId]: { originalBytes: null, signedUrl: null, signedBlob: null, loading: false, error: errorMessage },
        }));
      }
    });

    await Promise.all(pdfPromises);
  }, [selections, allBrandDetails]);

  useEffect(() => {
    if (selections.length > 0) {
      loadAllPdfs();
    }
  }, [selections, loadAllPdfs]);

  const clearSignature = () => {
    if (signatureRef.current) {
      signatureRef.current.clear();
      setSignatureData(null);
    }
  };

  const saveSignature = () => {
    if (signatureRef.current) {
      try {
        const dataUrl = signatureRef.current.toDataURL("image/png");
        if (dataUrl && !signatureRef.current.isEmpty()) {
          setSignatureData(dataUrl);
          return dataUrl;
        }
      } catch (err) {
        console.error("Error saving signature:", err);
      }
    }
    return null;
  };

  const handleSignatureEnd = () => {
    setTimeout(() => {
      const saved = saveSignature();
      if (saved) {
        toast.success(`✅ ${t("agreements.toastSignatureSaved")}`, { position: "top-right", autoClose: 4000 });
      }
    }, 100);
  };

  const addSignaturesToAllPdfs = async (sigData: string): Promise<boolean> => {
    if (sigData === "bypassed-signature") {
      return true;
    }
    if (!sigData) {
      toast.error(t("agreements.toastAddSignatureFirst"));
      return false;
    }
    if (selections.length === 0) {
      toast.error(t("agreements.toastNoSelectedBrands"));
      return false;
    }

    toast.info(`📄 ${t("agreements.toastAddingSignatures")}`, { position: "top-right", autoClose: 2000 });

    try {
      const response = await fetch(sigData);
      if (!response.ok) throw new Error("Failed to load signature image");
      const signatureImageBytes = await response.arrayBuffer();

      const updatePromises = selections.map(async (selection) => {
        const brandId = selection.brandId;
        return new Promise<void>((resolve, reject) => {
          setBrandPdfs((prev) => {
            const brandPdf = prev[brandId];
            if (!brandPdf?.originalBytes) { resolve(); return prev; }
            (async () => {
              try {
                const pdfDoc = await PDFDocument.load(brandPdf.originalBytes!);
                const pages = pdfDoc.getPages();
                const lastPage = pages[pages.length - 1];
                const signatureImage = await pdfDoc.embedPng(signatureImageBytes);
                const signatureDims = signatureImage.scale(0.25);
                const { width } = lastPage.getSize();
                const signatureX = width - signatureDims.width - 40;
                const signatureY = 40;
                lastPage.drawImage(signatureImage, { x: signatureX, y: signatureY, width: signatureDims.width, height: signatureDims.height });
                const currentDate = new Date().toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" });
                lastPage.drawLine({ start: { x: signatureX, y: signatureY - 5 }, end: { x: signatureX + signatureDims.width, y: signatureY - 5 }, thickness: 1, color: rgb(0.3, 0.3, 0.3) });
                lastPage.drawText(`Signature - ${currentDate}`, { x: signatureX, y: signatureY - 18, size: 9, color: rgb(0.3, 0.3, 0.3) });
                const signedPdfBytes = await pdfDoc.save();
                const blob = new Blob([signedPdfBytes as BlobPart], { type: "application/pdf" });
                const url = URL.createObjectURL(blob);
                setBrandPdfs((prev) => ({ ...prev, [brandId]: { ...prev[brandId], signedUrl: url, signedBlob: blob } }));
                resolve();
              } catch (err) { reject(err); }
            })();
            return prev;
          });
        });
      });

      await Promise.all(updatePromises);
      toast.success(`✅ ${t("agreements.toastAllPdfsSigned").replace("{count}", String(selections.length))}`, { position: "top-right", autoClose: 4000 });
      return true;
    } catch (err: any) {
      toast.error(t("agreements.toastSignatureError"), { position: "top-right", autoClose: 4000 });
      return false;
    }
  };

  const handleViewAgreement = (brandId: string) => setSelectedBrand(brandId);

  const getBrandName = (brandId: string) => {
    if (BRAND_AGREEMENTS[brandId]?.name) return BRAND_AGREEMENTS[brandId].name;
    return brandId.split("-").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
  };

  const validateIban = (iban: string) => {
    if (!iban) return false;
    const ibanRaw = iban.replace(/\s+/g, "").toUpperCase();
    const ibanRegex = /^[A-Z]{2}[0-9]{2}[A-Z0-9]{4,}$/;
    return ibanRegex.test(ibanRaw) && ibanRaw.length >= 15 && ibanRaw.length <= 34;
  };

  const handleVerifyPayment = async () => {
    if (!paymentInfo.iban || !paymentInfo.accountHolder) {
      toast.error(t("agreements.toastPaymentInfoMissing"));
      return;
    }

    // ========================= START: IBAN format doğrulaması geçici olarak devre dışı =========================
    // // IBAN format validation
    // if (!validateIban(paymentInfo.iban)) {
    //   setIbanError(true);
    //   return;
    // }
    //
    // setIbanError(false);
    setIbanError(false);
    // ========================= END: IBAN format doğrulaması geçici olarak devre dışı =========================

    setIsVerifying(true);
    await new Promise((resolve) => setTimeout(resolve, 1500));
    setPaymentInfo((prev) => ({ ...prev, isVerified: true }));
    setIsVerifying(false);
    toast.success(t("agreements.toastPaymentVerified"));
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>, isCamera = false) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      setPaymentInfo((prev) => ({ ...prev, cardFiles: [...prev.cardFiles, ...Array.from(files)] }));
      toast.success(isCamera ? t("agreements.toastPhotoCaptured") : t("agreements.toastFileUploaded"));
    }
  };

  const handleBack = () => router.back();

  const handleSubmit = async () => {
    if (!termsAccepted) { toast.error(t("agreements.toastAcceptTerms")); return; }
    if (!paymentInfo.isVerified) { toast.error(t("agreements.toastVerifyPaymentFirst")); return; }
    setLoading(true);
    try {
      const deliveryMethod = localStorage.getItem("deliveryMethod") || "";
      const businessRegions = JSON.parse(localStorage.getItem("businessRegions") || "{}");
      const postcodeSettings = JSON.parse(localStorage.getItem("postcodeSettings") || "{}");
      const deliveryBusinesses = JSON.parse(localStorage.getItem("deliveryBusinesses") || "[]");
      const weeklySchedule = JSON.parse(localStorage.getItem("weeklySchedule") || "{}");
      const holidayExceptions = JSON.parse(localStorage.getItem("holidayExceptions") || "[]");

      let userEmail = "";
      let actorEmail = "";
      let customerEmail = "";
      if (typeof window !== "undefined") {
        userEmail = sessionStorage.getItem("userEmail") || "";
        actorEmail =
          // ========================= START: actorEmail sadece login kullanıcı context'inde kullanılsın =========================
          // Verify/signup ile gelen müşteri akışında stale sales actorEmail taşınmasın.
          (sessionStorage.getItem("user")
            ? (sessionStorage.getItem("actorEmail") ||
              localStorage.getItem("actorEmail") ||
              localStorage.getItem("currentUserEmail") ||
              sessionStorage.getItem("currentUserEmail"))
            : "") ||
          userEmail;
        // ========================= END: actorEmail sadece login kullanıcı context'inde kullanılsın =========================
        customerEmail =
          sessionStorage.getItem("customerEmail") ||
          localStorage.getItem("customerEmail") ||
          userEmail;
        if (!userEmail) {
          const initialData = localStorage.getItem("initialRegistrationData");
          if (initialData) {
            try { userEmail = JSON.parse(initialData).email || ""; } catch { }
          }
        }
      }

      // ========================= START: Sales flow agreements submit -> müşteriye mail gönder =========================
      if (!isCustomerFlow && isSalesProxyFlow) {
        if (!customerEmail) {
          toast.error("Customer email could not be determined.");
          setLoading(false);
          return;
        }

        const salesBrandData = {
          selections: selections.map((s) => ({
            brandId: s.brandId,
            brandName: getBrandName(s.brandId),
            platforms: s.platforms,
          })),
          deliveryMethod,
          postcodeSettings,
          deliveryBusinesses,
          businessRegions,
          weeklySchedule,
          holidayExceptions,
          agreementSigned: false,
        };

        const response = await fetch("/api/erp/update-lead", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: customerEmail,
            paymentInfo,
            brandData: salesBrandData,
          }),
        });
        const result = await response.json();
        if (!response.ok || result.error) {
          toast.error(t("agreements.toastSaveBrandError"));
          setLoading(false);
          return;
        }

        const tokenResponse = await fetch("/api/brand-agreements/create-token", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: customerEmail,
            customerEmail,
            actorEmail,
          }),
        });
        const tokenResult = await tokenResponse.json();

        if (!tokenResponse.ok || !tokenResult.success) {
          toast.error(tokenResult.error || "Brand agreement mail could not be created.");
          setLoading(false);
          return;
        }

        toast.success("Brand agreement imza linki müşteriye mail olarak gönderildi.");
        localStorage.removeItem("brandSelections");
        localStorage.removeItem("deliveryMethod");
        localStorage.removeItem("businessRegions");
        localStorage.removeItem("weeklySchedule");
        localStorage.removeItem("holidayExceptions");
        setTimeout(() => router.push("/dashboard/brands"), 1500);
        setLoading(false);
        return;
      }
      // ========================= END: Sales flow agreements submit -> müşteriye mail gönder =========================

      // ========================= START: Customer flow'da imza zorunlu, token varsa Signed log güncelle =========================
      if (!isCustomerFlow) {
        toast.error("Bu adım sadece müşterinin e-imza linki akışında tamamlanabilir.");
        setLoading(false);
        return;
      }

      let currentSignature = signatureData;
      let attempts = 0;
      while (!signatureRef.current && attempts < 10) {
        await new Promise((resolve) => setTimeout(resolve, 100));
        attempts++;
      }

      let canvas: any = null;
      if (signatureRef.current) {
        canvas = signatureRef.current;
      } else {
        const signatureContainer = document.getElementById("signature-pad-container");
        if (signatureContainer) {
          const innerCanvas = signatureContainer.querySelector("canvas");
          if (innerCanvas) {
            canvas = {
              toDataURL: (type: string) => innerCanvas.toDataURL(type),
              isEmpty: () => {
                const ctx = innerCanvas.getContext("2d");
                if (!ctx) return true;
                const imageData = ctx.getImageData(0, 0, innerCanvas.width, innerCanvas.height);
                for (let i = 0; i < imageData.data.length; i += 4) {
                  if (imageData.data[i + 3] !== 0) return false;
                }
                return true;
              },
            };
          }
        }
      }

      if (canvas) {
        try {
          if (canvas.isEmpty && canvas.isEmpty()) { toast.error(t("agreements.toastAddSignature")); setLoading(false); return; }
          const dataUrl = canvas.toDataURL("image/png");
          if (dataUrl && dataUrl.length > 5000) {
            setSignatureData(dataUrl);
            currentSignature = dataUrl;
          } else {
            toast.error(t("agreements.toastAddSignature"));
            setLoading(false);
            return;
          }
        } catch {
          toast.error(t("agreements.toastSignatureCaptureError"));
          setLoading(false);
          return;
        }
      } else {
        toast.error(t("agreements.toastCanvasNotFound"));
        setLoading(false);
        return;
      }

      if (!currentSignature) {
        toast.error(t("agreements.toastAddSignature"));
        setLoading(false);
        return;
      }

      const success = await addSignaturesToAllPdfs(currentSignature);
      if (!success) { setLoading(false); return; }

      await new Promise((resolve) => setTimeout(resolve, 1000));

      const brandData = {
        selections: selections.map((s) => ({ brandId: s.brandId, brandName: getBrandName(s.brandId), platforms: s.platforms })),
        deliveryMethod,
        postcodeSettings,
        deliveryBusinesses,
        businessRegions,
        weeklySchedule,
        holidayExceptions,
        agreementSigned: true,
        signatureDate: new Date().toISOString().split("T")[0],
        signatureData: currentSignature,
      };

      const targetEmail = customerEmail || userEmail;
      if (targetEmail) {
        const response = await fetch("/api/erp/update-lead", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: targetEmail, paymentInfo, brandData }),
        });
        const result = await response.json();
        if (!response.ok || result.error) {
          toast.error(t("agreements.toastSaveBrandError"));
          setLoading(false);
          return;
        }

        if (agreementToken) {
          try {
            await fetch("/api/brand-agreements/mark-signed", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ token: agreementToken, leadName: result?.lead?.name || "" }),
            });
          } catch (markSignedError) {
            console.warn("Brand agreement signed tracking failed:", markSignedError);
          }
        }
      }
      // ========================= END: Customer flow'da imza zorunlu, token varsa Signed log güncelle =========================

      toast.success(`✅ ${t("agreements.toastRegistrationComplete")}`, { position: "top-right", autoClose: 3000 });
      localStorage.removeItem("brandSelections");
      localStorage.removeItem("deliveryMethod");
      localStorage.removeItem("postcodeSettings");
      localStorage.removeItem("deliveryBusinesses");
      localStorage.removeItem("businessRegions");
      localStorage.removeItem("weeklySchedule");
      localStorage.removeItem("holidayExceptions");
      setTimeout(() => router.push("/dashboard/brands"), 2000);
    } catch (error) {
      toast.error(t("agreements.toastGeneralError"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 relative pb-24">
      {/* Language Switcher */}
      <div className="absolute top-4 right-4 z-10">
        <LanguageSwitcher />
      </div>

      <ToastContainer position="top-right" autoClose={3000} hideProgressBar={false} newestOnTop={false} closeOnClick rtl={false} pauseOnFocusLoss draggable pauseOnHover theme="light" />
      <BrandProgressBar currentStep={4} />

      <div className="max-w-6xl mx-auto px-4 py-6 space-y-6">
        {/* Top Disclaimer */}
        <div className="p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
          <h4 className="font-semibold text-yellow-800 text-sm mb-1">{t("agreements.importantNote")}</h4>
          <p className="text-sm text-yellow-700">{t("agreements.importantNoteText")}</p>
        </div>

        {/* ───────────── 1. Agreements Section Card ───────────── */}
        <Card className="shadow-md border-none overflow-hidden">
          <CardContent className="pt-8 px-8 pb-10">
            <h1 className="text-2xl font-bold text-gray-900 mb-2">{t("agreements.title")}</h1>
            <p className="text-gray-500 text-sm mb-8">{t("agreements.subtitle")}</p>

            <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.2fr] gap-8">
              {/* Left — brand list */}
              <div className="space-y-6">
                <h2 className="text-lg font-bold text-gray-900">{t("agreements.trademarkUsageAgreement")}</h2>
                <div className="space-y-4 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
                  {selections.map((selection) => {
                    const brandName = getBrandName(selection.brandId);
                    const isSelected = selectedBrand === selection.brandId;
                    return (
                      <div key={selection.brandId} className="space-y-2">
                        <label className="text-sm font-semibold text-gray-700 block ml-1 uppercase tracking-tight">
                          {brandName}
                        </label>
                        <button
                          onClick={() => handleViewAgreement(selection.brandId)}
                          className={`w-full flex items-center justify-between px-5 py-3 border rounded-xl transition-all ${isSelected
                            ? "border-orange-500 bg-orange-50 ring-2 ring-orange-500/10"
                            : "border-gray-200 hover:border-gray-300 bg-gray-50/50"
                            }`}
                        >
                          <span className={`text-sm ${isSelected ? "text-orange-900 font-medium" : "text-gray-600"}`}>
                            {t("agreements.viewAgreement")}
                          </span>
                          <ArrowRight className={`w-4 h-4 ${isSelected ? "text-orange-500" : "text-gray-400"}`} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Right — PDF viewer */}
              <div className="bg-gray-100 rounded-xl min-h-[400px] border border-gray-200 flex items-center justify-center relative overflow-hidden">
                {selectedBrand && brandPdfs[selectedBrand] ? (
                  brandPdfs[selectedBrand].loading ? (
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-orange-500" />
                  ) : brandPdfs[selectedBrand].error ? (
                    <div className="text-center text-red-500 p-8 max-w-sm">
                      <AlertTriangle className="w-10 h-10 mx-auto mb-4 opacity-50" />
                      <p className="text-base font-bold mb-1">{t("agreements.failedToLoadPdf")}</p>
                      <p className="text-xs opacity-70 mb-4 line-clamp-3">{brandPdfs[selectedBrand].error}</p>
                      <div className="flex flex-col gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          className="border-red-200 text-red-600 hover:bg-red-50"
                          onClick={() => loadAllPdfs()}
                        >
                          Retry Loading
                        </Button>
                        <p className="text-[10px] text-gray-400">
                          If the problem persists, please check your network connection or contact support.
                        </p>
                      </div>
                    </div>
                  ) : (
                    <object
                      data={`${brandPdfs[selectedBrand].signedUrl}#toolbar=1&navpanes=0&scrollbar=1`}
                      type="application/pdf"
                      className="w-full h-full"
                    >
                      <embed src={`${brandPdfs[selectedBrand].signedUrl}#toolbar=0`} type="application/pdf" className="w-full h-full" />
                    </object>
                  )
                ) : (
                  <div className="absolute inset-0 flex items-center justify-center bg-gray-200/20 backdrop-blur-[1px]">
                    <span className="text-gray-400 font-bold uppercase">{t("agreements.pdfViewerArea")}</span>
                  </div>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* ───────────── 2. Payment Information Card ───────────── */}
        <Card className="shadow-md border-none overflow-hidden">
          <CardContent className="pt-10 px-8 pb-10">
            {/* Header */}

            <p className="text-gray-400 text-sm mb-8">{t("agreements.paymentSubtitle")}</p>

            {/* CARD Upload — half-width */}
            <div className="mb-8 max-w-md">
              <Label className="text-xs font-black text-gray-800 uppercase tracking-widest block mb-1">
                {t("agreements.cardLabel")}
              </Label>
              <p className="text-[11px] text-gray-400 mb-3 leading-relaxed">
                {t("agreements.cardUploadHint")}
              </p>

              {/* HIDDEN INPUTS — Burayı z-index çakışmalarından kurtarmak için dışarı aldık */}
              <input
                type="file"
                multiple
                accept="image/*,application/pdf"
                className="hidden"
                id="file-upload-input"
                onChange={(e) => handleFileUpload(e)}
              />
              <input
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                id="camera-capture-input"
                ref={cameraInputRef}
                onClick={(e) => { (e.target as any).value = null; }} // Aynı kareyi tekrar çekebilmek için
                onChange={(e) => handleFileUpload(e, true)}
              />

              <div
                className="border-2 border-dashed border-green-300/70 rounded-xl p-6 bg-green-50/30 text-center relative hover:border-green-400 transition-all cursor-pointer group"
                onClick={() => document.getElementById('file-upload-input')?.click()}
              >
                <p className="text-sm text-gray-500 mb-1 group-hover:text-green-600 transition-colors">{t("agreements.dragDropHint")}</p>
                <p className="text-xs text-gray-400 mb-4">or</p>

                <div className="flex justify-center gap-3 relative z-30">
                  <Button
                    type="button"
                    className="bg-gray-900 text-white hover:bg-black rounded-lg px-6 h-9 text-sm font-semibold active:scale-[0.98]"
                    onClick={(e) => {
                      e.stopPropagation(); // Parent div'in click'ini durdur
                      document.getElementById('file-upload-input')?.click();
                    }}
                  >
                    {t("agreements.upload")}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="rounded-lg px-5 h-9 text-sm font-semibold border-gray-300 hover:bg-gray-50 flex items-center gap-2 active:scale-[0.98]"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation(); // Parent div'in click'ini durdur
                      cameraInputRef.current?.click();
                    }}
                  >
                    <Camera className="w-4 h-4" />
                    {t("agreements.takePhoto")}
                  </Button>
                </div>

                <p className="text-[10px] text-orange-400 mt-3 font-semibold">
                  {t("agreements.fileSizeFormatHint")}
                </p>
              </div>

              {/* Uploaded files */}
              {paymentInfo.cardFiles.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-3">
                  {paymentInfo.cardFiles.map((f, i) => (
                    <div key={i} className="flex items-center gap-2 bg-white border border-gray-100 rounded-lg px-3 py-1.5 text-xs text-gray-600 shadow-sm">
                      <span className="truncate max-w-[150px]">{f.name}</span>
                      <button
                        onClick={(e) => {
                          e.preventDefault();
                          setPaymentInfo((prev) => ({ ...prev, cardFiles: prev.cardFiles.filter((_, idx) => idx !== i) }));
                        }}
                        className="text-gray-400 hover:text-red-500 transition-colors"
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Input fields — stacked vertically, half width */}
            <div className="max-w-md space-y-4">
              {/* Account Holder */}
              <div className="space-y-1.5">
                <Label className="text-sm font-semibold text-gray-700">{t("agreements.accountHolder")}</Label>
                <div className="relative">
                  <input
                    type="text"
                    className="w-full h-11 px-4 pe-11 rounded-xl border border-gray-200 bg-white focus:ring-2 focus:ring-orange-500/20 focus:border-orange-400 outline-none transition-all text-sm placeholder:text-gray-300"
                    placeholder={t("agreements.accountHolderPlaceholder")}
                    value={paymentInfo.accountHolder}
                    onChange={(e) => setPaymentInfo((prev) => ({ ...prev, accountHolder: e.target.value, isVerified: false }))}
                  />
                  {paymentInfo.isVerified && (
                    <div className="absolute right-3 top-1/2 -translate-y-1/2 text-green-500">
                      <CheckCircle2 className="w-5 h-5" />
                    </div>
                  )}
                </div>
              </div>

              {/* IBAN */}
              <div className="space-y-1.5">
                <Label className="text-sm font-semibold text-gray-700">{t("agreements.iban")}</Label>
                <div className="relative">
                  <input
                    type="text"
                    className="w-full h-11 px-4 pe-11 rounded-xl border border-gray-200 bg-white focus:ring-2 focus:ring-orange-500/20 focus:border-orange-400 outline-none transition-all text-sm placeholder:text-gray-300 uppercase"
                    placeholder={t("agreements.ibanPlaceholder")}
                    value={paymentInfo.iban}
                    // ========================= START: IBAN onBlur format kontrolü geçici olarak devre dışı =========================
                    // onBlur={() => {
                    //   if (paymentInfo.iban) {
                    //     setIbanError(!validateIban(paymentInfo.iban));
                    //   }
                    // }}
                    onBlur={() => {
                      setIbanError(false);
                    }}
                    // ========================= END: IBAN onBlur format kontrolü geçici olarak devre dışı =========================
                    onChange={(e) => {
                      setPaymentInfo((prev) => ({ ...prev, iban: e.target.value, isVerified: false }));
                      setIbanError(false);
                    }}
                  />
                  {paymentInfo.isVerified && (
                    <div className="absolute right-3 top-1/2 -translate-y-1/2 text-green-500">
                      <CheckCircle2 className="w-5 h-5" />
                    </div>
                  )}
                </div>
                {/* ========================= START: IBAN invalid hata mesajı geçici olarak devre dışı ========================= */}
                {/* {ibanError && (
                  <p className="text-[11px] text-red-500 mt-1 font-medium animate-in fade-in slide-in-from-top-1 duration-200">
                    {t("agreements.ibanInvalidError")}
                  </p>
                )} */}
                {/* ========================= END: IBAN invalid hata mesajı geçici olarak devre dışı ========================= */}
              </div>


              {/* Verify Button — full width */}
              <div className="pt-2">
                <Button
                  type="button"
                  onClick={handleVerifyPayment}
                  disabled={isVerifying || paymentInfo.isVerified || !paymentInfo.iban}
                  className={`w-full h-11 rounded-xl font-bold text-sm tracking-wide transition-all ${paymentInfo.isVerified
                    ? "bg-green-100 text-green-700 cursor-not-allowed border border-green-200"
                    : "bg-green-600 hover:bg-green-700 text-white shadow-md shadow-green-600/20 active:scale-[0.99]"
                    }`}
                >
                  {isVerifying
                    ? t("agreements.verifying")
                    : paymentInfo.isVerified
                      ? `✓ ${t("agreements.verified")}`
                      : t("agreements.verify")}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* ───────────── 3. Signature Section Card ───────────── */}
        {/* ========================= START: Customer flow için signature section aktif edildi ========================= */}
        {isCustomerFlow && (
        <Card className="shadow-md border-none overflow-hidden">
          <CardContent className="pt-10 px-8 pb-10">
            <h2 className="text-xl font-bold text-gray-900 mb-2">{t("agreements.signatureTitle")}</h2>
            <p className="text-gray-500 text-sm mb-6">{t("agreements.signatureSubtitle")}</p>

            <div className="max-w-xl">
              <div className="relative group">
                <div className="absolute -inset-0.5 bg-gradient-to-r from-orange-500/20 to-orange-600/20 rounded-2xl blur opacity-30 group-hover:opacity-50 transition duration-1000"></div>
                <div id="signature-pad-container" className="relative border-2 border-dashed border-gray-200 rounded-2xl bg-white overflow-hidden transition-all hover:border-orange-300">
                  <SignatureCanvas
                    ref={signatureRef}
                    penColor="black"
                    onEnd={handleSignatureEnd}
                    canvasProps={{
                      className: "w-full h-48 cursor-crosshair",
                    }}
                  />

                  <div className="absolute inset-0 pointer-events-none opacity-[0.03] bg-[grid_20px_20px] [mask-image:linear-gradient(to_bottom,white,transparent)]"></div>

                  <div className="absolute bottom-12 left-8 right-8 h-px bg-gray-200 pointer-events-none"></div>
                  <div className="absolute bottom-6 left-8 text-[10px] uppercase tracking-widest text-gray-400 font-bold pointer-events-none">
                    {t("agreements.signHere")}
                  </div>

                  <button
                    onClick={(e) => {
                      e.preventDefault();
                      clearSignature();
                    }}
                    className="absolute top-4 right-4 p-2 bg-gray-50 hover:bg-gray-100 text-gray-400 hover:text-gray-600 rounded-lg transition-all border border-gray-100 shadow-sm"
                    title={t("agreements.clearSignature")}
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18" /><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" /><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" /><line x1="10" x2="10" y1="11" y2="17" /><line x1="14" x2="14" y1="11" y2="17" /></svg>
                  </button>
                </div>
              </div>

              <div className="mt-4 flex items-center gap-2 text-yellow-600 bg-yellow-50/50 p-3 rounded-xl border border-yellow-100/50">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <p className="text-[11px] font-medium leading-relaxed">
                  {t("agreements.signatureNote")}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
        )}
        {/* ========================= END: Customer flow için signature section aktif edildi ========================= */}

        {/* ───────────── 4. Terms of Use Card ───────────── */}
        <Card className="shadow-md border-none overflow-hidden">
          <CardContent className="pt-10 px-8 pb-10">
            <h2 className="text-xl font-bold text-gray-900 mb-6">{t("agreements.termsOfUse")}</h2>

            <div className="p-6 bg-gray-50 border border-gray-100 rounded-xl mb-8">
              <div className="max-h-40 overflow-y-auto pr-2 custom-scrollbar text-gray-600 text-sm leading-relaxed">
                <p>{t("agreements.termsText1")}</p>
                <p className="mt-4">{t("agreements.termsText2")}</p>
                <p className="mt-4">{t("agreements.termsText3")}</p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <Checkbox
                id="termsAccepted"
                checked={termsAccepted}
                onCheckedChange={(checked) => setTermsAccepted(checked as boolean)}
                className="w-5 h-5 border-gray-300 data-[state=checked]:bg-green-600 data-[state=checked]:border-green-600 rounded transition-colors"
              />
              <Label htmlFor="termsAccepted" className="text-sm font-medium text-gray-600 cursor-pointer select-none">
                {t("agreements.termsCheckbox")}
              </Label>
            </div>
          </CardContent>
        </Card>

        {/* ───────────── 4. Navigation Buttons ───────────── */}
        <div className="flex justify-between items-center py-6 border-t border-gray-200">
          <Button
            onClick={handleBack}
            variant="outline"
            className="px-12 h-12 rounded-xl border-2 border-gray-200 hover:bg-gray-50 text-gray-600 font-bold"
          >
            {t("agreements.back")}
          </Button>

          <RegisterButton
            type="button"
            onClick={handleSubmit}
            disabled={loading || isContextLoading || !termsAccepted || !paymentInfo.isVerified || (!isCustomerFlow && !isSalesProxyFlow)}
            className={`px-16 h-12 rounded-xl font-bold transition-all shadow-lg ${termsAccepted && paymentInfo.isVerified && (isCustomerFlow || isSalesProxyFlow)
              ? "bg-green-600 hover:bg-green-700 text-white"
              : "bg-gray-200 text-gray-400 cursor-not-allowed shadow-none"
              }`}
          >
            {loading ? t("agreements.processing") : t("agreements.submit")}
          </RegisterButton>
        </div>
      </div>
    </div>
  );
}
