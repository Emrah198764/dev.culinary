"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CheckCircle, XCircle, Loader2, Eraser, PenTool } from "lucide-react";

interface LeadInfo {
  name: string;
  companyName: string;
  email: string;
  city: string;
  status: string;
}

const T = {
  tokenNotFound: { en: "Token not found.", de: "Token nicht gefunden." },
  linkExpired: { en: "This link has expired. Please request a new signature link.", de: "Dieser Link ist abgelaufen. Bitte fordern Sie einen neuen Unterschriften-Link an." },
  invalidLink: { en: "Invalid or expired link.", de: "Ungültiger oder abgelaufener Link." },
  errorLoading: { en: "An error occurred while loading the document.", de: "Beim Laden des Dokuments ist ein Fehler aufgetreten." },
  pleaseSignFirst: { en: "Please sign first.", de: "Bitte unterschreiben Sie zuerst." },
  pleaseEnterName: { en: "Please enter the signer's name.", de: "Bitte geben Sie den Namen des Unterzeichners ein." },
  signatureNotSaved: { en: "Signature could not be saved.", de: "Die Unterschrift konnte nicht gespeichert werden." },
  errorSaving: { en: "An error occurred while saving the signature.", de: "Beim Speichern der Unterschrift ist ein Fehler aufgetreten." },
  documentSigned: { en: "Document signed successfully!", de: "Dokument erfolgreich unterzeichnet!" },
  loading: { en: "Loading document...", de: "Dokument wird geladen..." },
  error: { en: "Error", de: "Fehler" },
  backToHome: { en: "Back to Home", de: "Zurück zur Startseite" },
  documentSignedTitle: { en: "Document Signed", de: "Dokument unterzeichnet" },
  documentSignedDesc: { en: "This document has been successfully signed.", de: "Dieses Dokument wurde erfolgreich unterzeichnet." },
  signedAt: { en: "Signed at", de: "Unterschrieben am" },
  goToDashboard: { en: "Go to Dashboard", de: "Zum Dashboard" },
  continueToBrands: { en: "Continue to Brand Registration", de: "Weiter zur Markenregistrierung" },
  eSignature: { en: "E-Signature", de: "Elektronische Unterschrift" },
  awaitingSignature: { en: "Awaiting signature", de: "Unterschrift ausstehend" },
  infoBanner: { en: "Please read the document below carefully. If you agree, sign in the area at the bottom of the page.", de: "Bitte lesen Sie das folgende Dokument sorgfältig. Wenn Sie einverstanden sind, unterschreiben Sie im Bereich am Ende der Seite." },
  info: { en: "Info", de: "Info" },
  signatureArea: { en: "Signature area", de: "Unterschriftsbereich" },
  signerNameLabel: { en: "Signer / Company name", de: "Unterzeichner / Firmenname" },
  signerPlaceholder: { en: "Enter your name", de: "Geben Sie Ihren Namen ein" },
  yourSignature: { en: "Your signature (draw with mouse or touch)", de: "Ihre Unterschrift (mit Maus oder Touch zeichnen)" },
  drawHere: { en: "Draw your signature here", de: "Zeichnen Sie hier Ihre Unterschrift" },
  clear: { en: "Clear", de: "Löschen" },
  legalNote: { en: "By clicking \"Sign Document\" you confirm that you have read, understood and accept the agreement above, and that your electronic signature has the same legal effect as your handwritten signature.", de: "Mit Klick auf \"Dokument unterschreiben\" bestätigen Sie, dass Sie die obige Vereinbarung gelesen, verstanden und akzeptiert haben und dass Ihre elektronische Unterschrift dieselbe Rechtswirkung hat wie Ihre handschriftliche Unterschrift." },
  signDocument: { en: "Sign Document", de: "Dokument unterschreiben" },
  signing: { en: "Signing...", de: "Wird unterschrieben..." },
  questions: { en: "Questions?", de: "Fragen?" },
} as const;

function useLang() {
  const [lang, setLang] = useState<"en" | "de">("en");
  useEffect(() => {
    if (typeof window !== "undefined" && navigator.language?.startsWith("de")) setLang("de");
  }, []);
  const t = useCallback((key: keyof typeof T) => T[key][lang], [lang]);
  return { t, lang, setLang };
}

export default function ESignatureDocumentPage() {
  const params = useParams();
  const router = useRouter();
  const token = params.token as string;
  const { t, lang, setLang } = useLang();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [documentHtml, setDocumentHtml] = useState<string>("");
  const [leadInfo, setLeadInfo] = useState<LeadInfo | null>(null);
  const [signing, setSigning] = useState(false);
  const [signed, setSigned] = useState(false);
  const [signedAt, setSignedAt] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasSignature, setHasSignature] = useState(false);
  const [signerName, setSignerName] = useState("");

  // ========================= START: Müşteri e-signature akış context'i (brand adımlarında müşteri devamı) =========================
  const persistCustomerFlowContext = useCallback((email?: string) => {
    if (typeof window === "undefined") return;
    const cleanEmail = (email || "").trim();
    try {
      sessionStorage.setItem("customerFlowAuthorized", "true");
      localStorage.setItem("customerFlowAuthorized", "true");
      if (cleanEmail) {
        sessionStorage.setItem("customerEmail", cleanEmail);
        localStorage.setItem("customerEmail", cleanEmail);
        // Brand/Register adımlarında userEmail bu müşteri email'i olsun
        sessionStorage.setItem("userEmail", cleanEmail);
        localStorage.setItem("userEmail", cleanEmail);
      }
    } catch (e) {
      console.warn("Could not persist customer flow context:", e);
    }
  }, []);
  // ========================= END: Müşteri e-signature akış context'i (brand adımlarında müşteri devamı) =========================

  // Diğer sayfalardaki gibi sessionStorage/localStorage'dan email al (test token için)
  const getStoredEmail = useCallback((): string | null => {
    if (typeof window === "undefined") return null;
    const sessionEmail = sessionStorage.getItem("userEmail");
    if (sessionEmail) return sessionEmail;
    try {
      const ref = sessionStorage.getItem("registrationReference");
      if (ref) {
        const parsed = JSON.parse(ref);
        if (parsed?.email) return parsed.email;
      }
    } catch { }
    return localStorage.getItem("userEmail");
  }, []);

  // Load document
  useEffect(() => {
    const fetchDocument = async () => {
      if (!token) {
        setError(`${T.tokenNotFound.en} (${T.tokenNotFound.de})`);
        setLoading(false);
        return;
      }

      try {
        const url =
          token === "test" || token === "dev"
            ? `/api/e-signature/get-document?token=${encodeURIComponent(token)}${getStoredEmail() ? `&email=${encodeURIComponent(getStoredEmail()!)}` : ""}`
            : `/api/e-signature/get-document?token=${encodeURIComponent(token)}`;
        const res = await fetch(url);
        const data = await res.json();

        if (!res.ok) {
          if (res.status === 409) {
            setSigned(true);
            setSignedAt(data.signedAt);
            // ========================= START: Zaten imzalı linkte müşteri akış context'ini koru =========================
            persistCustomerFlowContext(getStoredEmail() || undefined);
            // ========================= END: Zaten imzalı linkte müşteri akış context'ini koru =========================
            setError(null);
          } else if (res.status === 410) {
            setError(`${T.linkExpired.en} (${T.linkExpired.de})`);
          } else if (res.status === 404) {
            setError(`${T.invalidLink.en} (${T.invalidLink.de})`);
          } else {
            setError(data.error || `${T.errorLoading.en} (${T.errorLoading.de})`);
          }
          setLoading(false);
          return;
        }

        setDocumentHtml(data.document);
        setLeadInfo(data.lead);
        setSignerName(data.lead?.companyName || "");
        // ========================= START: E-signature linkten gelen müşteriyi aktif akış kullanıcısı olarak işaretle =========================
        persistCustomerFlowContext(data.lead?.email);
        // ========================= END: E-signature linkten gelen müşteriyi aktif akış kullanıcısı olarak işaretle =========================
        setError(null);
      } catch (e: any) {
        console.error("Error fetching document:", e);
        setError(`${T.errorLoading.en} (${T.errorLoading.de})`);
      } finally {
        setLoading(false);
      }
    };

    fetchDocument();
  }, [token, getStoredEmail, persistCustomerFlowContext]);

  // Canvas başlatma
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Canvas boyutunu ayarla
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * window.devicePixelRatio;
    canvas.height = rect.height * window.devicePixelRatio;
    ctx.scale(window.devicePixelRatio, window.devicePixelRatio);

    // Başlangıç ayarları
    ctx.strokeStyle = "#000000";
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
  }, [loading, signed]);

  // Çizim fonksiyonları
  const getCoordinates = useCallback((e: React.MouseEvent | React.TouchEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };

    const rect = canvas.getBoundingClientRect();

    if ("touches" in e) {
      return {
        x: e.touches[0].clientX - rect.left,
        y: e.touches[0].clientY - rect.top
      };
    }

    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top
    };
  }, []);

  const startDrawing = useCallback((e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault();
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!ctx) return;

    const { x, y } = getCoordinates(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    setIsDrawing(true);
  }, [getCoordinates]);

  const draw = useCallback((e: React.MouseEvent | React.TouchEvent) => {
    if (!isDrawing) return;
    e.preventDefault();

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!ctx) return;

    const { x, y } = getCoordinates(e);
    ctx.lineTo(x, y);
    ctx.stroke();
    setHasSignature(true);
  }, [isDrawing, getCoordinates]);

  const stopDrawing = useCallback(() => {
    setIsDrawing(false);
  }, []);

  const clearSignature = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!ctx || !canvas) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasSignature(false);
  };

  const getSignatureData = (): string | null => {
    const canvas = canvasRef.current;
    if (!canvas || !hasSignature) return null;
    return canvas.toDataURL("image/png");
  };

  // Save signature
  const handleSignDocument = async () => {
    const signatureData = getSignatureData();

    if (!signatureData) {
      alert(`${T.pleaseSignFirst.en} / ${T.pleaseSignFirst.de}`);
      return;
    }

    if (!signerName.trim()) {
      alert(`${T.pleaseEnterName.en} / ${T.pleaseEnterName.de}`);
      return;
    }

    setSigning(true);

    try {
      const payload: { token: string; signatureData: string; signerName: string; email?: string; documentHtml?: string } = {
        token,
        signatureData,
        signerName: signerName.trim(),
        documentHtml: documentHtml || undefined,
      };
      if (token === "test" || token === "dev") {
        const storedEmail = getStoredEmail();
        if (storedEmail) payload.email = storedEmail;
      }
      const res = await fetch("/api/e-signature/save-signature", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || `${T.signatureNotSaved.en} (${T.signatureNotSaved.de})`);
      }

      setSigned(true);
      setSignedAt(data.signedAt);
      // ========================= START: İmza sonrası müşteri akışını brand adımları için kesinleştir =========================
      persistCustomerFlowContext(leadInfo?.email);
      // ========================= END: İmza sonrası müşteri akışını brand adımları için kesinleştir =========================

      // Redirect to brand registration after successful signature
      alert(`${T.documentSigned.en} / ${T.documentSigned.de}`);
      router.push("/brand-register/brand-selection");
    } catch (e: any) {
      console.error("Error saving signature:", e);
      alert(e.message || `${T.errorSaving.en} / ${T.errorSaving.de}`);
    } finally {
      setSigning(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="w-12 h-12 text-green-600 animate-spin mx-auto mb-4" />
          <p className="text-gray-600">{t("loading")}</p>
          <p className="text-sm text-gray-500 mt-1">{t("loading") === T.loading.en ? T.loading.de : T.loading.en}</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <Card className="max-w-md w-full">
          <CardContent className="p-8 text-center">
            <XCircle className="w-16 h-16 text-red-500 mx-auto mb-4" />
            <h1 className="text-xl font-bold text-gray-900 mb-2">{t("error")}</h1>
            <p className="text-gray-600 mb-6">{error}</p>
            <Button onClick={() => router.push("/")} variant="outline">
              {t("backToHome")}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (signed) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <Card className="max-w-md w-full">
          <CardContent className="p-8 text-center">
            <CheckCircle className="w-16 h-16 text-green-500 mx-auto mb-4" />
            <h1 className="text-xl font-bold text-gray-900 mb-2">{t("documentSignedTitle")}</h1>
            <p className="text-gray-600 mb-2">{t("documentSignedDesc")}</p>
            {signedAt && (
              <p className="text-sm text-gray-500 mb-6">
                {t("signedAt")}: {new Date(signedAt).toLocaleString("de-DE")}
              </p>
            )}
            <Button onClick={() => router.push("/brand-register/brand-selection")} className="bg-green-600 hover:bg-green-700">
              {T.continueToBrands[lang]}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-100">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-green-600 rounded-lg flex items-center justify-center">
                <span className="text-white font-bold">CC</span>
              </div>
              <div>
                <h1 className="font-semibold text-gray-900">{t("eSignature")}</h1>
                <p className="text-sm text-gray-500">Mitgliedsvertrag – {leadInfo?.companyName}</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-sm text-gray-500">{t("awaitingSignature")}</span>
              <div className="flex rounded-lg border border-gray-200 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setLang("en")}
                  className={`px-2 py-1 text-xs font-medium ${lang === "en" ? "bg-green-600 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}
                >
                  EN
                </button>
                <button
                  type="button"
                  onClick={() => setLang("de")}
                  className={`px-2 py-1 text-xs font-medium ${lang === "de" ? "bg-green-600 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}
                >
                  DE
                </button>
              </div>
              <PenTool className="w-5 h-5 text-gray-400" />
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-5xl mx-auto px-4 py-8">
        {/* Bilgi Banner */}
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
          <p className="text-sm text-blue-800">
            <strong>{t("info")}:</strong> {t("infoBanner")}
          </p>
        </div>

        {/* Document Content */}
        <Card className="mb-8">
          <CardContent className="p-0">
            <div
              className="prose max-w-none p-8 bg-white"
              dangerouslySetInnerHTML={{ __html: documentHtml }}
            />
          </CardContent>
        </Card>

        {/* Signature Section */}
        <Card className="border-2 border-green-200">
          <CardContent className="p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <PenTool className="w-5 h-5 text-green-600" />
              {t("signatureArea")}
            </h2>

            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                {t("signerNameLabel")}
              </label>
              <input
                type="text"
                value={signerName}
                onChange={(e) => setSignerName(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                placeholder={t("signerPlaceholder")}
              />
            </div>

            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                {t("yourSignature")}
              </label>
              <div className="relative border-2 border-dashed border-gray-300 rounded-lg bg-white">
                <canvas
                  ref={canvasRef}
                  className="w-full h-40 cursor-crosshair touch-none"
                  onMouseDown={startDrawing}
                  onMouseMove={draw}
                  onMouseUp={stopDrawing}
                  onMouseLeave={stopDrawing}
                  onTouchStart={startDrawing}
                  onTouchMove={draw}
                  onTouchEnd={stopDrawing}
                />
                {!hasSignature && (
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <p className="text-gray-400 text-sm">{t("drawHere")}</p>
                  </div>
                )}
              </div>
              <div className="flex justify-end mt-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={clearSignature}
                  disabled={!hasSignature}
                  className="flex items-center gap-1"
                >
                  <Eraser className="w-4 h-4" />
                  {t("clear")}
                </Button>
              </div>
            </div>

            <p className="text-xs text-gray-500 mb-6">{t("legalNote")}</p>

            <div className="flex justify-center">
              <Button
                onClick={handleSignDocument}
                disabled={!hasSignature || !signerName.trim() || signing}
                className="bg-green-600 hover:bg-green-700 text-white px-8 py-3 text-lg font-semibold"
              >
                {signing ? (
                  <>
                    <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                    {t("signing")}
                  </>
                ) : (
                  <>
                    <CheckCircle className="w-5 h-5 mr-2" />
                    {t("signDocument")}
                  </>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Footer Info */}
        <div className="mt-6 text-center text-sm text-gray-500">
          <p>CC Culinary Collective GmbH – Hohenzollerndamm 58, 14199 Berlin</p>
          <p className="mt-1">
            {t("questions")}: <a href="mailto:info@ccculinary.de" className="text-green-600 hover:underline">info@ccculinary.de</a>
          </p>
        </div>
      </div>
    </div>
  );
}
