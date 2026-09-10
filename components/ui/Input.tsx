"use client";

import React, { InputHTMLAttributes, forwardRef } from "react";

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
     label?: string;
     error?: string;
     helperText?: string;
     leftIcon?: React.ReactNode;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
     ({ label, error, helperText, leftIcon, className = "", ...props }, ref) => {
          return (
               <div className="form-control w-full space-y-1">
                    {label && (
                         <label className="label py-0">
                              <span className="label-text text-xs font-semibold text-base-content/80">{label}</span>
                         </label>
                    )}
                    <div className="relative">
                         {leftIcon && (
                              <div className="absolute left-3 top-1/2 -translate-y-1/2 text-base-content/40">
                                   {leftIcon}
                              </div>
                         )}
                         <input
                              ref={ref}
                              className={`input-styled input-sm w-full ${leftIcon ? "pl-9" : ""} ${
                                   error ? "border-error focus:border-error" : ""
                              } ${className}`}
                              {...props}
                         />
                    </div>
                    {error ? (
                         <span className="text-[11px] text-error font-medium">{error}</span>
                    ) : helperText ? (
                         <span className="text-[11px] text-base-content/50">{helperText}</span>
                    ) : null}
               </div>
          );
     }
);

Input.displayName = "Input";
