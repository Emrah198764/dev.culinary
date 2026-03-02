"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useRegistration } from "@/contexts/RegistrationContext";
import ProgressBar from "@/components/ProgressBar";
import RegisterButton from "@/components/RegisterButton";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import ThemeToggle from "@/components/ThemeToggle";
import { useLanguage } from "@/contexts/LanguageContext";
import DocumentScanningLoader from "@/components/DocumentScanningLoader";

interface FileWithPreview extends File {
  preview?: string;
  isAlreadyUploaded?: boolean;
}

interface CompanyType {
  id: string;
  name: string;
  description: string;
  isActive: boolean;
}

interface RequiredDocument {
  id: string;
  documentName: string;
  documentType: string;
  isRequired: boolean;
  maxFiles: number;
  allowedFileTypes: string;
  isDateField: boolean;
  dateFieldLabel: string;
}

interface DocumentData {
  files?: FileWithPreview[];
  date?: string;
}

export default function RegistrationDocumentsPage() {
  const router = useRouter();
  const { t } = useLanguage();
  const { formData, updateFormData, goToStep } = useRegistration();
  const [companyTypes, setCompanyTypes] = useState<CompanyType[]>([]);
  const [selectedCompanyType, setSelectedCompanyType] = useState("");
  const [requiredDocuments, setRequiredDocuments] = useState<RequiredDocument[]>([]);
  const [documentData, setDocumentData] = useState<Record<string, DocumentData>>({});
  const [loadingCompanyTypes, setLoadingCompanyTypes] = useState(false);
  const [loadingDocuments, setLoadingDocuments] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [parsingPdf, setParsingPdf] = useState(false);
  const [validatingDocuments, setValidatingDocuments] = useState<Record<string, boolean>>({});
  const [documentValidationErrors, setDocumentValidationErrors] = useState<Record<string, string>>({});
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [activeCameraDocId, setActiveCameraDocId] = useState<string>("");
  const [cameraError, setCameraError] = useState<string>("");
  const errorText =
    typeof error === "string" ? error : (error as any)?.message || JSON.stringify(error);

  const fileInputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const hasLoadedCompanyTypes = useRef(false);

  // Company type'ları ERPNext'ten çek
  const fetchCompanyTypes = useCallback(async () => {
    if (hasLoadedCompanyTypes.current) return;

    setLoadingCompanyTypes(true);
    setError("");

    try {
      const res = await fetch("/api/erp/get-company-types");
      const data = await res.json();
      console.log("Company Types API response:", data);

      if (data.success && data.companyTypes) {
        console.log(`Loaded ${data.companyTypes.length} company types`);
        setCompanyTypes(data.companyTypes);
        hasLoadedCompanyTypes.current = true;
      } else {
        console.error("Company Types API error or invalid format:", data);
        if (data.error) {
          console.error("Error message:", data.error);
        }
        if (data.debug) {
          console.error("Debug info:", data.debug);
        }
        setError(data.error || "Failed to load company types");
      }
    } catch (error: any) {
      console.error("Error fetching company types:", error);
      setError("Failed to load company types. Please try again.");
    } finally {
      setLoadingCompanyTypes(false);
    }
  }, []);

  // Seçilen company type için gerekli belgeleri çek
  const fetchRequiredDocuments = useCallback(async (companyTypeName: string) => {
    if (!companyTypeName) {
      setRequiredDocuments([]);
      setDocumentData({});
      return;
    }

    setLoadingDocuments(true);
    setError("");

    try {
      const res = await fetch(`/api/erp/get-required-documents?companyType=${encodeURIComponent(companyTypeName)}`);
      const data = await res.json();

      if (data.success && data.requiredDocuments) {
        setRequiredDocuments(data.requiredDocuments);

        // Her belge için boş state oluştur
        const initialDocumentData: Record<string, DocumentData> = {};
        data.requiredDocuments.forEach((doc: RequiredDocument) => {
          if (doc.isDateField) {
            initialDocumentData[doc.id] = { date: "" };
          } else {
            initialDocumentData[doc.id] = { files: [] };
          }
        });

        // sessionStorage'dan önceki yükleme durumunu geri yükle
        try {
          const saved = sessionStorage.getItem("registrationDocumentState");
          if (saved) {
            const savedState = JSON.parse(saved);
            if (savedState.companyType === companyTypeName && savedState.docData) {
              data.requiredDocuments.forEach((doc: RequiredDocument) => {
                const savedDoc = savedState.docData[doc.id];
                if (!savedDoc) return;
                if (savedDoc.files && savedDoc.files.length > 0) {
                  const restoredFiles: FileWithPreview[] = savedDoc.files.map(
                    (f: { name: string; type: string }) => {
                      const blob = new Blob([], { type: f.type });
                      const file = new File([blob], f.name, { type: f.type });
                      return Object.assign(file, { isAlreadyUploaded: true }) as FileWithPreview;
                    }
                  );
                  initialDocumentData[doc.id] = { files: restoredFiles, date: savedDoc.date || "" };
                } else if (savedDoc.date) {
                  initialDocumentData[doc.id] = { date: savedDoc.date };
                }
              });
            }
          }
        } catch (e) {
          console.error("Error restoring doc state from session:", e);
        }

        setDocumentData(initialDocumentData);

      } else {
        setError(data.error || "Failed to load required documents");
        setRequiredDocuments([]);
      }
    } catch (error: any) {
      console.error("Error fetching required documents:", error);
      setError("Failed to load required documents. Please try again.");
      setRequiredDocuments([]);
    } finally {
      setLoadingDocuments(false);
    }
  }, []);

  // Company type değiştiğinde belgeleri çek
  useEffect(() => {
    if (selectedCompanyType) {
      fetchRequiredDocuments(selectedCompanyType);
    } else {
      setRequiredDocuments([]);
      setDocumentData({});
    }
  }, [selectedCompanyType, fetchRequiredDocuments]);

  // Mevcut Lead'den company type'ı yükle
  const loadDocumentsInfo = useCallback(async () => {
    let userEmail = "";
    if (typeof window !== "undefined") {
      const sessionEmail = sessionStorage.getItem("userEmail");
      if (sessionEmail) {
        userEmail = sessionEmail;
      } else {
        const initialData = localStorage.getItem("initialRegistrationData");
        if (initialData) {
          try {
            const parsed = JSON.parse(initialData);
            userEmail = parsed.email || "";
          } catch (error) {
            console.error("Error parsing initial data:", error);
          }
        }
      }
      if (!userEmail) {
        const localEmail = localStorage.getItem("userEmail");
        if (localEmail) userEmail = localEmail;
      }
    }

    if (!userEmail) {
      return;
    }

    try {
      const res = await fetch("/api/erp/get-lead", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email: userEmail }),
      });

      const data = await res.json();

      if (data.success && data.lead) {
        const lead = data.lead;

        // Type of Company
        if (lead.custom_company_type) {
          setSelectedCompanyType(lead.custom_company_type);
        }
      }
    } catch (error) {
      console.error("Error loading documents info:", error);
    }
  }, []);

  useEffect(() => {
    if (formData.currentStep !== 1) {
      goToStep(1);
    }

    // Company type'ları yükle
    fetchCompanyTypes();

    // Mevcut Lead'den bilgileri yükle
    loadDocumentsInfo();
  }, [formData.currentStep, goToStep, fetchCompanyTypes, loadDocumentsInfo]);

  const handleFileSelect = async (
    files: FileList | null,
    documentId: string,
    maxFiles: number = 5
  ) => {
    if (!files) return;

    const fileArray = Array.from(files);
    const validFiles = fileArray.filter((file) => {
      const isValidSize = file.size <= 5 * 1024 * 1024; // 5MB
      const isValidFormat = ["image/jpeg", "image/jpg", "image/png", "application/pdf"].includes(file.type);
      return isValidSize && isValidFormat;
    });

    // Önce dosyaları ekle
    setDocumentData((prev) => {
      const currentFiles = prev[documentId]?.files || [];
      const combined = [...currentFiles, ...validFiles];
      return {
        ...prev,
        [documentId]: {
          ...prev[documentId],
          files: combined.slice(0, maxFiles),
        },
      };
    });

    // Belge adını bul
    const document = requiredDocuments.find((doc) => doc.id === documentId);
    if (!document) return;

    // const enableDocumentValidation = true;
    const enableDocumentValidation = false;
    if (!enableDocumentValidation) {
      // Local test modunda içerik doğrulamasını atla
      return;
    }

    // Yeni yüklenen her dosya için doğrulama yap
    for (const file of validFiles) {
      setValidatingDocuments((prev) => ({
        ...prev,
        [`${documentId}_${file.name}`]: true,
      }));

      try {
        const formData = new FormData();
        formData.append("file", file);
        formData.append("documentName", document.documentName);

        const res = await fetch("/api/documents/validate-content", {
          method: "POST",
          body: formData,
        });

        const data = await res.json();

        if (!data.isValid) {
          // Belge doğru değilse uyarı göster
          let errorMessage = data.message || t("register.documents.notExpectedType");

          // Farkları ekle
          if (data.differences && Array.isArray(data.differences) && data.differences.length > 0) {
            errorMessage += "\n\n" + t("register.documents.detectedDifferences") + "\n" + data.differences.map((diff: string, idx: number) => `${idx + 1}. ${diff}`).join("\n");
          } else if (data.reason) {
            errorMessage += `\n\nDetails: ${data.reason}`;
          }

          if (data.hasReference) {
            errorMessage += "\n\n" + t("register.documents.comparedWithReference");
          }

          setDocumentValidationErrors((prev) => ({
            ...prev,
            [`${documentId}_${file.name}`]: errorMessage,
          }));

          // Kullanıcıya uyarı göster
          alert(`⚠️ WARNING: ${file.name}\n\n${errorMessage}\n\n${t("register.documents.uploadCorrectDoc")}`);
        } else {
          // Doğru belgeyse hata mesajını temizle
          setDocumentValidationErrors((prev) => {
            const newErrors = { ...prev };
            delete newErrors[`${documentId}_${file.name}`];
            return newErrors;
          });
        }
      } catch (error: any) {
        console.error("Document validation error:", error);
        // Hata olsa bile devam et, sadece logla
      } finally {
        setValidatingDocuments((prev) => {
          const newValidating = { ...prev };
          delete newValidating[`${documentId}_${file.name}`];
          return newValidating;
        });
      }
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDrop = async (
    e: React.DragEvent,
    documentId: string,
    maxFiles: number = 5
  ) => {
    e.preventDefault();
    e.stopPropagation();
    await handleFileSelect(e.dataTransfer.files, documentId, maxFiles);
  };

  const handleFileInputClick = (documentId: string) => {
    fileInputRefs.current[documentId]?.click();
  };

  const openCamera = async (documentId: string) => {
    setCameraError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } },
      });
      streamRef.current = stream;
      setActiveCameraDocId(documentId);
      setIsCameraOpen(true);
      // Video elemanı mount olduktan sonra stream'i bağla
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play();
        }
      }, 150);
    } catch (err: any) {
      console.error("Camera error:", err);
      if (err.name === "NotAllowedError") {
        setCameraError("Kamera erişimi reddedildi. Lütfen tarayıcı ayarlarından kamera iznini verin.");
      } else if (err.name === "NotFoundError") {
        setCameraError("Kamera bulunamadı. Lütfen cihazınızda kamera olduğundan emin olun.");
      } else {
        setCameraError("Kamera açılamadı: " + err.message);
      }
    }
  };

  const capturePhoto = () => {
    if (!videoRef.current) return;
    const canvas = document.createElement("canvas");
    canvas.width = videoRef.current.videoWidth;
    canvas.height = videoRef.current.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(videoRef.current, 0, 0);
    canvas.toBlob((blob) => {
      if (!blob) return;
      const fileName = `camera_photo_${Date.now()}.jpg`;
      const file = new File([blob], fileName, { type: "image/jpeg" });
      const dataTransfer = new DataTransfer();
      dataTransfer.items.add(file);
      handleFileSelect(dataTransfer.files, activeCameraDocId);
      closeCamera();
    }, "image/jpeg", 0.92);
  };

  const closeCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsCameraOpen(false);
    setActiveCameraDocId("");
    setCameraError("");
  };

  const removeFile = (documentId: string, index: number) => {
    setDocumentData((prev) => {
      const currentFiles = prev[documentId]?.files || [];
      return {
        ...prev,
        [documentId]: {
          ...prev[documentId],
          files: currentFiles.filter((_, i) => i !== index),
        },
      };
    });
  };

  const handleDateChange = (documentId: string, date: string) => {
    setDocumentData((prev) => ({
      ...prev,
      [documentId]: {
        ...prev[documentId],
        date: date,
      },
    }));
  };

  const handleBack = () => {
    // İlk sayfa olduğu için login sayfasına dön
    router.push("/");
  };

  // Önceki sayfalardaki bilgilerin tamamlanıp tamamlanmadığını kontrol et
  const validatePreviousSteps = async (userEmail: string): Promise<{ isValid: boolean; missingFields: string[] }> => {
    try {
      const res = await fetch("/api/erp/get-lead", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email: userEmail }),
      });

      const data = await res.json();
      if (!data.success || !data.lead) {
        return { isValid: false, missingFields: ["Lead not found. Please complete registration from the beginning."] };
      }

      const lead = data.lead;
      const missingFields: string[] = [];

      // Debug: Lead bilgilerini logla
      console.log("Validation - Lead data:", {
        company_name: lead.company_name,
        address_line1: lead.address_line1,
        city: lead.city,
        country: lead.country,
        pincode: lead.pincode,
        custom_tax_id: lead.custom_tax_id,
        custom_account_holder: lead.custom_account_holder,
        custom_iban: lead.custom_iban,
        custom_bic: lead.custom_bic,
        custom_selected_services: lead.custom_selected_services,
      });

      // NOT: Company Information ve Payment Information sayfaları henüz gelinmedi
      // Bu sayfalar Registration Documents'tan SONRA geliyor (3. ve 4. sayfalar)
      // Bu yüzden bu alanları kontrol etmiyoruz
      // PDF'den okunan bilgiler Company Information sayfasına yüklenecek

      // Sadece önceki sayfalardaki (Services - 1. sayfa) alanları kontrol et

      // Step 1: Services kontrolü (1. sayfa - Registration Documents'tan ÖNCE)
      let hasServices = false;

      // Yöntem 1: Child table kontrolü
      if (lead.services && Array.isArray(lead.services) && lead.services.length > 0) {
        hasServices = true;
      }

      // Yöntem 2: custom_selected_services field'ı kontrolü (JSON array)
      if (!hasServices && lead.custom_selected_services) {
        try {
          const services = typeof lead.custom_selected_services === 'string'
            ? JSON.parse(lead.custom_selected_services)
            : lead.custom_selected_services;

          if (Array.isArray(services) && services.length > 0) {
            hasServices = true;
          }
        } catch (e) {
          // JSON parse hatası, virgülle ayrılmış string olabilir
          const servicesStr = String(lead.custom_selected_services).trim();
          if (servicesStr && servicesStr !== "[]" && servicesStr !== "") {
            const servicesList = servicesStr.split(",").filter(s => s.trim());
            if (servicesList.length > 0) {
              hasServices = true;
            }
          }
        }
      }

      // Eğer Lead'de yoksa, localStorage'dan kontrol et
      if (!hasServices) {
        try {
          const storedServices = localStorage.getItem("selectedServices");
          if (storedServices) {
            const services = JSON.parse(storedServices);
            if (Array.isArray(services) && services.length > 0) {
              hasServices = true;
              console.log("✅ Services found in localStorage:", services.length);
            }
          }
        } catch (e) {
          console.error("Error parsing localStorage services:", e);
        }
      }

      // Servis seçimi OPSIYONEL - zorunlu değil
      if (!hasServices) {
        console.warn("⚠️ No services selected - this is optional");
        // missingFields.push("At least one Service (Services page)"); // KALDIRILDI - zorunlu değil
      }

      return {
        isValid: missingFields.length === 0,
        missingFields,
      };
    } catch (error) {
      console.error("Error validating previous steps:", error);
      return { isValid: false, missingFields: ["Could not validate previous steps. Please try again."] };
    }
  };

  const handleNext = async () => {
    // Validation (temporarily disabled)
    // if (!selectedCompanyType) {
    //   setError(t("register.documents.selectCompanyType"));
    //   alert(t("register.documents.selectCompanyType"));
    //   return;
    // }

    // Her required document için validation (temporarily disabled)
    // const missingDocuments: string[] = [];
    // for (const doc of requiredDocuments) {
    //   if (doc.isRequired) {
    //     if (doc.isDateField) {
    //       if (!documentData[doc.id]?.date) {
    //         missingDocuments.push(doc.documentName);
    //       }
    //     } else {
    //       if (!documentData[doc.id]?.files || documentData[doc.id].files!.length === 0) {
    //         missingDocuments.push(doc.documentName);
    //       }
    //     }
    //   }
    // }
    const missingDocuments: string[] = [];

    if (missingDocuments.length > 0) {
      const errorMessage = `${t("register.documents.uploadRequiredDocs")}\n\n${missingDocuments.map((doc, index) => `${index + 1}. ${doc}`).join("\n")}\n\n${t("register.documents.allRequiredDocs")}`;
      setError(errorMessage);
      alert(errorMessage);
      return;
    }

    // Loading state'i aktif et
    setSubmitting(true);
    setError("");

    // Get user email
    let userEmail = "";
    if (typeof window !== "undefined") {
      const sessionEmail = sessionStorage.getItem("userEmail");
      if (sessionEmail) {
        userEmail = sessionEmail;
      } else {
        const initialData = localStorage.getItem("initialRegistrationData");
        if (initialData) {
          try {
            const parsed = JSON.parse(initialData);
            userEmail = parsed.email || "";
          } catch (error) {
            console.error("Error parsing initial data:", error);
          }
        }
      }
      if (!userEmail) {
        const localEmail = localStorage.getItem("userEmail");
        if (localEmail) userEmail = localEmail;
      }
    }

    if (!userEmail) {
      alert(t("register.documents.userEmailNotFound"));
      setSubmitting(false);
      return;
    }

    // Business Registration belgesine yüklenen PDF'i ÖNCE oku (eğer varsa)
    const businessRegistrationDoc = requiredDocuments.find(
      (doc) => doc.documentName.toLowerCase().includes("business registration")
    );

    if (businessRegistrationDoc && documentData[businessRegistrationDoc.id]?.files && documentData[businessRegistrationDoc.id].files!.length > 0) {
      const pdfFile = documentData[businessRegistrationDoc.id].files![0];

      // PDF dosyası mı kontrol et
      if (pdfFile.type === "application/pdf" || pdfFile.name.toLowerCase().endsWith(".pdf")) {
        setParsingPdf(true);
        try {
          const pdfFormData = new FormData();
          pdfFormData.append("file", pdfFile);
          pdfFormData.append("companyTypeId", selectedCompanyType);

          const parseRes = await fetch("/api/openai/parse-pdf", {
            method: "POST",
            body: pdfFormData,
          });

          const parseData = await parseRes.json();

          console.log("📄 PDF Parse Response:", parseData);

          if (parseData.success && parseData.companyInfo) {
            // Okunan bilgileri localStorage'a kaydet
            if (typeof window !== "undefined") {
              localStorage.setItem("parsedCompanyInfo", JSON.stringify(parseData.companyInfo));
              console.log("✅ Parsed company info saved to localStorage:", parseData.companyInfo);

              // Kullanıcıya bilgi ver
              const extractedFields = [];
              if (parseData.companyInfo.companyName) extractedFields.push("Company Name");
              if (parseData.companyInfo.vatIdentificationNumber) extractedFields.push("VAT Number");
              if (parseData.companyInfo.taxIdNumber) extractedFields.push("Tax ID");
              if (parseData.companyInfo.street || parseData.companyInfo.city) extractedFields.push("Address");

              if (extractedFields.length > 0) {
                alert(`✅ ${t("register.documents.pdfReadSuccess")}\n\n${t("register.documents.pdfReadSuccessInfo")}\n${extractedFields.join(", ")}`);
              }
            }

            // NOT: PDF'den okunan bilgiler sadece localStorage'a kaydedilir
            // Lead'e kaydetme işlemi Company Information sayfasında submit'e basınca yapılır
            // Bu sayede adres ve contact'lar erken oluşturulmaz
            console.log("📋 Company info saved to localStorage only (will be saved to Lead on Company Information submit)");
          } else {
            console.error("❌ PDF parse failed or no company info:", parseData);
            if (parseData.error) {
              console.error("Parse error details:", parseData.error);

              // User-friendly error message
              let errorMessage = "⚠️ " + t("register.documents.pdfReadError") + "\n\n";

              if (parseData.suggestion) {
                errorMessage += parseData.suggestion + "\n\n";
              } else {
                errorMessage += t("register.documents.pdfImageBased") + "\n\n";
              }

              errorMessage += t("register.documents.pdfReadErrorManual");

              alert(errorMessage);
            } else {
              alert("⚠️ " + t("register.documents.pdfExtractError") + "\n\n" + t("register.documents.pdfReadErrorManual"));
            }
          }
        } catch (parseError) {
          console.error("❌ PDF parse error:", parseError);
          // Hata olsa bile devam et, kullanıcı manuel doldurabilir
        } finally {
          setParsingPdf(false);
        }
      }
    }

    // NOT: Validation'ı kaldırdık çünkü Company Information ve Payment Information sayfaları henüz gelinmedi
    // Bu sayfalar Registration Documents'tan SONRA geliyor
    // PDF'den okunan bilgiler Company Information sayfasına yüklenecek

    try {
      // ========================= START: Lead create/update sadece Company Information adımında yapılsın =========================
      // Amaç: Sales login email'i ile 1. adımda yanlış/ekstra Lead açılmasını engellemek.
      // Bu blok aktifken Registration Documents adımında ERP'ye update-lead çağrısı yapılmaz.
      // Belgeler sessionStorage'da tutulur; Lead create/update Company Information submit'inde tek noktadan yapılır.
      const saveLeadInRegistrationDocumentsStep = false;
      if (!saveLeadInRegistrationDocumentsStep) {
        try {
          const docMeta: Record<string, { files?: { name: string; type: string }[]; date?: string }> = {};
          Object.keys(documentData).forEach((docId) => {
            const doc = documentData[docId];
            if (doc.files && doc.files.length > 0) {
              docMeta[docId] = {
                files: doc.files.map((f) => ({ name: f.name, type: f.type || "application/octet-stream" })),
                date: doc.date,
              };
            } else if (doc.date) {
              docMeta[docId] = { date: doc.date };
            }
          });
          const selectedCompany = companyTypes.find(ct => ct.id === selectedCompanyType);

          sessionStorage.setItem(
            "registrationDocumentState",
            JSON.stringify({
              companyType: selectedCompanyType,
              companyTypeName: selectedCompany?.name || "",
              docData: docMeta
            })
          );
        } catch (e) {
          console.error("Error saving doc state to session:", e);
        }

        setError("");
        goToStep(2);
        router.push("/register/company-information");
        setSubmitting(false);
        return;
      }
      // ========================= END: Lead create/update sadece Company Information adımında yapılsın =========================

      // File'ları FormData ile göndermek için hazırla
      const formDataToSend = new FormData();
      formDataToSend.append("email", userEmail);

      // documentData'dan File objelerini çıkar, sadece metadata'yı gönder
      const serializableDocumentData: Record<string, { files?: { name: string }[]; date?: string }> = {};
      Object.keys(documentData).forEach((docId) => {
        const doc = documentData[docId];
        if (doc.files && doc.files.length > 0) {
          serializableDocumentData[docId] = {
            files: doc.files.map(file => ({ name: file.name })),
            date: doc.date,
          };
        } else if (doc.date) {
          serializableDocumentData[docId] = {
            date: doc.date,
          };
        }
      });

      const selectedCompany = companyTypes.find(ct => ct.id === selectedCompanyType);
      formDataToSend.append("documents", JSON.stringify({
        typeOfCompany: selectedCompanyType,
        typeOfCompanyName: selectedCompany?.name || "",
        documentData: serializableDocumentData,
        isCompleted: false, // Henüz tamamlanmadı, son sayfada tamamlanacak
      }));

      // Her belge için file'ları ekle (zaten yüklenmiş olanları atla)
      Object.keys(documentData).forEach((docId) => {
        const doc = documentData[docId];
        if (doc.files && doc.files.length > 0) {
          let fileIndex = 0;
          doc.files.forEach((file) => {
            if (!file.isAlreadyUploaded) {
              formDataToSend.append(`document_${docId}_${fileIndex}`, file);
              fileIndex++;
            }
          });
        }
        if (doc.date) {
          formDataToSend.append(`document_${docId}_date`, doc.date);
        }
      });

      const res = await fetch("/api/erp/update-lead", {
        method: "POST",
        body: formDataToSend,
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({ error: "Server error" }));
        throw new Error(errorData.error || `HTTP ${res.status}`);
      }

      const data = await res.json();

      if (data.success) {
        // sessionStorage'a belge durumunu kaydet (geri dönüş için)
        try {
          const docMeta: Record<string, { files?: { name: string; type: string }[]; date?: string }> = {};
          Object.keys(documentData).forEach((docId) => {
            const doc = documentData[docId];
            if (doc.files && doc.files.length > 0) {
              docMeta[docId] = {
                files: doc.files.map((f) => ({ name: f.name, type: f.type || "application/octet-stream" })),
                date: doc.date,
              };
            } else if (doc.date) {
              docMeta[docId] = { date: doc.date };
            }
          });
          const selectedCompany = companyTypes.find(ct => ct.id === selectedCompanyType);
          sessionStorage.setItem(
            "registrationDocumentState",
            JSON.stringify({
              companyType: selectedCompanyType,
              companyTypeName: selectedCompany?.name || "",
              docData: docMeta
            })
          );
        } catch (e) {
          console.error("Error saving doc state to session:", e);
        }

        // Belgeler kaydedildi, company-information sayfasına git
        setError(""); // Clear any previous errors
        goToStep(2); // İkinci sayfa: Company Information
        router.push("/register/company-information");
      } else {
        console.error("Update lead error:", data);
        const errorMsg = data.error || t("register.documents.failedToSave");
        setError(errorMsg);
        alert(errorMsg);
      }
    } catch (error: any) {
      console.error("Error uploading documents:", error);
      console.error("Error details:", error.message, error.stack);
      const errorMessage = error.message || t("common.error");
      setError(errorMessage);
      alert(`${t("register.documents.failedToUpload")} ${errorMessage}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="portal-dark-ready min-h-screen bg-gray-50 px-4 py-12 sm:px-6 lg:px-8 relative">
      {/* ========================= START: Dark mode için sayfa kapsayıcı sınıfı eklendi ========================= */}
      {/* portal-dark-ready class bu sayfada dark override'ları aktive eder */}
      {/* ========================= END: Dark mode için sayfa kapsayıcı sınıfı eklendi ========================= */}
      {/* ========================= START: Register üst bar'a Theme Toggle eklendi ========================= */}
      {/* Language + Theme Switcher - Top Right */}
      <div className="absolute top-4 right-4 flex items-center gap-2">
        <ThemeToggle />
        <LanguageSwitcher />
      </div>
      {/* ========================= END: Register üst bar'a Theme Toggle eklendi ========================= */}

      <div className="max-w-4xl mx-auto">
        <Card className="border-gray-200 shadow-lg">
          <CardContent className="p-8">
            {/* Progress Bar */}
            <ProgressBar />

            {/* Section Title */}
            <div className="mb-8">
              <h1 className="text-2xl font-bold text-gray-900 mb-2">{t("register.documents.title")}</h1>
              <p className="text-sm text-gray-600">
                {t("register.documents.subtitle")}
              </p>
            </div>

            {errorText && (
              <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
                <div className="font-semibold mb-2">⚠️ {t("register.documents.pleaseComplete")}</div>
                <div className="whitespace-pre-line">{errorText}</div>
              </div>
            )}

            {/* PDF Parsing Loading */}
            {parsingPdf && <DocumentScanningLoader />}

            <form className="space-y-8" onSubmit={(e) => e.preventDefault()}>
              {/* Type of Company */}
              <div className="space-y-2">
                <Label htmlFor="companyType" className="text-sm font-semibold text-gray-700">
                  {/* {t("register.documents.typeOfCompany")} <span className="text-red-500">*</span> */}
                  {t("register.documents.typeOfCompany")}
                </Label>
                <select
                  id="companyType"
                  value={selectedCompanyType}
                  onChange={(e) => setSelectedCompanyType(e.target.value)}
                  disabled={loadingCompanyTypes}
                  className="w-full h-10 px-3 rounded-md border border-gray-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-green-500 disabled:bg-gray-100 disabled:cursor-not-allowed"
                >
                  <option value="">
                    {loadingCompanyTypes ? t("common.loading") : t("register.documents.select")}
                  </option>
                  {companyTypes.map((ct) => (
                    <option key={ct.id} value={ct.id}>
                      {ct.name}
                    </option>
                  ))}
                </select>
                {selectedCompanyType && companyTypes.find((ct) => ct.id === selectedCompanyType)?.description && (
                  <p className="text-xs text-gray-500 mt-1">
                    {companyTypes.find((ct) => ct.id === selectedCompanyType)?.description}
                  </p>
                )}
              </div>

              {/* Required Documents */}
              {loadingDocuments && (
                <div className="text-center py-4 text-gray-600">
                  {t("register.documents.loadingDocuments")}
                </div>
              )}

              {!loadingDocuments && requiredDocuments.length > 0 && (
                <div className="space-y-8">
                  {requiredDocuments.map((doc) => (
                    <div key={doc.id} className="space-y-4">
                      <div className="space-y-2">
                        <Label className="text-sm font-semibold text-gray-700">
                          {/* {doc.documentName} {doc.isRequired && <span className="text-red-500">*</span>} */}
                          {doc.documentName}
                        </Label>
                        {doc.isDateField ? (
                          // Date Field
                          <div className="space-y-2">
                            <Input
                              type="date"
                              value={documentData[doc.id]?.date || ""}
                              onChange={(e) => handleDateChange(doc.id, e.target.value)}
                              className="w-full h-10 px-3 rounded-md border border-gray-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
                              // required={doc.isRequired}
                              required={false}
                            />
                            <p className="text-xs text-gray-500">
                              {doc.dateFieldLabel}
                            </p>
                          </div>
                        ) : (
                          // File Upload Field
                          <>
                            <p
                              style={{
                                fontFamily: 'SF Pro Text',
                                fontWeight: 'normal',
                                fontSize: '13px',
                                lineHeight: '15px',
                                color: '#d4d8de',
                                letterSpacing: '0',
                              }}
                            >
                              {t("register.documents.multipleFiles").replace("{count}", String(doc.maxFiles))} {t("register.documents.allowedFormats")} {doc.allowedFileTypes}
                            </p>

                            <div
                              className="w-full max-w-2xl border-2 border-dashed border-green-500 rounded-lg text-center cursor-pointer hover:bg-green-50 transition-colors flex flex-col items-center justify-center py-8 px-4 min-h-[153px]"
                              onDragOver={handleDragOver}
                              onDrop={(e) => handleDrop(e, doc.id, doc.maxFiles)}
                              onClick={() => handleFileInputClick(doc.id)}
                            >
                              <p className="text-sm text-gray-600 mb-2">{t("register.documents.dragDrop")}</p>
                              <p className="text-sm text-gray-600 mb-4">{t("register.documents.dragDropOr")}</p>
                              <div className="flex flex-col items-center gap-2">
                                <div className="flex items-center gap-2">
                                  <Button
                                    type="button"
                                    variant="default"
                                    className="text-white hover:opacity-90"
                                    style={{
                                      backgroundColor: '#111827',
                                      borderRadius: '10px',
                                      minWidth: '90px',
                                      height: '28px',
                                      fontSize: '14px',
                                      padding: '0 12px',
                                    }}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleFileInputClick(doc.id);
                                    }}
                                  >
                                    {t("register.documents.upload")}
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="default"
                                    className="text-white hover:opacity-90 flex items-center gap-1"
                                    style={{
                                      backgroundColor: '#1a6b3a',
                                      borderRadius: '10px',
                                      minWidth: '90px',
                                      height: '28px',
                                      fontSize: '14px',
                                      padding: '0 12px',
                                    }}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      openCamera(doc.id);
                                    }}
                                  >
                                    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                      <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                                      <circle cx="12" cy="13" r="4" />
                                    </svg>
                                    {t("register.documents.camera") || "Kamera"}
                                  </Button>
                                </div>
                                <p className="text-xs" style={{ color: '#F4A023' }}>
                                  {t("register.documents.maxSizeWithFormats")} {doc.allowedFileTypes}.
                                </p>
                              </div>
                              <input
                                ref={(el) => {
                                  fileInputRefs.current[doc.id] = el;
                                }}
                                type="file"
                                multiple
                                accept=".pdf,.jpg,.jpeg,.png"
                                className="hidden"
                                onChange={(e) => handleFileSelect(e.target.files, doc.id, doc.maxFiles)}
                              />
                            </div>

                            {documentData[doc.id]?.files && documentData[doc.id].files!.length > 0 && (
                              <div className="w-full max-w-2xl space-y-2">
                                {documentData[doc.id].files!.map((file, index) => {
                                  const validationKey = `${doc.id}_${file.name}`;
                                  const isValidating = validatingDocuments[validationKey];
                                  const validationError = documentValidationErrors[validationKey];

                                  return (
                                    <div key={index} className="space-y-1">
                                      <div
                                        className={`w-full flex items-center justify-between gap-2 p-2 rounded border ${file.isAlreadyUploaded
                                          ? "bg-green-50 border-green-200"
                                          : validationError
                                            ? "bg-red-50 border-red-300"
                                            : "bg-gray-50 border-gray-200"
                                          }`}
                                      >
                                        <div className="flex items-center gap-2 flex-1 min-w-0">
                                          {file.isAlreadyUploaded ? (
                                            <span className="text-green-600 text-lg flex-shrink-0">✓</span>
                                          ) : isValidating ? (
                                            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600 flex-shrink-0" />
                                          ) : validationError ? (
                                            <span className="text-red-500 text-lg flex-shrink-0">⚠️</span>
                                          ) : (
                                            <span className="text-green-500 text-lg flex-shrink-0">✓</span>
                                          )}
                                          <span className="text-sm text-gray-700 truncate flex-1">{file.name}</span>
                                        </div>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            removeFile(doc.id, index);
                                            setDocumentValidationErrors((prev) => {
                                              const newErrors = { ...prev };
                                              delete newErrors[validationKey];
                                              return newErrors;
                                            });
                                          }}
                                          className="text-red-500 hover:text-red-700 text-sm flex-shrink-0"
                                        >
                                          {t("register.documents.remove")}
                                        </button>
                                      </div>
                                      {validationError && (
                                        <div className="p-3 bg-red-50 border border-red-300 rounded text-red-800 text-xs">
                                          <div className="font-semibold mb-1">⚠️ {t("register.documents.wrongFormat")}</div>
                                          <div className="whitespace-pre-line">{validationError}</div>
                                        </div>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {!loadingDocuments && selectedCompanyType && requiredDocuments.length === 0 && (
                <div className="text-center py-4 text-gray-600">
                  {t("register.documents.noDocumentsRequired")}
                </div>
              )}

              {/* Navigation Buttons */}
              <div className="flex justify-center gap-4 pt-6 border-t">
                <Button
                  type="button"
                  onClick={handleBack}
                  variant="outline"
                  className="px-8 h-[50px] text-base font-semibold border-gray-300 text-gray-700 hover:bg-gray-50"
                  style={{ width: "343px" }}
                >
                  {t("common.back")}
                </Button>
                {/* <RegisterButton type="button" onClick={handleNext} disabled={!selectedCompanyType || requiredDocuments.length === 0 || submitting || parsingPdf}> */}
                <RegisterButton type="button" onClick={handleNext} disabled={submitting || parsingPdf}>
                  {(parsingPdf || submitting) ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                      {t("common.loading")}
                    </>
                  ) : (
                    t("common.next")
                  )}
                </RegisterButton>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>

      {/* Kamera Modalı */}
      {isCameraOpen && (
        <div className="fixed inset-0 z-50 bg-black flex flex-col items-center justify-center">
          {/* Başlık */}
          <div className="absolute top-0 left-0 right-0 flex items-center justify-between px-4 py-3 bg-black bg-opacity-60">
            <span className="text-white font-semibold text-lg">📷 Fotoğraf Çek</span>
            <button
              onClick={closeCamera}
              className="text-white text-2xl leading-none hover:text-gray-300"
              aria-label="Kapat"
            >
              ✕
            </button>
          </div>

          {/* Video Akışı */}
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="w-full max-w-xl rounded-lg object-cover"
            style={{ maxHeight: "70vh" }}
          />

          {/* Alt Butonlar */}
          <div className="absolute bottom-8 flex gap-6 items-center">
            <button
              onClick={closeCamera}
              className="px-6 py-3 bg-gray-700 text-white rounded-full font-semibold hover:bg-gray-600 transition-colors"
            >
              İptal
            </button>
            <button
              onClick={capturePhoto}
              className="w-16 h-16 rounded-full bg-white border-4 border-green-500 hover:scale-105 transition-transform flex items-center justify-center shadow-lg"
              aria-label="Fotoğraf çek"
            >
              <div className="w-12 h-12 rounded-full bg-green-500" />
            </button>
          </div>
        </div>
      )}

      {/* Kamera Hata Modalı */}
      {cameraError && (
        <div className="fixed inset-0 z-50 bg-black bg-opacity-50 flex items-center justify-center px-4">
          <div className="bg-white rounded-xl p-6 max-w-sm w-full shadow-xl">
            <div className="text-red-500 text-4xl text-center mb-3">📷</div>
            <h3 className="text-gray-900 font-bold text-center mb-2">Kamera Açılamadı</h3>
            <p className="text-gray-600 text-sm text-center mb-4">{cameraError}</p>
            <button
              onClick={() => setCameraError("")}
              className="w-full py-2 bg-gray-900 text-white rounded-lg font-semibold hover:bg-gray-700 transition-colors"
            >
              Tamam
            </button>
          </div>
        </div>
      )}
    </div>

  );
}
