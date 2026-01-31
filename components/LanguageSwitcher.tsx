"use client";

import { useState, useRef, useEffect, useId } from "react";
import { useLanguage } from "@/contexts/LanguageContext";

interface LanguageSwitcherProps {
  className?: string;
}

// UK (Union Jack) – kare viewBox ile Almanya bayrağıyla aynı boyutta görünür
function FlagUK({ className = "w-6 h-6" }: { className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 30 30" className={className} xmlns="http://www.w3.org/2000/svg">
      <defs>
        <clipPath id={`uk-round-${id}`}>
          <circle cx="15" cy="15" r="14" />
        </clipPath>
      </defs>
      <g clipPath={`url(#uk-round-${id})`}>
        <rect width="30" height="30" fill="#012169" />
        <path fill="none" stroke="#fff" strokeWidth="3" d="M0 0 L30 30 M30 0 L0 30" />
        <path fill="none" stroke="#C8102E" strokeWidth="2" d="M0 0 L30 30 M30 0 L0 30" />
        <path fill="none" stroke="#fff" strokeWidth="5" d="M15 0 L15 30 M0 15 L30 15" />
        <path fill="none" stroke="#C8102E" strokeWidth="3" d="M15 0 L15 30 M0 15 L30 15" />
      </g>
    </svg>
  );
}

// Almanya bayrağı – yatay üç şerit
function FlagDE({ className = "w-6 h-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 5 3" className={className} xmlns="http://www.w3.org/2000/svg">
      <rect width="5" height="1" fill="#000" />
      <rect y="1" width="5" height="1" fill="#DD0000" />
      <rect y="2" width="5" height="1" fill="#FFCE00" />
    </svg>
  );
}

const languages = [
  { code: "en" as const, name: "English", FlagIcon: FlagUK },
  { code: "de" as const, name: "Deutsch", FlagIcon: FlagDE },
];

export default function LanguageSwitcher({ className = "" }: LanguageSwitcherProps) {
  const { language, setLanguage } = useLanguage();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const currentLanguage = languages.find(l => l.code === language) || languages[0];
  const otherLanguages = languages.filter(l => l.code !== language);

  return (
    <div className={`relative ${className}`} ref={dropdownRef}>
      {/* Seçili dil – görseldeki gibi daire içinde bayrak */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center justify-center rounded-full w-10 h-10 bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors overflow-hidden flex-shrink-0 border border-gray-200 dark:border-gray-600"
        aria-label="Select language"
      >
        <currentLanguage.FlagIcon className="w-6 h-6 rounded-sm shrink-0" />
      </button>

      {/* Dropdown – diğer diller, her biri bayraklı */}
      {isOpen && (
        <div className="absolute top-full right-0 mt-2 bg-white dark:bg-gray-800 rounded-lg shadow-lg border border-gray-200 dark:border-gray-700 py-1 min-w-[160px] z-50">
          {otherLanguages.map((lang) => (
            <button
              key={lang.code}
              type="button"
              onClick={() => {
                setLanguage(lang.code);
                setIsOpen(false);
              }}
              className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors text-left"
            >
              <span className="flex items-center justify-center w-8 h-8 rounded-full bg-gray-100 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 overflow-hidden flex-shrink-0">
                <lang.FlagIcon className="w-5 h-5" />
              </span>
              <span className="text-sm font-medium text-gray-700 dark:text-gray-300">{lang.name}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
