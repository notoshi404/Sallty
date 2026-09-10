"use client";

import { useState } from "react";
import { toast } from "react-hot-toast";

export function ExportButtons() {
     const [isLoading, setIsLoading] = useState(false);

     const handleExportPayments = async () => {
          setIsLoading(true);
          try {
               const response = await fetch("/api/export/payments");
               if (!response.ok) {
                    throw new Error("Failed to export payments");
               }

               // Get filename from Content-Disposition header
               const contentDisposition = response.headers.get("Content-Disposition");
               const filename = contentDisposition
                    ?.split("filename=")[1]
                    ?.replace(/"/g, "") || "sall-payments.csv";

               // Download the file
               const blob = await response.blob();
               const url = window.URL.createObjectURL(blob);
               const link = document.createElement("a");
               link.href = url;
               link.download = filename;
               document.body.appendChild(link);
               link.click();
               document.body.removeChild(link);
               window.URL.revokeObjectURL(url);

               toast.success("Payments exported successfully!");
          } catch (error) {
               console.error(error);
               toast.error("Failed to export payments");
          } finally {
               setIsLoading(false);
          }
     };

     return (
          <div className="flex gap-2">
               <button
                    onClick={handleExportPayments}
                    disabled={isLoading}
                    className="btn btn-outline btn-sm gap-1"
                    title="Export payment history as CSV"
               >
                    Export CSV
               </button>
          </div>
     );
}
