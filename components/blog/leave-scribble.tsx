"use client";

import { useState, useRef, lazy, Suspense } from "react";
import type { ReactSketchCanvasRef } from "react-sketch-canvas";
import { uploadScribbleAction } from "@/app/actions/scribble";
import { Pen, Eraser, Undo2, Redo2, Trash2, X, Send, Palette } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

const LazyReactSketchCanvas = lazy(() =>
  import("react-sketch-canvas").then((mod) => ({ default: mod.ReactSketchCanvas }))
);

interface LeaveScribbleProps {
  variant?: "card" | "button" | "modal-only";
  buttonText?: string;
  className?: string;
  isOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export function LeaveScribble({
  variant = "card",
  buttonText,
  className,
  isOpen: controlledIsOpen,
  onOpenChange,
}: LeaveScribbleProps = {}) {
  const [internalIsOpen, setInternalIsOpen] = useState(false);
  const isControlled = controlledIsOpen !== undefined;
  const isOpen = isControlled ? controlledIsOpen : internalIsOpen;

  const setIsOpen = (open: boolean) => {
    if (!isControlled) {
      setInternalIsOpen(open);
    }
    onOpenChange?.(open);
  };

  const canvasRef = useRef<ReactSketchCanvasRef>(null);
  
  const [strokeColor, setStrokeColor] = useState("#ffffff");
  const [strokeWidth, setStrokeWidth] = useState(4);
  const [eraserMode, setEraserMode] = useState(false);
  const [nickname, setNickname] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleOpen = () => {
    setIsOpen(true);
    setSuccess(false);
  };

  const handleClose = () => {
    setIsOpen(false);
    // Reset state
    setEraserMode(false);
    setStrokeColor("#ffffff");
    setStrokeWidth(4);
    setNickname("");
  };

  const toggleEraser = () => {
    canvasRef.current?.eraseMode(!eraserMode);
    setEraserMode(!eraserMode);
  };

  const undo = () => canvasRef.current?.undo();
  const redo = () => canvasRef.current?.redo();
  const clear = () => canvasRef.current?.clearCanvas();

  const handleSubmit = async () => {
    if (!canvasRef.current) return;
    try {
      setIsSubmitting(true);
      const dataUri = await canvasRef.current.exportImage("png");
      const result = await uploadScribbleAction(dataUri, nickname);
      
      if (result.success) {
        setSuccess(true);
        setTimeout(() => handleClose(), 2000);
      } else {
        alert("Failed to submit scribble. Please try again.");
      }
    } catch (e) {
      console.error(e);
      alert("Error generating image.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const colors = ["#ffffff", "#ef4444", "#f97316", "#eab308", "#22c55e", "#3b82f6", "#a855f7", "#ec4899"];

  return (
    <>
      {variant === "card" && (
        <div className={`bg-zinc-900/50 backdrop-blur-md rounded-2xl p-6 border border-white/10 flex flex-col items-center justify-center text-center max-w-2xl mx-auto my-12 ${className || ""}`}>
          <h2 className="text-xl font-bold text-white mb-2">Leave a Scribble</h2>
          <p className="text-white/60 text-sm mb-6 max-w-md">
            Draw something cool, leave a note, or just doodle. Your creation will be reviewed and featured in our community gallery!
          </p>
          <button
            type="button"
            onClick={handleOpen}
            className="bg-white text-black px-6 py-2.5 rounded-full font-semibold hover:bg-white/90 transition-colors flex items-center gap-2 text-sm cursor-pointer"
          >
            <Pen size={16} aria-hidden="true" /> {buttonText || "Open Canvas"}
          </button>
        </div>
      )}

      {variant === "button" && (
        <button
          type="button"
          onClick={handleOpen}
          className={
            className ||
            "inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-white text-black font-semibold text-sm hover:bg-white/90 hover:scale-105 active:scale-95 transition-all shadow-lg shadow-white/10 cursor-pointer"
          }
        >
          <Pen size={16} aria-hidden="true" />
          <span>{buttonText || "Add Scribble"}</span>
        </button>
      )}

      <AnimatePresence>
        {isOpen && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="absolute inset-0 bg-black/85"
              onClick={handleClose}
            />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="create-scribble-title"
              initial={{ opacity: 0, scale: 0.98, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.98, y: 8 }}
              transition={{ duration: 0.18, ease: "easeOut" }}
              className="relative w-full max-w-3xl bg-zinc-950 border border-white/10 rounded-2xl shadow-2xl flex flex-col overflow-hidden z-10 transform-gpu will-change-transform"
            >
              {/* Header */}
              <div className="flex items-center justify-between p-4 border-b border-white/10 bg-zinc-900/50">
                <h2 id="create-scribble-title" className="text-lg font-bold text-white">Create Scribble</h2>
                <button type="button" onClick={handleClose} aria-label="Close scribble modal" className="p-2 text-white/50 hover:text-white rounded-full transition-colors hover:bg-white/5">
                  <X size={20} aria-hidden="true" />
                </button>
              </div>

              {/* Toolbar */}
              <div className="flex flex-wrap items-center gap-4 p-4 border-b border-white/5 bg-zinc-900/30">
                <div className="flex gap-2">
                  <button type="button" onClick={() => { setEraserMode(false); canvasRef.current?.eraseMode(false); }} className={`p-2 rounded-lg transition-colors ${!eraserMode ? 'bg-white/10 text-white' : 'text-white/50 hover:bg-white/5 hover:text-white'}`} aria-label="Pen tool" aria-pressed={!eraserMode}>
                    <Pen size={18} aria-hidden="true" />
                  </button>
                  <button type="button" onClick={toggleEraser} className={`p-2 rounded-lg transition-colors ${eraserMode ? 'bg-white/10 text-white' : 'text-white/50 hover:bg-white/5 hover:text-white'}`} aria-label="Eraser tool" aria-pressed={eraserMode}>
                    <Eraser size={18} aria-hidden="true" />
                  </button>
                </div>
                
                <div className="w-px h-6 bg-white/10" aria-hidden="true" />

                <div className="flex gap-2">
                  <button type="button" onClick={undo} className="p-2 text-white/50 hover:text-white hover:bg-white/5 rounded-lg transition-colors" aria-label="Undo stroke">
                    <Undo2 size={18} aria-hidden="true" />
                  </button>
                  <button type="button" onClick={redo} className="p-2 text-white/50 hover:text-white hover:bg-white/5 rounded-lg transition-colors" aria-label="Redo stroke">
                    <Redo2 size={18} aria-hidden="true" />
                  </button>
                  <button type="button" onClick={clear} className="p-2 text-red-400/70 hover:text-red-400 hover:bg-red-400/10 rounded-lg transition-colors" aria-label="Clear canvas">
                    <Trash2 size={18} aria-hidden="true" />
                  </button>
                </div>

                <div className="w-px h-6 bg-white/10" aria-hidden="true" />

                {/* Colors */}
                <div className="flex items-center gap-2">
                  <Palette size={16} className="text-white/50" aria-hidden="true" />
                  <div className="flex gap-1.5 flex-wrap">
                    {colors.map(c => (
                      <button
                        type="button"
                        key={c}
                        aria-label={`Select color ${c}`}
                        aria-pressed={strokeColor === c && !eraserMode}
                        onClick={() => {
                          setStrokeColor(c);
                          if (eraserMode) toggleEraser();
                        }}
                        className={`w-6 h-6 rounded-full transition-transform ${strokeColor === c && !eraserMode ? 'scale-110 ring-2 ring-white/50' : 'hover:scale-110'}`}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                </div>

                <div className="w-px h-6 bg-white/10" aria-hidden="true" />
                
                {/* Size */}
                <div className="flex items-center gap-3">
                  <span className="text-xs text-white/50">Size</span>
                  <input
                    type="range"
                    aria-label="Brush size"
                    min="1"
                    max="20"
                    value={strokeWidth}
                    onChange={(e) => setStrokeWidth(Number(e.target.value))}
                    className="w-24 accent-white"
                  />
                </div>
              </div>

              {/* Canvas Area */}
              <div className="bg-black/50 p-4">
                <div 
                  className="bg-zinc-900 rounded-xl overflow-hidden border border-white/5 shadow-inner touch-none select-none relative" 
                  style={{ height: "400px" }}
                >
                  <Suspense fallback={null}>
                    <LazyReactSketchCanvas
                      ref={canvasRef}
                      strokeWidth={strokeWidth}
                      strokeColor={strokeColor}
                      eraserWidth={strokeWidth * 2}
                      canvasColor="transparent"
                      withTimestamp={false}
                      className="w-full h-full cursor-crosshair"
                      style={{ border: 'none' }}
                    />
                  </Suspense>
                </div>
              </div>

              {/* Footer */}
              <div className="p-4 bg-zinc-900/50 border-t border-white/10 flex flex-col sm:flex-row items-center gap-4 justify-between">
                <input
                  type="text"
                  aria-label="Nickname (optional)"
                  placeholder="Nickname (Optional)"
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  maxLength={20}
                  className="bg-black/50 border border-white/10 rounded-lg px-4 py-2 text-sm text-white placeholder-white/40 focus:outline-none focus:border-white/30 w-full sm:w-64"
                />
                
                {success ? (
                  <div className="text-green-400 text-sm font-medium flex items-center gap-2">
                    Submitted for review! 🎉
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={handleSubmit}
                    disabled={isSubmitting}
                    data-track="scribble-submit"
                    data-track-label="Scribble: Submit Drawing"
                    data-track-section="extras"
                    className="w-full sm:w-auto bg-white text-black px-6 py-2 rounded-lg font-semibold hover:bg-white/90 transition-colors flex items-center justify-center gap-2 text-sm disabled:opacity-50"
                  >
                    {isSubmitting ? (
                      <span className="animate-pulse">Uploading...</span>
                    ) : (
                      <>
                        <Send size={16} aria-hidden="true" />
                        Submit Scribble
                      </>
                    )}
                  </button>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
