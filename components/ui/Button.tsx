"use client";

import React, { ButtonHTMLAttributes, forwardRef } from "react";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
     variant?: "primary" | "secondary" | "outline" | "ghost" | "danger" | "gradient";
     size?: "xs" | "sm" | "md" | "lg";
     isLoading?: boolean;
     leftIcon?: React.ReactNode;
     rightIcon?: React.ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
     (
          {
               children,
               variant = "primary",
               size = "md",
               isLoading = false,
               leftIcon,
               rightIcon,
               className = "",
               disabled,
               ...props
          },
          ref
     ) => {
          const variantClasses = {
               primary: "btn-primary",
               secondary: "btn-secondary",
               outline: "btn-outline border-base-content/20 hover:border-primary",
               ghost: "btn-ghost",
               danger: "btn-error text-white",
               gradient: "btn-gradient shadow-lg shadow-primary/20",
          };

          const sizeClasses = {
               xs: "btn-xs text-[11px]",
               sm: "btn-sm text-xs",
               md: "",
               lg: "btn-lg text-base",
          };

          return (
               <button
                    ref={ref}
                    className={`btn rounded-xl transition-all font-semibold ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
                    disabled={disabled || isLoading}
                    {...props}
               >
                    {isLoading ? (
                         <span className="loading loading-spinner loading-xs" />
                    ) : (
                         <>
                              {leftIcon && <span className="inline-flex items-center">{leftIcon}</span>}
                              {children}
                              {rightIcon && <span className="inline-flex items-center">{rightIcon}</span>}
                         </>
                    )}
               </button>
          );
     }
);

Button.displayName = "Button";
