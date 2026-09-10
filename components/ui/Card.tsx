import React from "react";

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
     glass?: boolean;
}

export function Card({ children, glass = true, className = "", ...props }: CardProps) {
     return (
          <div
               className={`${
                    glass ? "glass-card" : "bg-base-100 border border-base-content/10 shadow-lg"
               } p-6 rounded-3xl transition-all ${className}`}
               {...props}
          >
               {children}
          </div>
     );
}

export function CardHeader({ children, className = "", ...props }: React.HTMLAttributes<HTMLDivElement>) {
     return (
          <div className={`flex flex-col space-y-1.5 pb-4 ${className}`} {...props}>
               {children}
          </div>
     );
}

export function CardTitle({ children, className = "", ...props }: React.HTMLAttributes<HTMLHeadingElement>) {
     return (
          <h3 className={`font-extrabold text-xl tracking-tight ${className}`} {...props}>
               {children}
          </h3>
     );
}

export function CardDescription({ children, className = "", ...props }: React.HTMLAttributes<HTMLParagraphElement>) {
     return (
          <p className={`text-xs text-base-content/60 ${className}`} {...props}>
               {children}
          </p>
     );
}

export function CardContent({ children, className = "", ...props }: React.HTMLAttributes<HTMLDivElement>) {
     return (
          <div className={`space-y-4 ${className}`} {...props}>
               {children}
          </div>
     );
}

export function CardFooter({ children, className = "", ...props }: React.HTMLAttributes<HTMLDivElement>) {
     return (
          <div className={`flex items-center pt-4 border-t border-base-content/10 ${className}`} {...props}>
               {children}
          </div>
     );
}
