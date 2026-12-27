import { useState } from 'react';
import { ArrowUp, Download, Edit2, Menu, Upload, X, type LucideIcon } from 'lucide-react';
import { useDismiss } from '~/hooks/useDismiss';
import { btnSecondary, cardBg, inputBase, labelText } from '~/utils/theme';

interface SheetMenuProps {
  onEdit: () => void;
  onLevelUp?: () => void;
  atMaxLevel: boolean;
  pdfVersion: '2024' | 'original';
  setPdfVersion: (v: '2024' | 'original') => void;
  onExportPdf: () => void;
  onExportJson: () => void;
  onImportJson: () => void;
  onBack?: () => void;
}

/** Phones only: the actions that aren't needed in play. */
export default function SheetMenu({
  onEdit,
  onLevelUp,
  atMaxLevel,
  pdfVersion,
  setPdfVersion,
  onExportPdf,
  onExportJson,
  onImportJson,
  onBack,
}: SheetMenuProps) {
  const [open, setOpen] = useState(false);
  const ref = useDismiss<HTMLDivElement>(open, () => setOpen(false));

  const item = (label: string, Icon: LucideIcon, action: () => void, disabled = false) => (
    <button
      onClick={() => {
        setOpen(false);
        action();
      }}
      disabled={disabled}
      className="w-full min-h-12 px-4 flex items-center gap-3 text-left text-sm font-medium text-gray-300 disabled:opacity-50"
    >
      <Icon size={16} aria-hidden />
      {label}
    </button>
  );

  return (
    <div ref={ref} className="relative sm:hidden ml-auto">
      <button
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className={btnSecondary}
      >
        <Menu size={16} className="inline mr-1" aria-hidden />
        Menu
      </button>
      {open && (
        <div
          className={`absolute right-0 top-full mt-2 z-50 w-64 max-w-[calc(100vw-2rem)] py-1 rounded-lg border border-orange-500 shadow-xl ${cardBg}`}
        >
          {item('Edit', Edit2, onEdit)}
          {onLevelUp && item('Level Up', ArrowUp, onLevelUp, atMaxLevel)}
          {onLevelUp && atMaxLevel && (
            <p className={`px-4 pb-2 text-xs ${labelText}`}>Maximum level reached</p>
          )}
          <label className="block px-4 py-2">
            <span className={`block text-xs mb-1 ${labelText}`}>PDF edition</span>
            <select
              value={pdfVersion}
              onChange={(e) => setPdfVersion(e.target.value as '2024' | 'original')}
              className={`w-full ${inputBase}`}
            >
              <option value="2024">2024 Edition (Default)</option>
              <option value="original">Original Edition</option>
            </select>
          </label>
          {item('Export PDF', Download, onExportPdf)}
          {item('Export JSON', Download, onExportJson)}
          {item('Import JSON', Upload, onImportJson)}
          {onBack && item('Back to generator', X, onBack)}
        </div>
      )}
    </div>
  );
}
