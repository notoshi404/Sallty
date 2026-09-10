"use client";

import React, { useEffect } from "react";
import { X } from "lucide-react";

export interface ModalProps {
     isOpen: boolean;
     onClose: () => void;
     title?: string;
     children: React.ReactNode;
     maxWidth?: "sm" | "md" | "lg" | "xl";
}

export function Modal({ isOpen, onClose, title, children, maxWidth = "md" }: ModalProps) {
     useEffect(() => {
          const handleKeyDown = (e: KeyboardEvent) => {
               if (e.key === "Escape") onClose();
          };
          if (isOpen) {
               document.body.style.overflow = "hidden";
               window.addEventListener("keydown", handleKeyDown);
          }
          return () => {
               document.body.style.overflow = "unset";
               window.removeEventListener("keydown", handleKeyDown);
          };
     }, [isOpen, onClose]);

     if (!isOpen) return null;

     const maxWidthClasses = {
          sm: "max-w-sm",
          md: "max-w-md",
          lg: "max-w-lg",
          xl: "max-w-xl",
     };

     return (
          <div className="fixed inset-0 z-[999] flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-in fade-in duration-200">
               <div
                    className="fixed inset-0"
                    onClick={onClose}
                    aria-hidden="true"
               />
               <div
                    className={`relative w-full ${maxWidthClasses[maxWidth]} bg-base-100 border border-primary/30 p-6 sm:p-8 rounded-3xl shadow-2xl z-10 animate-in zoom-in-95 duration-200 max-h-[90vh] overflow-y-auto`}
               >
                    <div className="flex justify-between items-center pb-3 mb-4 border-b border-base-content/10">
                         {title ? <h3 className="font-extrabold text-xl text-base-content">{title}</h3> : <div />}
                         <button
                              onClick={onClose}
                              type="button"
                              className="btn btn-sm btn-ghost btn-circle text-base-content/60 hover:bg-base-200"
                              title="Close modal"
                         >
                              <X size={18} />
                         </button>
                    </div>
                    {children}
               </div>
          </div>
     );
}
