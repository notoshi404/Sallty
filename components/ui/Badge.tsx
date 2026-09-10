import React from "react";

export interface BadgeProps extends React.HTMLAttributes<HTMLDivElement> {
     variant?: "success" | "warning" | "error" | "info" | "primary" | "outline";
     size?: "sm" | "md" | "lg";
     icon?: React.ReactNode;
}

export function Badge({
     children,
     variant = "primary",
     size = "md",
     icon,
     className = "",
     ...props
}: BadgeProps) {
     const variantClasses = {
          success: "bg-success/10 text-success border-success/20",
          warning: "bg-warning/10 text-warning border-warning/20",
          error: "bg-error/10 text-error border-error/20",
          info: "bg-info/10 text-info border-info/20",
          primary: "bg-primary/10 text-primary border-primary/20",
          outline: "bg-transparent text-base-content border-base-content/20",
     };

     const sizeClasses = {
          sm: "text-[10px] px-2 py-0.5",
          md: "text-xs px-2.5 py-1",
          lg: "text-sm px-3 py-1.5",
     };

     return (
          <div
               className={`inline-flex items-center gap-1.5 rounded-full font-bold border transition-all ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
               {...props}
          >
               {icon && <span className="inline-flex items-center">{icon}</span>}
               {children}
          </div>
     );
}
