import { useLanguage } from "@/contexts/LanguageContext";

export default function DocumentScanningLoader() {
    const { t } = useLanguage();

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 backdrop-blur-sm transition-all duration-300">
            {/* Glassmorphism Card */}
            <div className="relative flex flex-col items-center p-12 bg-white/70 backdrop-blur-xl rounded-2xl border border-white/40 shadow-2xl max-w-lg w-full mx-4 overflow-hidden">

                {/* Decorative background gradients */}
                <div className="absolute top-0 left-0 w-full h-full bg-gradient-to-br from-blue-50/50 to-purple-50/50 -z-10"></div>
                <div className="absolute -top-24 -right-24 w-48 h-48 bg-blue-400/20 rounded-full blur-3xl"></div>
                <div className="absolute -bottom-24 -left-24 w-48 h-48 bg-purple-400/20 rounded-full blur-3xl"></div>

                <div className="relative w-32 h-44 mb-8 scale-110">
                    {/* Document Icon */}
                    <div className="absolute inset-0 bg-white border border-gray-200 rounded-lg shadow-lg overflow-hidden flex flex-col p-3">
                        {/* Header lines */}
                        <div className="w-3/4 h-2.5 bg-gray-200 rounded mb-3"></div>
                        <div className="w-1/2 h-2.5 bg-gray-200 rounded mb-5"></div>

                        {/* Content lines */}
                        <div className="space-y-2.5">
                            <div className="w-full h-1.5 bg-gray-100 rounded"></div>
                            <div className="w-full h-1.5 bg-gray-100 rounded"></div>
                            <div className="w-5/6 h-1.5 bg-gray-100 rounded"></div>
                            <div className="w-full h-1.5 bg-gray-100 rounded"></div>
                            <div className="w-4/5 h-1.5 bg-gray-100 rounded"></div>
                            <div className="w-full h-1.5 bg-gray-100 rounded"></div>
                            <div className="w-3/4 h-1.5 bg-gray-100 rounded"></div>
                            <div className="w-full h-1.5 bg-gray-100 rounded"></div>
                        </div>
                    </div>

                    {/* Magnifying Glass with Scan Animation */}
                    <div className="absolute w-16 h-16 text-blue-600 animate-scan drop-shadow-xl">
                        <svg
                            xmlns="http://www.w3.org/2000/svg"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            className="w-full h-full"
                        >
                            <circle cx="11" cy="11" r="8" className="fill-blue-50/20 stroke-blue-600" />
                            <path d="m21 21-4.3-4.3" />
                        </svg>
                    </div>
                </div>

                <div className="flex flex-col items-center space-y-3 text-center">
                    <h3 className="text-2xl font-bold text-gray-800 tracking-tight">
                        {t("register.documents.analyzingDocument")}
                    </h3>
                    <p className="text-gray-600 font-medium px-4">
                        {t("register.documents.waitExtract")}
                    </p>
                </div>
            </div>

            <style jsx>{`
        @keyframes scan {
          0% {
            top: 5%;
            left: 5%;
            transform: translate(0, 0) rotate(0deg);
          }
          25% {
            top: 5%;
            left: 60%;
            transform: translate(0, 0) rotate(10deg);
          }
          50% {
            top: 60%;
            left: 60%;
            transform: translate(0, 0) rotate(0deg);
          }
          75% {
            top: 60%;
            left: 5%;
            transform: translate(0, 0) rotate(-10deg);
          }
          100% {
            top: 5%;
            left: 5%;
            transform: translate(0, 0) rotate(0deg);
          }
        }
        .animate-scan {
          animation: scan 4s ease-in-out infinite;
        }
      `}</style>
        </div>
    );
}
