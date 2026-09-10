"use client";

import { useEffect, useState } from "react";
import { Sun, Moon } from "lucide-react";

export function ThemeToggle() {
     const [isDark, setIsDark] = useState(false);
     const [isMounted, setIsMounted] = useState(false);

     useEffect(() => {
          setIsMounted(true);
          const currentTheme = document.documentElement.getAttribute("data-theme");
          setIsDark(currentTheme === "dark");
     }, []);

     const toggleTheme = () => {
          if (!isMounted) return;

          const html = document.documentElement;
          const newTheme = isDark ? "light" : "dark";
          html.setAttribute("data-theme", newTheme);
          localStorage.setItem("theme", newTheme);
          document.cookie = `theme=${newTheme}; path=/; max-age=31536000; SameSite=Lax`;
          setIsDark(!isDark);
     };

     if (!isMounted) {
          return (
               <button className="btn btn-ghost btn-circle btn-sm" disabled title="Toggle theme">
                    <Moon size={18} />
               </button>
          );
     }

     return (
          <button
               onClick={toggleTheme}
               className="btn btn-ghost btn-circle btn-sm"
               title={isDark ? "Switch to light mode" : "Switch to dark mode"}
          >
               {isDark ? <Sun size={18} /> : <Moon size={18} />}
          </button>
     );
}
