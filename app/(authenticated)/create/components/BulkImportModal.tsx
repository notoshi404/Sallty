"use client";

import React, { useState, useRef, useEffect } from "react";
import {
  FileSpreadsheet,
  Upload,
  FileText,
  AlertCircle,
  CheckCircle2,
  X,
  Trash2,
  FileDown,
  Sparkles,
} from "lucide-react";
import { toast } from "react-hot-toast";
import {
  ParsedRecipient,
  ParseResult,
  parseRecipientFile,
  parseDelimitedText,
  parseJsonText,
  downloadSampleCsv,
  downloadSampleExcel,
  downloadSampleJson,
} from "@/lib/import-recipients";

interface BulkImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImport: (recipients: Array<{ lightningAddress: string; amount: string; currency: string; label: string }>) => void;
}

export function BulkImportModal({ isOpen, onClose, onImport }: BulkImportModalProps) {
  const [tab, setTab] = useState<"file" | "paste">("file");
  const [isDragging, setIsDragging] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [pasteText, setPasteText] = useState("");
  const [parseResult, setParseResult] = useState<ParseResult | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        handleResetAndClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen]);

  if (!isOpen) return null;

  const handleFileChange = async (file: File) => {
    setSelectedFile(file);
    setIsProcessing(true);
    try {
      const result = await parseRecipientFile(file);
      setParseResult(result);
      if (result.validCount === 0) {
        toast.error("No valid recipients found in this file.");
      } else {
        toast.success(`Found ${result.validCount} valid recipients!`);
      }
    } catch (err: any) {
      toast.error(err.message || "Failed to parse file");
      setParseResult(null);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const file = e.dataTransfer.files[0];
      await handleFileChange(file);
    }
  };

  const handlePasteChange = (text: string) => {
    setPasteText(text);
    if (!text.trim()) {
      setParseResult(null);
      return;
    }

    const trimmed = text.trim();
    let result: ParseResult;
    if (trimmed.startsWith("[") || trimmed.startsWith("{")) {
      result = parseJsonText(trimmed);
    } else {
      result = parseDelimitedText(trimmed);
    }
    setParseResult(result);
  };

  const handleConfirmImport = () => {
    if (!parseResult || parseResult.validCount === 0) {
      toast.error("No valid recipients to import");
      return;
    }

    const validRecipients = parseResult.recipients
      .filter((r) => r.isValid)
      .map((r) => ({
        lightningAddress: r.lightningAddress,
        amount: r.amount,
        currency: r.currency,
        label: r.label,
      }));

    onImport(validRecipients);
    toast.success(`Imported ${validRecipients.length} recipients!`);
    handleResetAndClose();
  };

  const handleResetAndClose = () => {
    setSelectedFile(null);
    setPasteText("");
    setParseResult(null);
    onClose();
  };

  const insertSampleData = (type: "csv" | "tsv" | "json") => {
    if (type === "csv") {
      const sample = `Lightning Address, Amount, Currency, Label\nalice@getalby.com, 10000, SATS, Lead Dev\nbob@stacker.news, 50.00, USD, Designer\ncharlie@blink.sv, 25000, SATS, DevOps`;
      handlePasteChange(sample);
    } else if (type === "tsv") {
      const sample = `alice@getalby.com\t10000\tSATS\tLead Dev\nbob@stacker.news\t50.00\tUSD\tDesigner\ncharlie@blink.sv\t25000\tSATS\tDevOps`;
      handlePasteChange(sample);
    } else if (type === "json") {
      const sample = JSON.stringify(
        [
          { lightningAddress: "alice@getalby.com", amount: 10000, currency: "SATS", label: "Lead Dev" },
          { lightningAddress: "bob@stacker.news", amount: 50, currency: "USD", label: "Designer" },
          { lightningAddress: "charlie@blink.sv", amount: 25000, currency: "SATS", label: "DevOps" },
        ],
        null,
        2
      );
      handlePasteChange(sample);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 animate-in fade-in duration-200">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity"
        onClick={handleResetAndClose}
        aria-hidden="true"
      />

      {/* Compact Centered Modal Box */}
      <div className="relative w-full max-w-lg bg-base-100 rounded-3xl shadow-2xl border border-base-content/10 flex flex-col max-h-[82vh] overflow-hidden z-10 animate-in zoom-in-95 duration-200">
        
        {/* Header */}
        <div className="px-5 py-4 border-b border-base-content/10 flex items-center justify-between shrink-0 bg-base-200/40">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <FileSpreadsheet size={18} />
            </div>
            <div>
              <h3 className="font-bold text-base leading-tight">Bulk Import Recipients</h3>
              <p className="text-[11px] text-base-content/60">Excel (.xlsx), CSV, JSON, or Google Sheets</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleResetAndClose}
            className="btn btn-xs btn-ghost btn-circle text-base-content/60 hover:text-base-content"
          >
            <X size={16} />
          </button>
        </div>

        {/* Modal Body (Scrollable if needed) */}
        <div className="p-5 space-y-4 overflow-y-auto flex-1 min-h-0">
          
          {/* Tabs + Template */}
          <div className="flex items-center justify-between gap-2">
            <div className="tabs tabs-boxed bg-base-200 p-0.5 rounded-xl">
              <button
                type="button"
                className={`tab tab-xs rounded-lg font-medium transition-all ${
                  tab === "file" ? "!bg-primary !text-white" : "text-base-content/70"
                }`}
                onClick={() => setTab("file")}
              >
                <Upload size={12} className="mr-1 inline" />
                Upload File
              </button>
              <button
                type="button"
                className={`tab tab-xs rounded-lg font-medium transition-all ${
                  tab === "paste" ? "!bg-primary !text-white" : "text-base-content/70"
                }`}
                onClick={() => setTab("paste")}
              >
                <FileText size={12} className="mr-1 inline" />
                Paste Text
              </button>
            </div>

            <div className="dropdown dropdown-end">
              <div
                tabIndex={0}
                role="button"
                className="btn btn-xs btn-ghost gap-1 text-[11px] text-primary font-medium"
              >
                <FileDown size={12} />
                <span>Templates</span>
              </div>
              <ul
                tabIndex={0}
                className="dropdown-content z-[20] menu p-1.5 shadow-xl bg-base-200 rounded-xl w-44 border border-base-content/10 text-xs"
              >
                <li>
                  <button type="button" onClick={downloadSampleExcel} className="py-1.5">
                    Excel (.xlsx)
                  </button>
                </li>
                <li>
                  <button type="button" onClick={downloadSampleCsv} className="py-1.5">
                    CSV Template
                  </button>
                </li>
                <li>
                  <button type="button" onClick={downloadSampleJson} className="py-1.5">
                    JSON Template
                  </button>
                </li>
              </ul>
            </div>
          </div>

          {/* Tab 1: File Upload */}
          {tab === "file" ? (
            <div>
              <input
                type="file"
                ref={fileInputRef}
                className="hidden"
                accept=".xlsx,.xls,.csv,.tsv,.json,.txt,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
                onChange={(e) => {
                  if (e.target.files && e.target.files[0]) {
                    handleFileChange(e.target.files[0]);
                  }
                }}
              />

              {!selectedFile ? (
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                  className={`border border-dashed rounded-2xl p-6 text-center cursor-pointer transition-all flex flex-col items-center justify-center gap-2 ${
                    isDragging
                      ? "border-primary bg-primary/10"
                      : "border-base-content/20 hover:border-primary/50 bg-base-200/30"
                  }`}
                >
                  <Upload size={22} className="text-primary opacity-80" />
                  <p className="font-semibold text-xs text-base-content">
                    Click to select file or drag & drop here
                  </p>
                  <p className="text-[10px] text-base-content/50">
                    Supports .xlsx, .csv, .json, .tsv
                  </p>
                </div>
              ) : (
                <div className="p-3 bg-base-200/60 rounded-xl border border-primary/30 flex items-center justify-between">
                  <div className="flex items-center gap-2.5 truncate pr-2">
                    <FileSpreadsheet size={18} className="text-primary shrink-0" />
                    <div className="truncate">
                      <div className="font-bold text-xs truncate">{selectedFile.name}</div>
                      <div className="text-[10px] text-base-content/50">
                        {(selectedFile.size / 1024).toFixed(1)} KB
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="btn btn-xs btn-outline rounded-lg text-[10px]"
                    >
                      Change
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedFile(null);
                        setParseResult(null);
                        if (fileInputRef.current) fileInputRef.current.value = "";
                      }}
                      className="btn btn-xs btn-ghost btn-circle text-error"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* Tab 2: Paste */
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-base-content/70">Paste comma/tab separated text:</span>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => insertSampleData("csv")}
                    className="text-primary hover:underline"
                  >
                    CSV
                  </button>
                  <span>•</span>
                  <button
                    type="button"
                    onClick={() => insertSampleData("tsv")}
                    className="text-primary hover:underline"
                  >
                    Sheets
                  </button>
                  <span>•</span>
                  <button
                    type="button"
                    onClick={() => insertSampleData("json")}
                    className="text-primary hover:underline"
                  >
                    JSON
                  </button>
                </div>
              </div>
              <textarea
                className="textarea textarea-bordered w-full font-mono text-xs h-24 bg-base-200/50 rounded-xl"
                placeholder={`alice@getalby.com, 10000, SATS, Lead Dev\nbob@stacker.news, 50.00, USD, Designer`}
                value={pasteText}
                onChange={(e) => handlePasteChange(e.target.value)}
              />
            </div>
          )}

          {/* Preview Section */}
          {parseResult && (
            <div className="space-y-2 pt-2 border-t border-base-content/10">
              <div className="flex items-center justify-between text-xs font-semibold">
                <div className="flex items-center gap-1.5">
                  <span>Preview:</span>
                  <span className="badge badge-primary badge-xs">{parseResult.validCount} valid</span>
                  {parseResult.recipients.length > parseResult.validCount && (
                    <span className="badge badge-error badge-xs">
                      {parseResult.recipients.length - parseResult.validCount} error
                    </span>
                  )}
                </div>
                <div className="text-[11px] font-mono text-base-content/70">
                  {parseResult.totalSats > 0 && `${parseResult.totalSats.toLocaleString()} SATS`}
                  {parseResult.totalSats > 0 && parseResult.totalUsd > 0 && " • "}
                  {parseResult.totalUsd > 0 && `$${parseResult.totalUsd.toFixed(2)} USD`}
                </div>
              </div>

              <div className="overflow-x-auto max-h-36 border border-base-content/10 rounded-xl bg-base-200/30">
                <table className="table table-xs w-full">
                  <thead className="bg-base-200 text-[10px]">
                    <tr>
                      <th className="w-6">#</th>
                      <th>Address</th>
                      <th>Amount</th>
                      <th>Label</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {parseResult.recipients.map((r, idx) => (
                      <tr key={idx} className={!r.isValid ? "bg-error/10 text-error" : ""}>
                        <td className="opacity-40">{idx + 1}</td>
                        <td className="font-mono truncate max-w-[130px]">{r.lightningAddress}</td>
                        <td className="font-mono font-bold">
                          {r.amount} <span className="text-[9px] opacity-70">{r.currency}</span>
                        </td>
                        <td className="truncate max-w-[90px] opacity-70">{r.label || "-"}</td>
                        <td>
                          {r.isValid ? (
                            <span className="text-success text-[10px] flex items-center gap-0.5">
                              <CheckCircle2 size={11} /> OK
                            </span>
                          ) : (
                            <span className="text-error text-[10px] flex items-center gap-0.5" title={r.error}>
                              <AlertCircle size={11} /> Error
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

        </div>

        {/* Modal Footer (Pinned at bottom of modal box) */}
        <div className="px-5 py-3.5 bg-base-200/50 border-t border-base-content/10 flex items-center justify-between shrink-0">
          <div className="text-[11px] text-base-content/60">
            {parseResult ? `${parseResult.validCount} ready` : "Choose file to import"}
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              className="btn btn-xs btn-ghost rounded-lg"
              onClick={handleResetAndClose}
            >
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-xs btn-primary rounded-lg font-bold"
              onClick={handleConfirmImport}
              disabled={!parseResult || parseResult.validCount === 0 || isProcessing}
            >
              Import Recipients
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
